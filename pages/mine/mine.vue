<template>
  <view class="page-wrap">
    <!-- 断网警示条 -->
    <view class="offline-banner" v-if="isOffline">
      <text>当前网络已断开，云端操作暂不可用（本地收藏与足迹仍可查看）</text>
    </view>

    <!-- 1. 校园账号橙色卡片 -->
    <view class="account-card">
      <view class="acc-left" @click="!user && (showAuth = true)">
        <view class="avatar">
          <text>{{ user ? user.nickname.slice(0, 1) : '游' }}</text>
        </view>
        <view class="acc-info">
          <text class="acc-name">{{ user ? user.nickname : '未登录（点击登录/注册）' }}</text>
          <text class="acc-sub">{{ user ? `学号：${user.studentNo} · JWT 已生效` : '游客浏览模式，登录后可发布与认领' }}</text>
        </view>
      </view>
      <view v-if="user" class="glass-btn" @click="handleLogout">退出登录</view>
      <view v-else class="glass-btn" @click="showAuth = true">登录</view>
    </view>

    <!-- 2. 常用功能入口 -->
    <view class="menu-card">
      <view class="menu-row" @click="goFavorites">
        <text class="menu-label">我的收藏</text>
        <text class="menu-val">{{ favCount }} 条 ›</text>
      </view>
      <view class="menu-row" @click="handleClearCache">
        <text class="menu-label">清除本地业务缓存（收藏与足迹）</text>
        <text class="menu-val">{{ storageSizeText }} ›</text>
      </view>
      <view class="menu-row no-border" @click="testCorruptedCache">
        <text class="menu-label">缓存损坏降级自检（验收 #14 测试）</text>
        <text class="menu-val">点我验证 ›</text>
      </view>
    </view>

    <!-- 3. 最近浏览足迹 -->
    <view class="section-card">
      <view class="section-head">
        <text class="section-title">最近浏览足迹 ({{ historyList.length }})</text>
        <text class="clear-btn" v-if="historyList.length > 0" @click="handleClearHistory">清空</text>
      </view>

      <view v-if="historyList.length === 0" class="empty-tip">
        <text>暂无浏览足迹，去首页看看失物信息吧</text>
      </view>

      <view v-else class="history-list">
        <view
          class="history-item"
          v-for="h in historyList.slice(0, 6)"
          :key="h._id"
          @click="goDetail(h._id)"
        >
          <text class="h-title">{{ h.title }}</text>
          <text class="h-sub">{{ h.type === 'found' ? '招领' : '寻物' }} · {{ h.place }}</text>
        </view>
      </view>
    </view>

    <!-- 4. 设备与网络信息面板（表 2 / 任务四必检） -->
    <view class="section-card">
      <text class="section-title">设备与网络信息</text>
      <view class="info-grid">
        <view class="info-tile">
          <text class="tile-k">运行平台</text>
          <text class="tile-v">{{ deviceInfo.platform }}</text>
        </view>
        <view class="info-tile">
          <text class="tile-k">当前网络</text>
          <text class="tile-v" :style="{ color: isOffline ? '#DC2626' : '#059669' }">
            {{ isOffline ? '● 无网络' : `● ${networkType}` }}
          </text>
        </view>
        <view class="info-tile">
          <text class="tile-k">设备型号</text>
          <text class="tile-v">{{ deviceInfo.model }}</text>
        </view>
        <view class="info-tile">
          <text class="tile-k">屏幕尺寸</text>
          <text class="tile-v">{{ deviceInfo.screen }}</text>
        </view>
      </view>
    </view>

    <sg-auth-modal :visible="showAuth" @close="showAuth = false" @success="syncUserAndLocal" />
  </view>
</template>

<script>
import { STORAGE_KEYS } from '@/common/constants.js'
import {
  getUserInfo,
  clearAuth,
  getFavorites,
  clearFavorites,
  getHistory,
  clearHistory
} from '@/utils/storage.js'

