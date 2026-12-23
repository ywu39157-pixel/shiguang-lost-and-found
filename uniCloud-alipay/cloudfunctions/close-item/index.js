'use strict'

const { requireAuth, ok, fail } = require('shiguang-auth')

const db = uniCloud.database()
const dbCmd = db.command

exports.main = async (event = {}) => {
  try {
    const { user, error } = requireAuth(event)
    if (error) return error

    const itemId = String(event.itemId || '').trim()
    const action = event.action === 'reopen' ? 'reopen' : 'close'
    if (!itemId) return fail(400, '缺少物品 ID')

    const itemsCol = db.collection('items')
    const res = await itemsCol.doc(itemId).get()
    const item = res.data && res.data[0]
    if (!item) return fail(404, '物品不存在')
    if (item.ownerId !== user.uid) {
      return fail(403, '无权操作他人发布的信息')
    }

    const now = Date.now()

    if (action === 'close') {
      const updateRes = await itemsCol
        .where({
          _id: itemId,
          ownerId: user.uid,
          status: dbCmd.in(['open', 'claimed'])
        })
        .update({
          status: 'closed',
          closedAt: now,
          updatedAt: now
        })
      if (!updateRes || updateRes.updated === 0) {
        return fail(409, '该信息已是关闭状态')
      }
      return ok({ status: 'closed', closedAt: now }, '已确认归还并关闭')
    }

    // 重新开启：清空 claimedBy 与 closedAt（取消 30 天销毁倒计时）
    const updateRes = await itemsCol
      .where({
        _id: itemId,
        ownerId: user.uid,
        status: dbCmd.in(['claimed', 'closed'])
      })
      .update({
        status: 'open',
        claimedBy: '',
        closedAt: null,
        updatedAt: now
      })
    if (!updateRes || updateRes.updated === 0) {
      return fail(409, '当前已是寻找中状态')
    }
    return ok({ status: 'open' }, '已重新开启寻物/招领')
  } catch (err) {
    console.error('[close-item] error:', err)
    return fail(500, '更新状态失败，请稍后重试')
  }
}
