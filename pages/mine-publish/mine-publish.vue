<template>
  <view class="page-wrap">
    <!-- 顶部栏与快捷发布 -->
    <view class="top-row">
      <text class="page-title">我的发布</text>
      <view class="pub-btn" @click="goPublish">+ 发布新信息</view>
    </view>

    <!-- 状态筛选 Tab -->
    <view class="status-tabs">
      <view
        v-for="tab in statusTabs"
        :key="tab.value"
        class="tab-btn"
        :class="{ active: activeStatus === tab.value }"
        @click="onStatusChange(tab.value)"
      >
        <text>{{ tab.label }}</text>
        <view class="tab-line" v-if="activeStatus === tab.value"></view>
      </view>
    </view>

    <!-- 未登录引导 / 加载中 / 空态 / 失败态 -->
    <sg-state
      v-if="pageState !== 'success'"
      :state="pageState"
      :emptyText="isLoggedIn ? '你还没有发布过此类信息' : '登录后管理你发布的失物与招领'"
      :emptySubText="isLoggedIn ? '点击下方按钮发布一条校园互助信息' : '支持随时编辑、确认关闭、重新开启及导出线索清单'"
      :actionText="isLoggedIn ? '去发布' : '立即登录 / 注册'"
      :errorText="errorMsg"
      :isOffline="isOffline"
      @action="handleEmptyAction"
      @retry="fetchMyItems"
    />

    <!-- 我的发布列表 -->
    <view v-else class="list-wrap">
      <sg-item-card
        v-for="item in list"
        :key="item._id"
        :item="item"
        @click="goDetail(item._id)"
      >
        <template v-slot:topRight>
          <text class="clue-badge" v-if="item.claimCount > 0">{{ item.claimCount }} 条线索</text>
          <text class="clue-muted" v-else>暂无线索</text>
        </template>

        <template v-slot:footer>
          <button
            v-if="item.claimCount > 0"
            class="act-btn outline"
            @click="handleExport(item)"
          >
            导出线索
          </button>
          <button
            v-if="item.status !== 'closed'"
            class="act-btn outline"
            @click="goEdit(item._id)"
          >
            编辑
          </button>
          <button
            v-if="item.status !== 'closed'"
            class="act-btn primary"
            @click="confirmClose(item)"
          >
            确认关闭
          </button>
          <button
            v-if="item.status === 'closed' || item.status === 'claimed'"
            class="act-btn warn"
            @click="confirmReopen(item)"
          >
            重新开启
          </button>
        </template>
      </sg-item-card>
    </view>

    <sg-auth-modal :visible="showAuth" @close="showAuth = false" @success="onLoginSuccess" />
  </view>
</template>

<script>
import { CLOUD_FUNCTIONS, ITEM_STATUS, PAGE_STATE, ERROR_CODE } from '@/common/constants.js'
import { callCloud } from '@/utils/request.js'
import { getToken } from '@/utils/storage.js'

