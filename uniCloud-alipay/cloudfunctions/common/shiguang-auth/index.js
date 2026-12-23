'use strict'

const crypto = require('crypto')

// 优先读取云端环境变量；本地/实验环境可通过 config.local.js 覆盖（已在 .gitignore 中忽略）
let localSecret = ''
try {
  const localCfg = require('./config.local.js')
  if (localCfg && localCfg.jwtSecret) {
    localSecret = localCfg.jwtSecret
  }
} catch (e) {
  // 未提供 config.local.js 时使用默认实验密钥
}
const JWT_SECRET = process.env.SHIGUANG_JWT_SECRET || localSecret || 'shiguang-campus-lost-found-jwt-secret-2026'
const TOKEN_TTL_SECONDS = 7 * 24 * 3600 // Token 有效期 7 天

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8')
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

function base64UrlDecode(str) {
  let pad = str.replace(/-/g, '+').replace(/_/g, '/')
  while (pad.length % 4 !== 0) pad += '='
  return Buffer.from(pad, 'base64').toString('utf8')
}

/**
 * 生成随机盐与 PBKDF2-HMAC-SHA256 密码哈希（绝不明文存密码）
 */
function hashPassword(password, salt) {
  const realSalt = salt || crypto.randomBytes(16).toString('hex')
  const hash = crypto.pbkdf2Sync(String(password), realSalt, 10000, 32, 'sha256').toString('hex')
  return { salt: realSalt, hash }
}

/**
 * 常量时间密码比对，防时序攻击
 */
function verifyPassword(password, salt, expectedHash) {
  if (!password || !salt || !expectedHash) return false
  const { hash } = hashPassword(password, salt)
  const a = Buffer.from(hash, 'hex')
  const b = Buffer.from(String(expectedHash), 'hex')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

/**
 * 签发标准三段式 HS256 JWT: Header.Payload.Signature
 */
function signToken(userPayload, ttlSeconds = TOKEN_TTL_SECONDS) {
  const nowSec = Math.floor(Date.now() / 1000)
  const header = { alg: 'HS256', typ: 'JWT' }
  const payload = {
    uid: userPayload.uid,
    studentNo: userPayload.studentNo,
    nickname: userPayload.nickname,
    iat: nowSec,
    exp: nowSec + ttlSeconds
  }
  const encodedHeader = base64UrlEncode(JSON.stringify(header))
  const encodedPayload = base64UrlEncode(JSON.stringify(payload))
  const signingInput = `${encodedHeader}.${encodedPayload}`
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(signingInput).digest()
  return `${signingInput}.${base64UrlEncode(sig)}`
}

/**
 * 云端验签 JWT：验签失败或已过期统一返回 null，杜绝前端伪造 uid
 */
function verifyToken(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [encodedHeader, encodedPayload, encodedSig] = parts
  const signingInput = `${encodedHeader}.${encodedPayload}`
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(signingInput).digest()
  )
  const sigBuf = Buffer.from(encodedSig)
  const expBuf = Buffer.from(expectedSig)
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null
  }
  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload))
    const nowSec = Math.floor(Date.now() / 1000)
    if (!payload.uid || !payload.exp || payload.exp < nowSec) {
      return null
    }
    return {
      uid: payload.uid,
      studentNo: payload.studentNo,
      nickname: payload.nickname
    }
  } catch (e) {
    return null
  }
}

/**
 * 强制登录态校验辅助方法
 */
function requireAuth(event) {
  const token = event && event.token
  const user = verifyToken(token)
  if (!user) {
    return { user: null, error: fail(401, '未登录或登录已过期，请重新登录') }
  }
  return { user, error: null }
}

/**
 * 云端手机号强制脱敏（验收要点 #13：直接调用云函数也拿不到他人明文手机号）
 */
function maskPhone(phone) {
  const raw = String(phone || '').trim()
  if (!raw) return ''
  if (/^1\d{10}$/.test(raw)) {
    return `${raw.slice(0, 3)}****${raw.slice(7)}`
  }
  if (raw.length <= 4) {
    return `${raw.slice(0, 1)}***`
  }
  return `${raw.slice(0, 2)}****${raw.slice(-2)}`
}

/**
 * 校验图片数组是否只包含合法云存储 fileID（严禁本地路径与 base64）
 */
function isValidCloudFileID(val) {
  if (typeof val !== 'string') return false
  const s = val.trim()
  if (!s) return false
  if (s.startsWith('data:') || s.startsWith('blob:') || s.startsWith('/static/') || s.startsWith('file://') || s.startsWith('http://tmp/') || s.startsWith('wxfile://')) {
    return false
  }
  // 兼容阿里云/支付宝云/腾讯云 uniCloud fileID（通常为 cloud:// 或 https://env-xxx...）
  return s.startsWith('cloud://') || /^https:\/\/.+\.(bspapp\.com|aliyuncs\.com|tcb\.qcloud\.la|myqcloud\.com|alipayobjects\.com|next\.bspapp\.com)/i.test(s)
}

/**
 * 批量将云存储 fileID 转换为临时可访问 HTTPS URL（思考题 5：临时链接有有效期，只动态换取不落库）
 */
async function resolveFileUrlMap(fileIds) {
  const uniqueIds = Array.from(new Set((fileIds || []).filter((id) => typeof id === 'string' && id.trim())))
  const map = {}
  if (uniqueIds.length === 0) return map

  // 支付宝云 / 阿里云若已是 https 直链，可直接复用；cloud:// 协议调用 getTempFileURL 换取临时地址
  const needResolve = []
  uniqueIds.forEach((id) => {
    if (/^https?:\/\//i.test(id)) {
      map[id] = id
    } else {
      needResolve.push(id)
    }
  })

  if (needResolve.length > 0) {
    try {
      const res = await uniCloud.getTempFileURL({ fileList: needResolve })
      const list = (res && res.fileList) || []
      list.forEach((entry) => {
        if (entry && entry.fileID && entry.tempFileURL) {
          map[entry.fileID] = entry.tempFileURL
        }
      })
    } catch (err) {
      console.error('[shiguang-auth] getTempFileURL failed:', err)
    }
  }
  return map
}

function ok(data = null, message = 'ok') {
  return { code: 0, message, data }
}

function fail(code = 500, message = '服务异常', data = null) {
  return { code, message, data }
}

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  requireAuth,
  maskPhone,
  isValidCloudFileID,
  resolveFileUrlMap,
  ok,
  fail
}
