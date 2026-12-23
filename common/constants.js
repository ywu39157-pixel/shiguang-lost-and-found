/**
 * 拾光（Shíguāng）全局工程常量集中管理
 * 对应任务书 6.3(1) 工程约定：集合名、云函数名、状态枚举、错误码与缓存键集中定义，不散落在页面里。
 */

// 1. 云数据库集合名
export const COLLECTIONS = {
  ITEMS: 'items',
  CATEGORIES: 'categories',
  CLAIMS: 'claims',
  USERS: 'users'
}

// 2. 云函数名
export const CLOUD_FUNCTIONS = {
  INIT_SEED: 'init-seed',
  USER_AUTH: 'user-auth',
  GET_ITEM_LIST: 'get-item-list',
  GET_ITEM_DETAIL: 'get-item-detail',
  PUBLISH_ITEM: 'publish-item',
  SUBMIT_CLAIM: 'submit-claim',
  MY_ITEMS: 'my-items',
  CLOSE_ITEM: 'close-item',
  EXPORT_CLAIMS: 'export-claims',
  CLEANUP_CLOSED: 'cleanup-closed-items'
}

// 3. 物品信息类型枚举
export const ITEM_TYPE = {
  ALL: '',
  LOST: 'lost',
  FOUND: 'found'
}

export const ITEM_TYPE_LABEL = {
  [ITEM_TYPE.LOST]: '寻物',
  [ITEM_TYPE.FOUND]: '招领'
}

// 4. 物品状态枚举（仅云端可修改，客户端只读）
export const ITEM_STATUS = {
  ALL: '',
  OPEN: 'open',
  CLAIMED: 'claimed',
  CLOSED: 'closed'
}

export const ITEM_STATUS_META = {
  [ITEM_STATUS.OPEN]: {
    label: '寻找中',
    bannerText: '寻找中 · 如系失主/拾主或有线索，请及时认领',
    color: '#D97706',
    bg: '#FEF3C7'
  },
  [ITEM_STATUS.CLAIMED]: {
    label: '已认领',
    bannerText: '已认领 · 已有同学认领核对中，仍可补充备用线索',
    color: '#2563EB',
    bg: '#DBEAFE'
  },
  [ITEM_STATUS.CLOSED]: {
    label: '已关闭',
    bannerText: '已关闭 · 物品已归还（7 天后公共隐藏，30 天后自动清理）',
    color: '#6B7280',
    bg: '#F3F4F6'
  }
}

// 5. 页面单字段四态状态机（任务书 6.3(2)：每页只用一个状态字段驱动界面）
export const PAGE_STATE = {
  LOADING: 'loading',
  SUCCESS: 'success',
  EMPTY: 'empty',
  ERROR: 'error'
}

// 6. 统一业务错误码与默认提示映射
export const ERROR_CODE = {
  OK: 0,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  SERVER_ERROR: 500
}

export const ERROR_MESSAGE_MAP = {
  [ERROR_CODE.BAD_REQUEST]: '提交参数不符合要求，请检查后重试',
  [ERROR_CODE.UNAUTHORIZED]: '请先登录校园账号后再操作',
  [ERROR_CODE.FORBIDDEN]: '无权操作他人发布的信息',
  [ERROR_CODE.NOT_FOUND]: '该物品信息不存在或已被清理',
  [ERROR_CODE.CONFLICT]: '手慢一步，该物品已被他人抢先认领',
  [ERROR_CODE.SERVER_ERROR]: '云端服务开小差了，请稍后重试'
}

// 7. 分页与本地缓存键名（任务书 6.3(3)：固定每页 8 条）
export const PAGE_SIZE = 8

export const STORAGE_KEYS = {
  TOKEN: 'shiguang_token',
  USER_INFO: 'shiguang_user_info',
  FAVORITES: 'shiguang_favorites',
  HISTORY: 'shiguang_browse_history'
}
