'use strict'

const { requireAuth, resolveFileUrlMap, ok, fail } = require('shiguang-auth')

const db = uniCloud.database()

function csvEscape(val) {
  const str = String(val == null ? '' : val).replace(/"/g, '""')
  return `"${str}"`
}

function formatDate(ts) {
  if (!ts) return ''
  const d = new Date(Number(ts) + 8 * 3600 * 1000) // 北京时间 UTC+8
  return d.toISOString().replace('T', ' ').slice(0, 19)
}

exports.main = async (event = {}) => {
  try {
    const { user, error } = requireAuth(event)
    if (error) return error

    const itemId = String(event.itemId || '').trim()
    if (!itemId) return fail(400, '缺少物品 ID')

    const itemRes = await db.collection('items').doc(itemId).get()
    const item = itemRes.data && itemRes.data[0]
    if (!item) return fail(404, '物品不存在')
    if (item.ownerId !== user.uid) {
      return fail(403, '仅发布者本人可导出线索清单')
    }

    const claimsRes = await db
      .collection('claims')
      .where({ itemId })
      .orderBy('createdAt', 'desc')
      .limit(200)
      .get()
    const claims = claimsRes.data || []

    if (claims.length === 0) {
      return fail(400, '该物品暂无线索记录可导出')
    }

    // 带 UTF-8 BOM 防止 Windows Excel 打开中文乱码
    const header = ['序号', '联系人', '手机号', '类型', '线索说明', '状态', '提交时间']
    const rows = [header.map(csvEscape).join(',')]
    claims.forEach((c, idx) => {
      rows.push(
        [
          idx + 1,
          c.name,
          c.phone,
          c.claimType === 'clue' ? '补充线索' : '抢占认领',
          c.clue,
          c.result || 'pending',
          formatDate(c.createdAt)
        ]
          .map(csvEscape)
          .join(',')
      )
    })

    const csvContent = '\uFEFF' + rows.join('\r\n')
    const fileName = `claims_${itemId}_${Date.now()}.csv`
    const uploadRes = await uniCloud.uploadFile({
      cloudPath: `exports/${fileName}`,
      fileContent: Buffer.from(csvContent, 'utf8')
    })

    const fileID = uploadRes && uploadRes.fileID
    if (!fileID) {
      return fail(500, 'CSV 上传云存储失败')
    }

    const urlMap = await resolveFileUrlMap([fileID])
    return ok(
      {
        fileID,
        fileName,
        count: claims.length,
        downloadUrl: urlMap[fileID] || ''
      },
      `已导出 ${claims.length} 条线索`
    )
  } catch (err) {
    console.error('[export-claims] error:', err)
    return fail(500, '导出线索失败，请稍后重试')
  }
}