export default {
  data() {
    return {
      pageState: PAGE_STATE.LOADING,
      errorMsg: '加载失败，请重试',
      isOffline: false,
      isLoggedIn: false,
      activeStatus: ITEM_STATUS.ALL,
      statusTabs: [
        { label: '全部', value: ITEM_STATUS.ALL },
        { label: '寻找中', value: ITEM_STATUS.OPEN },
        { label: '已认领', value: ITEM_STATUS.CLAIMED },
        { label: '已关闭', value: ITEM_STATUS.CLOSED }
      ],
      list: [],
      showAuth: false
    }
  },
  onShow() {
    const app = getApp()
    this.isOffline = Boolean(app && app.globalData && app.globalData.isOffline)
    if (app && app.globalData) {
      app.globalData.needRefreshMinePublish = false
    }
    this.isLoggedIn = Boolean(getToken())
    if (!this.isLoggedIn) {
      this.list = []
      this.pageState = PAGE_STATE.EMPTY
      return
    }
    this.fetchMyItems()
  },
  onPullDownRefresh() {
    if (!getToken()) {
      uni.stopPullDownRefresh()
      return
    }
    this.fetchMyItems().finally(() => {
      uni.stopPullDownRefresh()
    })
  },
  methods: {
    async fetchMyItems() {
      this.pageState = PAGE_STATE.LOADING
      try {
        const res = await callCloud(
          CLOUD_FUNCTIONS.MY_ITEMS,
          { status: this.activeStatus, page: 1 },
          { silentError: true }
        )
        this.list = res.list || []
        this.pageState = this.list.length > 0 ? PAGE_STATE.SUCCESS : PAGE_STATE.EMPTY
      } catch (err) {
        if (err && err.code === ERROR_CODE.UNAUTHORIZED) {
          this.isLoggedIn = false
          this.list = []
          this.pageState = PAGE_STATE.EMPTY
          return
        }
        const app = getApp()
        this.isOffline = Boolean(app && app.globalData && app.globalData.isOffline)
        this.errorMsg = (err && err.message) || '获取我的发布失败'
        this.pageState = PAGE_STATE.ERROR
      }
    },
    onStatusChange(val) {
      if (this.activeStatus === val) return
      this.activeStatus = val
      if (this.isLoggedIn) {
        this.fetchMyItems()
      }
    },
    handleEmptyAction() {
      if (!this.isLoggedIn) {
        this.showAuth = true
      } else {
        this.goPublish()
      }
    },
    onLoginSuccess() {
      this.isLoggedIn = true
      this.fetchMyItems()
    },
    goPublish() {
      if (!getToken()) {
        this.showAuth = true
        return
      }
      uni.navigateTo({ url: '/pages/publish/publish' })
    },
    goEdit(id) {
      uni.navigateTo({ url: `/pages/publish/publish?mode=edit&id=${id}` })
    },
    goDetail(id) {
      uni.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    },
    confirmClose(item) {
      uni.showModal({
        title: '确认物品已归还并关闭？',
        content: '关闭后将在 7 天后从公共广场隐藏、30 天后自动清理，期间可随时重新开启。',
        confirmText: '确认关闭',
        success: async (res) => {
          if (!res.confirm) return
          try {
            await callCloud(
              CLOUD_FUNCTIONS.CLOSE_ITEM,
              { itemId: item._id, action: 'close' },
              { loading: true, loadingText: '正在关闭...' }
            )
            uni.showToast({ title: '已关闭', icon: 'success' })
            this.fetchMyItems()
          } catch (e) {}
        }
      })
    },
    confirmReopen(item) {
      uni.showModal({
        title: '重新开启信息？',
        content: '重新开启后物品状态将恢复为“寻找中”，他人可重新认领。',
        confirmText: '重新开启',
        success: async (res) => {
          if (!res.confirm) return
          try {
            await callCloud(
              CLOUD_FUNCTIONS.CLOSE_ITEM,
              { itemId: item._id, action: 'reopen' },
              { loading: true, loadingText: '正在开启...' }
            )
            uni.showToast({ title: '已重新开启', icon: 'success' })
            this.fetchMyItems()
          } catch (e) {}
        }
      })
    },
    // 验收要点 #15：导出 CSV 线索清单并给出保存/复制结果提示
    async handleExport(item) {
      try {
        const res = await callCloud(
          CLOUD_FUNCTIONS.EXPORT_CLAIMS,
          { itemId: item._id },
          { loading: true, loadingText: '正在生成 CSV...' }
        )
        const url = res.downloadUrl || ''
        // #ifdef H5
        if (url) {
          const a = document.createElement('a')
          a.href = url
          a.download = res.fileName || 'claims.csv'
          a.target = '_blank'
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
        }
        uni.showModal({
          title: '线索清单已导出',
          content: `共导出 ${res.count} 条线索，文件已上传云存储（${res.fileName}）。若浏览器未自动下载，可点击下方复制下载链接。`,
          confirmText: '复制链接',
          success: (m) => {
            if (m.confirm && url) {
              uni.setClipboardData({ data: url })
            }
          }
        })
        // #endif

        // #ifndef H5
        if (url) {
          uni.downloadFile({
            url,
            success: (dl) => {
              if (dl.statusCode === 200) {
                uni.showModal({
                  title: 'CSV 导出成功',
                  content: `已下载 ${res.count} 条线索至临时文件，是否打开预览或复制链接？`,
                  confirmText: '复制链接',
                  success: (m) => {
                    if (m.confirm) uni.setClipboardData({ data: url })
                  }
                })
              }
            },
            fail: () => {
              uni.setClipboardData({ data: url })
            }
          })
        }
        // #endif
      } catch (e) {}
    }
  }
}
</script>

<style lang="scss" scoped>
.page-wrap {
  padding: $sg-page-px;
  padding-bottom: 40rpx;
}

.top-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}

.page-title {
  font-size: 38rpx;
  font-weight: 700;
}

.pub-btn {
  padding: 10rpx 24rpx;
  border-radius: $sg-radius-pill;
  background-color: $sg-primary;
  color: #FFFFFF;
  font-size: 24rpx;
  font-weight: 600;
}

.status-tabs {
  background-color: #FFFFFF;
  border-radius: $sg-radius-sm;
  height: 80rpx;
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
}

.tab-btn {
  flex: 1;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  color: $sg-text-sub;
  position: relative;
}

.tab-btn.active {
  color: $sg-primary;
  font-weight: 700;
}

.tab-line {
  position: absolute;
  bottom: 8rpx;
  width: 48rpx;
  height: 6rpx;
  border-radius: 3rpx;
  background-color: $sg-primary;
}

.clue-badge {
  font-size: 22rpx;
  color: $sg-claimed-color;
  font-weight: 600;
}

.clue-muted {
  font-size: 22rpx;
  color: $sg-text-muted;
}

.act-btn {
  margin: 0 0 0 12rpx;
  padding: 0 22rpx;
  height: 56rpx;
  line-height: 56rpx;
  border-radius: $sg-radius-pill;
  font-size: 22rpx;
}

.act-btn.outline {
  background-color: #FFFFFF;
  color: $sg-text-sub;
  border: 1px solid $sg-border;
}

.act-btn.primary {
  background-color: $sg-primary;
  color: #FFFFFF;
  font-weight: 600;
}

.act-btn.warn {
  background-color: #FFFFFF;
  color: $sg-primary;
  border: 1px solid $sg-primary;
}
</style>
