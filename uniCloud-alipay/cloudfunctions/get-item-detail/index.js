'use strict'

const { verifyToken, maskPhone, resolveFileUrlMap, ok, fail } = require('shiguang-auth')

const db = uniCloud.database()
const dbCmd = db.command

exports.main = async (event = {}) => {
  try {
    const id = String(event.id || '').trim()
    if (!id) {
      return fail(400, '缺少物品 ID')
    }

    const currentUser = verifyToken(event.token)
    const currentUid = currentUser ? currentUser.uid : ''
    const skipViewInc = Boolean(event.skipViewInc) // 编辑回填时可跳过浏览量自增

    const itemCol = db.collection('items')
    const itemRes = await itemCol.doc(id).get()
    const item = itemRes.data && itemRes.data[0]
    if (!item) {
      return fail(404, '该物品信息不存在或已被清理')
    }

    // 浏览量采用云端原子自增（避免并发读改写丢计数）
    let latestViews = item.views || 0
    if (!skipViewInc) {
      await itemCol.doc(id).update({
        views: dbCmd.inc(1)
      })
      latestViews += 1
    }

    // 查询该物品关联的所有线索与所属分类名
    const [claimsRes, catRes] = await Promise.all([
      db.collection('claims').where({ itemId: id }).orderBy('createdAt', 'desc').limit(100).get(),
      item.categoryId ? db.collection('categories').doc(item.categoryId).get() : Promise.resolve(null)
    ])

    const rawClaims = claimsRes.data || []
    const catDoc = catRes && catRes.data && catRes.data[0]

    // 收集物品图片和线索证据图的 fileID，统一动态换取临时链接
    const allFileIds = []
    if (Array.isArray(item.images)) {
      allFileIds.push(...item.images)
    }
    rawClaims.forEach((c) => {
      if (Array.isArray(c.evidence)) {
        allFileIds.push(...c.evidence)
      }
    })
    const urlMap = await resolveFileUrlMap(allFileIds)

    const isOwner = Boolean(currentUid && item.ownerId === currentUid)

    // 验收要点 #13：线索手机号脱敏必须在云端完成，直接调用云函数也拿不到他人明文手机号
    const claims = rawClaims.map((c) => {
      const isSelfClaim = Boolean(currentUid && c.userId === currentUid)
      const evidenceIds = Array.isArray(c.evidence) ? c.evidence : []
      return {
        _id: c._id,
        itemId: c.itemId,
        userId: c.userId,
        name: c.name,
        phone: isSelfClaim ? c.phone : maskPhone(c.phone),
        isMasked: !isSelfClaim,
        clue: c.clue,
        evidence: evidenceIds,
        evidenceUrls: evidenceIds.map((fid) => urlMap[fid] || '').filter(Boolean),
        claimType: c.claimType || 'claim',
        result: c.result || 'pending',
        createdAt: c.createdAt
      }
    })

    const imageIds = Array.isArray(item.images) ? item.images : []
    const safeItem = {
      ...item,
      views: latestViews,
      categoryName: catDoc ? catDoc.name : '其他物品',
      images: imageIds,
      imageUrls: imageIds.map((fid) => urlMap[fid] || '').filter(Boolean),
      // 非公开联系方式仅发布者本人可见，他人一律脱敏隐藏
      contact: item.contactPublic || isOwner ? item.contact : '已隐藏（请通过线索联系）',
      isOwner
    }

    return ok({
      item: safeItem,
      claims
    })
  } catch (err) {
    console.error('[get-item-detail] error:', err)
    return fail(500, '查询物品详情失败，请稍后重试')
  }
}
