/**
 * 统一云函数调用封装与公共工具方法
 * 对应任务书 6.3(1)：所有云函数经统一封装发起，统一开关 loading、自动附带 JWT、统一错误码映射。
 */
import { ERROR_CODE, ERROR_MESSAGE_MAP } from '@/common/constants.js'
import { getToken, clearAuth } from '@/utils/storage.js'

/**
 * 统一调用 uniCloud 云函数
 * @param {string} name 云函数名（来自 CLOUD_FUNCTIONS）
 * @param {object} data 请求业务参数
 * @param {object} options { loading: Boolean, loadingText: String, silentError: Boolean }
 */
export async function callCloud(name, data = {}, options = {}) {
  const { loading = false, loadingText = '加载中...', silentError = false } = options

  // 断网前置拦截提示
  const app = typeof getApp === 'function' ? getApp() : null
  if (app && app.globalData && app.globalData.isOffline) {
    const offlineErr = { code: -1, message: '当前网络已断开，请检查网络连接' }
    if (!silentError) {
      uni.showToast({ title: offlineErr.message, icon: 'none' })
    }
    throw offlineErr
  }

  if (loading) {
    uni.showLoading({ title: loadingText, mask: true })
  }

  try {
    const token = getToken()
    const res = await uniCloud.callFunction({
      name,
      data: {
        ...data,
        token
      }
    })

    const result = res && res.result
    if (!result || typeof result.code === 'undefined') {
      throw { code: ERROR_CODE.SERVER_ERROR, message: '云端返回格式异常' }
    }

    if (result.code === ERROR_CODE.OK) {
      return result.data
    }

    // 401：Token 缺失或过期，统一清理失效登录态
    if (result.code === ERROR_CODE.UNAUTHORIZED) {
      clearAuth()
    }

    const msg = result.message || ERROR_MESSAGE_MAP[result.code] || '操作失败，请重试'
    const bizErr = { code: result.code, message: msg, data: result.data }
    if (!silentError && result.code !== ERROR_CODE.CONFLICT) {
      uni.showToast({ title: msg, icon: 'none', duration: 2200 })
    }
    throw bizErr
  } catch (err) {
    if (err && typeof err.code !== 'undefined') {
      throw err
    }
    const netErr = { code: ERROR_CODE.SERVER_ERROR, message: '网络请求失败，请检查网络或云函数是否已上传' }
    if (!silentError) {
      uni.showToast({ title: netErr.message, icon: 'none', duration: 2200 })
    }
    throw netErr
  } finally {
    if (loading) {
      uni.hideLoading()
    }
  }
}

/**
 * 上传单张本地图片到 uniCloud 云存储，带上传进度回调，返回 fileID
 */
export function uploadImageToCloud(filePath, onProgress) {
  return new Promise((resolve, reject) => {
    const extMatch = String(filePath).match(/\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i)
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg'
    const cloudPath = `items/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`

    uniCloud.uploadFile({
      filePath,
      cloudPath,
      onUploadProgress: (progressEvent) => {
        if (typeof onProgress === 'function' && progressEvent && progressEvent.total > 0) {
          const percent = Math.min(99, Math.round((progressEvent.loaded * 100) / progressEvent.total))
          onProgress(percent)
        }
      },
      success: (res) => {
        if (res && res.fileID) {
          if (typeof onProgress === 'function') onProgress(100)
          resolve(res.fileID)
        } else {
          reject(new Error('未返回有效 fileID'))
        }
      },
      fail: (err) => {
        reject(err || new Error('图片上传失败'))
      }
    })
  })
}

/**
 * 格式化时间戳为可读文本（YYYY-MM-DD HH:mm）
 */
export function formatTime(ts) {
  if (!ts) return '未知时间'
  const d = new Date(Number(ts))
  if (Number.isNaN(d.getTime())) return '未知时间'
  const pad = (n) => (n < 10 ? '0' + n : '' + n)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * 函数防抖（用于检索页关键字输入，避免频繁请求云函数）
 */
export function debounce(fn, wait = 400) {
  let timer = null
  const debounced = function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      fn.apply(this, args)
    }, wait)
  }
  debounced.cancel = () => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  }
  return debounced
}
