<template>
  <view class="page-wrap">
    <!-- 顶部品牌与公告 -->
    <view class="top-header">
      <text class="brand">拾光</text>
      <text class="sub-brand">校园失物招领</text>
    </view>

    <view class="notice-bar">
      <text>公告：请核对失物细节再交接，贵重物品建议在保卫处或食堂服务台交接。</text>
    </view>

    <!-- 快捷搜索栏 -->
    <view class="search-pill" @click="goSearch({})">
      <text class="search-placeholder">搜索物品名称、地点或特征...</text>
      <text class="search-go">去检索</text>
    </view>

    <!-- 寻物 / 招领 切换 -->
    <view class="type-row">
      <view
        v-for="tab in typeTabs"
        :key="tab.value"
        class="type-pill"
        :class="{ active: activeType === tab.value }"
        @click="onTypeChange(tab.value)"
      >
        {{ tab.label }}
      </view>
    </view>

    <!-- 8 分类宫格（全部来自云端 categories 集合） -->
    <view class="grid-card" v-if="categories.length > 0">
      <view class="cat-grid">
        <view
          class="cat-item"
          v-for="cat in categories"
          :key="cat._id"
          @click="goSearch({ categoryId: cat._id })"
        >
          <image class="cat-icon" :src="cat.icon" mode="aspectFit" />
          <text class="cat-name">{{ cat.name }}</text>
        </view>
      </view>
    </view>

    <!-- 最新信息流标题 -->
    <view class="section-head">
      <text class="section-title">最新信息</text>
      <text class="section-more" @click="goSearch({ type: activeType })">查看更多 ›</text>
    </view>

    <!-- 单字段四态驱动视图 -->
    <sg-state
      v-if="pageState !== 'success'"
      :state="pageState"
      emptyText="暂无失物招领信息"
      emptySubText="成为第一个发布校园互助信息的同学吧"
      actionText="去发布"
      :errorText="errorMsg"
      :isOffline="isOffline"
      @action="handleGoPublish"
      @retry="fetchHomeData"
    />

    <view v-else class="list-wrap">
      <sg-item-card
        v-for="item in items"
        :key="item._id"
        :item="item"
        @click="goDetail(item._id)"
      />
      <view class="more-bar" @click="goSearch({ type: activeType })">
        <text>点击前往检索页查看更多（共 {{ total }} 条） ›</text>
      </view>
    </view>

    <!-- 右下角悬浮发布按钮 -->
    <view class="fab-btn" @click="handleGoPublish">
      <text class="fab-plus">+</text>
    </view>

    <!-- 登录弹窗（游客点击发布时自动弹出） -->
    <sg-auth-modal :visible="showAuth" @close="showAuth = false" @success="onLoginSuccess" />
  </view>
</template>

<script>
import { CLOUD_FUNCTIONS, ITEM_TYPE, PAGE_STATE } from '@/common/constants.js'
import { callCloud } from '@/utils/request.js'
import { getToken } from '@/utils/storage.js'

