'use strict'

const { verifyToken, resolveFileUrlMap, ok, fail } = require('shiguang-auth')

const db = uniCloud.database()
const dbCmd = db.command

const SEVEN_DAYS_MS = 7 * 24 * 3600 * 1000

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

exports.main = async (event = {}) => {
  try {
    const currentUser = verifyToken(event.token)
    const currentUid = currentUser ? currentUser.uid : ''

    const type = event.type || ''
    const categoryId = event.categoryId || ''
    const status = event.status || ''
    const keyword = String(event.keyword || '').trim()
    const sortBy = event.sortBy === 'happenTime' ? 'happenTime' : 'createdAt'
    const includeCategories = Boolean(event.includeCategories)

    // 工程约定 6.3(3)：固定每页 8 条
    const page = Math.max(1, parseInt(event.page, 10) || 1)
    const pageSize = 8
    const skip = (page - 1) * pageSize

    // 组合查询条件（使用 dbCmd.and 确保可同时叠加关键词正则与 7 天公共隐藏策略）
    const conditions = []

    if (type === 'lost' || type === 'found') {
      conditions.push({ type })
    }
    if (categoryId) {
      conditions.push({ categoryId })
    }
    if (status === 'open' || status === 'claimed' || status === 'closed') {
      conditions.push({ status })
    }

    // 已关闭数据生命周期（PRD 2.5）：关闭超过 7 天的记录自动从公共广场隐藏
    const publicCutoff = Date.now() - SEVEN_DAYS_MS
    conditions.push(
      dbCmd.or([
        { status: dbCmd.neq('closed') },
        { closedAt: dbCmd.gt(publicCutoff) }
      ])
    )

    // 关键字模糊匹配标题、地点或详细描述
    if (keyword) {
      const reg = new RegExp(escapeRegExp(keyword), 'i')
      conditions.push(
        dbCmd.or([
          { title: reg },
          { place: reg },
          { desc: reg }
        ])
      )
    }

    const whereCond = conditions.length === 1 ? conditions[0] : dbCmd.and(conditions)
    const itemsCol = db.collection('items')

    const [countRes, listRes, catRes] = await Promise.all([
      itemsCol.where(whereCond).count(),
      itemsCol.where(whereCond).orderBy(sortBy, 'desc').skip(skip).limit(pageSize).get(),
      includeCategories ? db.collection('categories').orderBy('order', 'asc').get() : Promise.resolve(null)
    ])

    const total = countRes.total || 0
    const rawList = listRes.data || []

    // 批量换取首图临时访问 URL（仅动态换取，库里依然只保存 fileID）
    const firstFileIds = rawList
      .map((item) => (Array.isArray(item.images) && item.images[0]) || '')
      .filter(Boolean)
    const urlMap = await resolveFileUrlMap(firstFileIds)

    const list = rawList.map((item) => {
      const isOwner = Boolean(currentUid && item.ownerId === currentUid)
      const firstId = (Array.isArray(item.images) && item.images[0]) || ''
      return {
        _id: item._id,
        title: item.title,
        type: item.type,
        categoryId: item.categoryId,
        happenTime: item.happenTime,
        place: item.place,
        desc: item.desc,
        images: Array.isArray(item.images) ? item.images : [],
        coverUrl: firstId ? (urlMap[firstId] || '') : '',
        // 非公开联系方式绝不向非本人暴露明文
        contact: item.contactPublic || isOwner ? item.contact : '已隐藏（请通过线索联系）',
        contactPublic: Boolean(item.contactPublic),
        status: item.status,
        ownerId: item.ownerId,
        ownerName: item.ownerName || '校园同学',
        views: item.views || 0,
        claimCount: item.claimCount || 0,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt
      }
    })

    const hasMore = skip + list.length < total
    const payload = { list, total, hasMore, page, pageSize }
    if (includeCategories && catRes) {
      payload.categories = catRes.data || []
    }

    return ok(payload)
  } catch (err) {
    console.error('[get-item-list] error:', err)
    return fail(500, '查询物品列表失败，请稍后重试')
  }
}
