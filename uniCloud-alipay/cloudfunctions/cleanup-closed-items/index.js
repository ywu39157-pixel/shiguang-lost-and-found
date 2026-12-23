'use strict'

const db = uniCloud.database()
const dbCmd = db.command

const THIRTY_DAYS_MS = 30 * 24 * 3600 * 1000

/**
 * 定时触发器（每日 03:00 执行）：
 * 清理 status === 'closed' 且关闭满 30 天的物品、关联线索与云存储图片
 */
exports.main = async () => {
  const cutoff = Date.now() - THIRTY_DAYS_MS
  const itemsCol = db.collection('items')
  const claimsCol = db.collection('claims')

  const expiredRes = await itemsCol
    .where({
      status: 'closed',
      closedAt: dbCmd.lt(cutoff)
    })
    .limit(50)
    .get()

  const expiredItems = expiredRes.data || []
  let deletedItems = 0
  let deletedClaims = 0
  let deletedFiles = 0

  for (const item of expiredItems) {
    const claimsRes = await claimsCol.where({ itemId: item._id }).limit(200).get()
    const claims = claimsRes.data || []

    // 1. 收集并删除云存储文件（忽略样例共享图）
    const fileList = []
    if (Array.isArray(item.images)) {
      item.images.forEach((f) => {
        if (f && !String(f).includes('/samples/')) fileList.push(f)
      })
    }
    claims.forEach((c) => {
      if (Array.isArray(c.evidence)) {
        c.evidence.forEach((f) => {
          if (f) fileList.push(f)
        })
      }
    })
    if (fileList.length > 0) {
      try {
        await uniCloud.deleteFile({ fileList })
        deletedFiles += fileList.length
      } catch (e) {
        console.warn('[cleanup] deleteFile warning:', e)
      }
    }

    // 2. 删除关联线索与物品记录
    if (claims.length > 0) {
      await claimsCol.where({ itemId: item._id }).remove()
      deletedClaims += claims.length
    }
    await itemsCol.doc(item._id).remove()
    deletedItems++
  }

  return {
    code: 0,
    message: '定时清理完成',
    data: { deletedItems, deletedClaims, deletedFiles }
  }
}
