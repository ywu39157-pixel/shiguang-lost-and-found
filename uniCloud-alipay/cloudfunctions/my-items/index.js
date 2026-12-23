'use strict'

const { requireAuth, resolveFileUrlMap, ok, fail } = require('shiguang-auth')

const db = uniCloud.database()

exports.main = async (event = {}) => {
  try {
    const { user, error } = requireAuth(event)
    if (error) return error

    const status = event.status || ''
    const page = Math.max(1, parseInt(event.page, 10) || 1)
    const pageSize = 8
    const skip = (page - 1) * pageSize

    // 严格按 JWT 解析出的 uid 过滤，只返回本人记录
    const whereCond = { ownerId: user.uid }
    if (status === 'open' || status === 'claimed' || status === 'closed') {
      whereCond.status = status
    }

    const itemsCol = db.collection('items')
    const [countRes, listRes] = await Promise.all([
      itemsCol.where(whereCond).count(),
      itemsCol.where(whereCond).orderBy('updatedAt', 'desc').skip(skip).limit(pageSize).get()
    ])

    const total = countRes.total || 0
    const rawList = listRes.data || []

    const firstFileIds = rawList
      .map((item) => (Array.isArray(item.images) && item.images[0]) || '')
      .filter(Boolean)
    const urlMap = await resolveFileUrlMap(firstFileIds)

    const list = rawList.map((item) => {
      const firstId = (Array.isArray(item.images) && item.images[0]) || ''
      return {
        ...item,
        coverUrl: firstId ? (urlMap[firstId] || '') : '',
        views: item.views || 0,
        claimCount: item.claimCount || 0
      }
    })

    return ok({
      list,
      total,
      hasMore: skip + list.length < total,
      page,
      pageSize
    })
  } catch (err) {
    console.error('[my-items] error:', err)
    return fail(500, '获取我的发布失败，请稍后重试')
  }
}