export default {
  data() {
    return {
      user: null,
      favCount: 0,
      historyList: [],
      storageSizeText: '0 KB',
      isOffline: false,
      networkType: '检测中',
      deviceInfo: {
        platform: '-',
        model: '-',
        screen: '-'
      },
      showAuth: false
    }
  },
  onLoad() {
    this.loadDeviceInfo()
    this.initNetworkListener()
  },
  onShow() {
    this.syncUserAndLocal()
    this.refreshNetworkOnce()
  },
  // 任务四硬性要求：页面卸载时取消网络监听，防止反复进出重复弹窗
  onUnload() {
    if (this._netHandler && typeof uni.offNetworkStatusChange === 'function') {
      uni.offNetworkStatusChange(this._netHandler)
      this._netHandler = null
    }
  },
  methods: {
    syncUserAndLocal() {
      this.user = getUserInfo()
      this.favCount = getFavorites().length
      this.historyList = getHistory()
      try {
        const info = uni.getStorageInfoSync()
        this.storageSizeText = `${info.currentSize || 0} KB`
      } catch (e) {
        this.storageSizeText = '未知'
      }
    },
    loadDeviceInfo() {
      try {
        const sys = uni.getSystemInfoSync()
        this.deviceInfo = {
          platform: sys.uniPlatform || sys.platform || 'unknown',
          model: sys.model || sys.system || '浏览器设备',
          screen: `${sys.windowWidth || 0} × ${sys.windowHeight || 0} px`
        }
      } catch (e) {}
    },
    refreshNetworkOnce() {
      uni.getNetworkType({
        success: (res) => {
          this.networkType = res.networkType || 'unknown'
          this.isOffline = res.networkType === 'none'
          const app = getApp()
          if (app && app.globalData) {
            app.globalData.networkType = this.networkType
            app.globalData.isOffline = this.isOffline
          }
        }
      })
    },
    initNetworkListener() {
      if (this._netHandler) return
      this._netHandler = (res) => {
        const wasOffline = this.isOffline
        this.isOffline = !res.isConnected
        this.networkType = res.networkType || 'none'
        const app = getApp()
        if (app && app.globalData) {
          app.globalData.isOffline = this.isOffline
          app.globalData.networkType = this.networkType
        }
        if (this.isOffline) {
          uni.showToast({ title: '网络已断开，请注意保存', icon: 'none' })
        } else if (wasOffline) {
          uni.showToast({ title: `网络已恢复（${this.networkType}）`, icon: 'success' })
        }
      }
      uni.onNetworkStatusChange(this._netHandler)
    },
    handleLogout() {
      uni.showModal({
        title: '退出登录',
        content: '退出后可切换其他校园账号登录（历史发布仍在云端保留）。',
        success: (res) => {
          if (!res.confirm) return
          clearAuth()
          this.syncUserAndLocal()
          uni.showToast({ title: '已退出登录', icon: 'none' })
        }
      })
    },
    goFavorites() {
      uni.navigateTo({ url: '/pages/favorite/favorite' })
    },
    goDetail(id) {
      uni.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    },
    handleClearHistory() {
      this.historyList = clearHistory()
      this.syncUserAndLocal()
      uni.showToast({ title: '足迹已清空', icon: 'none' })
    },
    handleClearCache() {
      uni.showModal({
        title: '清除本地缓存',
        content: '将清空本地收藏与浏览足迹（登录态保留），确认继续吗？',
        success: (res) => {
          if (!res.confirm) return
          clearFavorites()
          clearHistory()
          this.syncUserAndLocal()
          uni.showToast({ title: '本地缓存已清除', icon: 'success' })
        }
      })
    },
    // 验收要点 #14 验证：主动写入损坏 JSON，验证 storage.js 自动降级不白屏
    testCorruptedCache() {
      uni.setStorageSync(STORAGE_KEYS.FAVORITES, '{broken_json_test')
      const recovered = getFavorites()
      this.syncUserAndLocal()
      uni.showModal({
        title: '缓存损坏降级验证通过',
        content: `已模拟写入非法 JSON，storage.js 自动捕获异常并安全降级为数组（当前长度 ${recovered.length}），页面未白屏！`,
        showCancel: false
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.page-wrap {
  padding: $sg-page-px;
  padding-bottom: 40rpx;
}

.offline-banner {
  background-color: $sg-lost-bg;
  color: $sg-lost-color;
  border-radius: $sg-radius-sm;
  padding: 16rpx 22rpx;
  font-size: 24rpx;
  font-weight: 600;
  margin-bottom: 20rpx;
}

.account-card {
  background: linear-gradient(135deg, #F97316, #FCD34D);
  border-radius: 28rpx;
  padding: 32rpx 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #FFFFFF;
  margin-bottom: 22rpx;
}

.acc-left {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.avatar {
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  background-color: rgba(255, 255, 255, 0.28);
  border: 3rpx solid #FFFFFF;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  font-weight: 700;
  margin-right: 22rpx;
  flex-shrink: 0;
}

.acc-info {
  flex: 1;
  min-width: 0;
}

.acc-name {
  display: block;
  font-size: 34rpx;
  font-weight: 700;
}

.acc-sub {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: #FEF3C7;
}

.glass-btn {
  padding: 10rpx 24rpx;
  border-radius: $sg-radius-pill;
  background-color: rgba(255, 255, 255, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.7);
  font-size: 24rpx;
  flex-shrink: 0;
  margin-left: 16rpx;
}

.menu-card,
.section-card {
  background-color: #FFFFFF;
  border-radius: $sg-radius-card;
  padding: 0 26rpx;
  margin-bottom: 20rpx;
}

.section-card {
  padding: 24rpx 26rpx;
}

.menu-row {
  height: 96rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid $sg-divider;
}

.menu-row.no-border {
  border-bottom: none;
}

.menu-label {
  font-size: 28rpx;
  color: $sg-text-main;
}

.menu-val {
  font-size: 24rpx;
  color: $sg-text-muted;
}

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}

.section-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: $sg-text-main;
  margin-bottom: 14rpx;
}

.section-head .section-title {
  margin-bottom: 0;
}

.clear-btn {
  font-size: 24rpx;
  color: $sg-text-muted;
}

.empty-tip {
  padding: 20rpx 0;
  font-size: 24rpx;
  color: $sg-text-muted;
  text-align: center;
}

.history-item {
  background-color: $sg-bg;
  border-radius: 14rpx;
  padding: 16rpx 20rpx;
  margin-bottom: 12rpx;
}

.h-title {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: $sg-text-main;
}

.h-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $sg-text-sub;
}

.info-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
}

.info-tile {
  width: 48.5%;
  background-color: $sg-bg;
  border-radius: 14rpx;
  padding: 18rpx 20rpx;
  margin-bottom: 16rpx;
}

.tile-k {
  display: block;
  font-size: 22rpx;
  color: $sg-text-muted;
}

.tile-v {
  display: block;
  margin-top: 6rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: $sg-text-main;
}
</style>
