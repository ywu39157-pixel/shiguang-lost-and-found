'use strict'

const {
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
  ok,
  fail
} = require('shiguang-auth')

const db = uniCloud.database()
const usersCol = db.collection('users')

exports.main = async (event = {}) => {
  try {
    const action = event.action || ''

    // 1. 注册新校园账号
    if (action === 'register') {
      const studentNo = String(event.studentNo || '').trim()
      const nickname = String(event.nickname || '').trim()
      const password = String(event.password || '')

      if (!/^[A-Za-z0-9_-]{4,20}$/.test(studentNo)) {
        return fail(400, '学号需为 4~20 位字母或数字')
      }
      if (nickname.length < 2 || nickname.length > 16) {
        return fail(400, '昵称长度需在 2~16 字之间')
      }
      if (password.length < 6 || password.length > 32) {
        return fail(400, '密码长度需在 6~32 位之间')
      }

      const existing = await usersCol.where({ studentNo }).limit(1).get()
      if (existing.data && existing.data.length > 0) {
        return fail(400, '该学号已被注册，请直接登录')
      }

      const { salt, hash } = hashPassword(password)
      const now = Date.now()
      const addRes = await usersCol.add({
        studentNo,
        nickname,
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: now
      })

      const user = { uid: addRes.id, studentNo, nickname }
      const token = signToken(user)
      return ok({ token, user }, '注册并登录成功')
    }

    // 2. 学号密码登录
    if (action === 'login') {
      const studentNo = String(event.studentNo || '').trim()
      const password = String(event.password || '')

      if (!studentNo || !password) {
        return fail(400, '请输入学号和密码')
      }

      const res = await usersCol.where({ studentNo }).limit(1).get()
      const record = res.data && res.data[0]
      if (!record || !verifyPassword(password, record.passwordSalt, record.passwordHash)) {
        return fail(400, '学号或密码错误')
      }

      const user = {
        uid: record._id,
        studentNo: record.studentNo,
        nickname: record.nickname
      }
      const token = signToken(user)
      return ok({ token, user }, '登录成功')
    }

    // 3. 校验当前 Token 并获取个人资料
    if (action === 'profile') {
      const { user, error } = requireAuth(event)
      if (error) return error
      const res = await usersCol.doc(user.uid).field({ passwordSalt: false, passwordHash: false }).get()
      const record = res.data && res.data[0]
      if (!record) {
        return fail(401, '账号状态异常，请重新登录')
      }
      return ok({
        user: {
          uid: record._id,
          studentNo: record.studentNo,
          nickname: record.nickname
        }
      })
    }

    return fail(400, '不支持的认证操作类型')
  } catch (err) {
    console.error('[user-auth] error:', err)
    return fail(500, '认证服务异常，请稍后重试')
  }
}
