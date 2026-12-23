'use strict'

const { requireAuth, isValidCloudFileID, ok, fail } = require('shiguang-auth')

const db = uniCloud.database()
const dbCmd = db.command

exports.main = async (event = {}) => {
  try {
    // 1. 强鉴权：解析真实提交人 uid
    const { user, error } = requireAuth(event)
    if (error) return error

    const itemId = String(event.itemId || '').trim()
    const action = event.action === 'clue' ? 'clue' : 'claim'
    const name = String(event.name || '').trim()
    const phone = String(event.phone || '').trim()
    const clue = String(event.clue || '').trim()
    const evidence = Array.isArray(event.evidence) ? event.evidence.filter(Boolean) : []

    if (!itemId) return fail(400, '缺少物品 ID')
    if (name.length < 2 || name.length > 20) return fail(400, '联系人称呼需在 2~20 字之间')
    if (!/^1\d{10}$/.test(phone)) return fail(400, '请输入正确的 11 位手机号')
    if (clue.length < 5 || clue.length > 200) return fail(400, '线索说明需在 5~200 字之间')
    for (const fid of evidence) {
      if (!isValidCloudFileID(fid)) {
        return fail(400, '证据图片仅支持云存储 fileID')
      }
    }

    const itemsCol = db.collection('items')
    const claimsCol = db.collection('claims')

    const itemRes = await itemsCol.doc(itemId).get()
    const item = itemRes.data && itemRes.data[0]
    if (!item) return fail(404, '物品不存在')
    if (item.status === 'closed') return fail(400, '该信息已关闭，无法继续提交')
    if (item.ownerId === user.uid && action === 'claim') {
      return fail(400, '不能认领自己发布的物品')
    }

    const now = Date.now()

    // =========================================================================
    // 模式 A：抢占式认领（任务书核心红线：带条件的原子更新 + 写线索失败回滚）
    // =========================================================================
    if (action === 'claim') {
      // 第 1 步：带条件 status='open' 原子更新，并发下仅一人能 updated === 1
      const updateRes = await itemsCol
        .where({
          _id: itemId,
          status: 'open'
        })
        .update({
          status: 'claimed',
          claimedBy: user.uid,
          claimCount: dbCmd.inc(1),
          updatedAt: now
        })

      if (!updateRes || updateRes.updated === 0) {
        // 未命中说明已被他人抢先认领或状态已变，返回 409 冲突码
        return fail(409, '手慢一步，该物品已被他人认领！你仍可改以“补充线索”提交给发布者。')
      }

      // 第 2 步：写入线索记录；若写线索失败，必须把 items 状态回滚为 open 且 claimCount - 1
      try {
        // 支持测试异常回滚（若显式传 _simulateClaimError 则模拟写失败，便于答辩讲解回滚）
        if (event._simulateClaimError) {
          throw new Error('模拟线索写入失败以触发回滚')
        }
        const addRes = await claimsCol.add({
          itemId,
          userId: user.uid,
          name,
          phone,
          clue,
          evidence,
          claimType: 'claim',
          result: 'pending',
          createdAt: now
        })
        return ok({ claimId: addRes.id, status: 'claimed' }, '认领成功，已提交线索')
      } catch (claimErr) {
        console.error('[submit-claim] 写入线索失败，开始回滚物品状态:', claimErr)
        try {
          await itemsCol
            .where({ _id: itemId, status: 'claimed', claimedBy: user.uid })
            .update({
              status: 'open',
              claimedBy: '',
              claimCount: dbCmd.inc(-1),
              updatedAt: Date.now()
            })
        } catch (rollbackErr) {
          console.error('[submit-claim] 回滚失败:', rollbackErr)
        }
        return fail(500, '线索写入失败，物品状态已自动回滚，请重试')
      }
    }

    // =========================================================================
    // 模式 B：补充普通线索（已认领状态下仍可提交线索，不修改物品 status）
    // =========================================================================
    const addRes = await claimsCol.add({
      itemId,
      userId: user.uid,
      name,
      phone,
      clue,
      evidence,
      claimType: 'clue',
      result: 'pending',
      createdAt: now
    })

    await itemsCol.doc(itemId).update({
      claimCount: dbCmd.inc(1),
      updatedAt: now
    })

    return ok({ claimId: addRes.id, status: item.status }, '补充线索已提交')
  } catch (err) {
    console.error('[submit-claim] error:', err)
    return fail(500, '提交失败，请稍后重试')
  }
}
