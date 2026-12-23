/**
 * 本地缓存安全读写封装
 * 验收要点 #14：收藏与浏览记录持久化；当缓存数据损坏（非法 JSON / 结构异常）时自动降级为默认值，绝不白屏！
 */
import { STORAGE_KEYS } from '@/common/constants.js'

function safeGetJSON(key, fallback) {
  try {
    const raw = uni.getStorageSync(key)
    if (raw === '' || raw === null || raw === undefined) {
      return fallback
    }
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    // 校验根类型与 fallback 一致（数组必须是数组，对象必须是对象）
    if (Array.isArray(fallback) && !Array.isArray(parsed)) {
      throw new Error('缓存结构损坏：期望数组')
    }
    if (fallback && typeof fallback === 'object' && !Array.isArray(fallback) && (typeof parsed !== 'object' || parsed === null)) {
      throw new Error('缓存结构损坏：期望对象')
    }
    return parsed
  } catch (err) {
    console.warn(`[storage] 缓存 ${key} 损坏，已自动降级重置:`, err)
    try {
      uni.removeStorageSync(key)
    } catch (e) {}
    return fallback
  }
}

function safeSetJSON(key, value) {
  try {
    uni.setStorageSync(key, JSON.stringify(value))
    return true
  } catch (err) {
    console.warn(`[storage] 写入缓存 ${key} 失败:`, err)
    return false
  }
}

// --- 登录态 Token & 用户信息 ---
export function getToken() {
  try {
    const t = uni.getStorageSync(STORAGE_KEYS.TOKEN)
    return typeof t === 'string' ? t : ''
  } catch (e) {
    return ''
  }
}

export function getUserInfo() {
  return safeGetJSON(STORAGE_KEYS.USER_INFO, null)
}

export function setAuth(token, user) {
  try {
    uni.setStorageSync(STORAGE_KEYS.TOKEN, String(token || ''))
  } catch (e) {}
  safeSetJSON(STORAGE_KEYS.USER_INFO, user || null)
}

export function clearAuth() {
  try {
    uni.removeStorageSync(STORAGE_KEYS.TOKEN)
    uni.removeStorageSync(STORAGE_KEYS.USER_INFO)
  } catch (e) {}
}

// --- 我的收藏（本地缓存持久化） ---
export function getFavorites() {
  const list = safeGetJSON(STORAGE_KEYS.FAVORITES, [])
  return list.filter((it) => it && it._id)
}

export function isFavorited(itemId) {
  return getFavorites().some((it) => it._id === itemId)
}

export function toggleFavorite(item) {
  if (!item || !item._id) return { favorited: false, list: getFavorites() }
  const list = getFavorites()
  const idx = list.findIndex((it) => it._id === item._id)
  if (idx >= 0) {
    list.splice(idx, 1)
    safeSetJSON(STORAGE_KEYS.FAVORITES, list)
    return { favorited: false, list }
  }
  const snapshot = {
    _id: item._id,
    title: item.title || '',
    type: item.type || 'lost',
    status: item.status || 'open',
    place: item.place || '',
    happenTime: item.happenTime || 0,
    categoryId: item.categoryId || '',
    coverUrl: item.coverUrl || (item.imageUrls && item.imageUrls[0]) || '',
    savedAt: Date.now()
  }
  list.unshift(snapshot)
  safeSetJSON(STORAGE_KEYS.FAVORITES, list)
  return { favorited: true, list }
}

export function removeFavorite(itemId) {
  const list = getFavorites().filter((it) => it._id !== itemId)
  safeSetJSON(STORAGE_KEYS.FAVORITES, list)
  return list
}

export function clearFavorites() {
  safeSetJSON(STORAGE_KEYS.FAVORITES, [])
  return []
}

// --- 最近浏览足迹（去重，最多保留 30 条） ---
export function getHistory() {
  const list = safeGetJSON(STORAGE_KEYS.HISTORY, [])
  return list.filter((it) => it && it._id)
}

export function addHistory(item) {
  if (!item || !item._id) return
  const list = getHistory().filter((it) => it._id !== item._id)
  list.unshift({
    _id: item._id,
    title: item.title || '',
    type: item.type || 'lost',
    status: item.status || 'open',
    place: item.place || '',
    visitedAt: Date.now()
  })
  safeSetJSON(STORAGE_KEYS.HISTORY, list.slice(0, 30))
}

export function clearHistory() {
  safeSetJSON(STORAGE_KEYS.HISTORY, [])
  return []
}