export default {
  data() {
    return {
      // 工程约定 6.3(2)：单字段驱动页面四态
      pageState: PAGE_STATE.LOADING,
      errorMsg: '加载失败，请重试',
      isOffline: false,
      activeType: ITEM_TYPE.ALL,
      typeTabs: [
        { label: '全部', value: ITEM_TYPE.ALL },
        { label: '寻物', value: ITEM_TYPE.LOST },
        { label: '招领', value: ITEM_TYPE.FOUND }
      ],
      categories: [],
      items: [],
      total: 0,
      showAuth: false
    }
  },
  onLoad() {
    this.fetchHomeData()
  },
  onShow() {
    const app = getApp()
    this.isOffline = Boolean(app && app.globalData && app.globalData.isOffline)
    if (this.pageState === PAGE_STATE.SUCCESS) {
      this.fetchHomeData(true)
    }
  },
  onPullDownRefresh() {
    this.fetchHomeData(true).finally(() => {
      uni.stopPullDownRefresh()
    })
  },
  methods: {
    async fetchHomeData(silent = false) {
      if (!silent) {
        this.pageState = PAGE_STATE.LOADING
      }
      try {
        const res = await callCloud(
          CLOUD_FUNCTIONS.GET_ITEM_LIST,
          {
            type: this.activeType,
            page: 1,
            includeCategories: this.categories.length === 0
          },
          { silentError: true }
        )
        if (Array.isArray(res.categories) && res.categories.length > 0) {
          this.categories = res.categories
        }
        this.items = res.list || []
        this.total = res.total || 0
        this.pageState = this.items.length > 0 ? PAGE_STATE.SUCCESS : PAGE_STATE.EMPTY
      } catch (err) {
        const app = getApp()
        this.isOffline = Boolean(app && app.globalData && app.globalData.isOffline)
        this.errorMsg = (err && err.message) || '数据加载失败'
        this.pageState = PAGE_STATE.ERROR
      }
    },
    onTypeChange(val) {
      if (this.activeType === val) return
      this.activeType = val
      this.fetchHomeData()
    },
    // 思考题 6 实践：switchTab 跳转 TabBar 页不能带 URL 参数，通过 globalData 中转筛选条件
    goSearch(filter) {
      const app = getApp()
      if (app && app.globalData) {
        app.globalData.pendingListFilter = filter || {}
      }
      uni.switchTab({ url: '/pages/list/list' })
    },
    goDetail(id) {
      uni.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    },
    handleGoPublish() {
      if (!getToken()) {
        this.showAuth = true
        return
      }
      uni.navigateTo({ url: '/pages/publish/publish' })
    },
    onLoginSuccess() {
      uni.navigateTo({ url: '/pages/publish/publish' })
    }
  }
}
</script>

<style lang="scss" scoped>
.page-wrap {
  padding: $sg-page-px;
  padding-bottom: 120rpx;
}

.top-header {
  display: flex;
  align-items: baseline;
  margin-bottom: 16rpx;
}

.brand {
  font-size: 40rpx;
  font-weight: 700;
  color: $sg-text-main;
  margin-right: 16rpx;
}

.sub-brand {
  font-size: 24rpx;
  color: $sg-text-sub;
}

.notice-bar {
  background-color: $sg-primary-light;
  color: $sg-primary-dark;
  border-radius: $sg-radius-sm;
  padding: 18rpx 22rpx;
  font-size: 24rpx;
  margin-bottom: 20rpx;
}

.search-pill {
  height: 76rpx;
  background-color: #FFFFFF;
  border: 1px solid $sg-border;
  border-radius: $sg-radius-pill;
  padding: 0 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}

.search-placeholder {
  font-size: 26rpx;
  color: $sg-text-muted;
}

.search-go {
  font-size: 24rpx;
  color: $sg-primary;
  font-weight: 600;
}

.type-row {
  display: flex;
  margin-bottom: 20rpx;
}

.type-pill {
  padding: 10rpx 32rpx;
  border-radius: $sg-radius-pill;
  background-color: #FFFFFF;
  border: 1px solid $sg-border;
  color: $sg-text-sub;
  font-size: 26rpx;
  margin-right: 16rpx;
}

.type-pill.active {
  background-color: $sg-primary;
  border-color: $sg-primary;
  color: #FFFFFF;
  font-weight: 600;
}

.grid-card {
  background-color: #FFFFFF;
  border-radius: $sg-radius-card;
  padding: 24rpx 12rpx 8rpx;
  margin-bottom: 24rpx;
}

.cat-grid {
  display: flex;
  flex-wrap: wrap;
}

.cat-item {
  width: 25%;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 20rpx;
}

.cat-icon {
  width: 92rpx;
  height: 92rpx;
}

.cat-name {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: $sg-text-sub;
}

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: 700;
  color: $sg-text-main;
}

.section-more {
  font-size: 24rpx;
  color: $sg-primary;
}

.more-bar {
  text-align: center;
  padding: 20rpx 0;
  font-size: 24rpx;
  color: $sg-primary-dark;
}

.fab-btn {
  position: fixed;
  right: 32rpx;
  bottom: 140rpx;
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  background-color: $sg-primary;
  box-shadow: 0 8rpx 24rpx rgba(245, 158, 11, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
}

.fab-plus {
  color: #FFFFFF;
  font-size: 52rpx;
  font-weight: 700;
  line-height: 1;
}
</style>
