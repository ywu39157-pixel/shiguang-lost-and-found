<template>
  <view class="page-wrap">
    <!-- 顶部搜索框（400ms 防抖自动触发） -->
    <view class="search-box">
      <input
        class="search-input"
        v-model="keyword"
        confirm-type="search"
        placeholder="输入物品名称、地点或特征..."
        @input="onKeywordInput"
        @confirm="resetAndFetch"
      />
      <text class="clear-btn" v-if="keyword" @click="clearKeyword">×</text>
      <text class="search-btn" @click="resetAndFetch">搜索</text>
    </view>

    <!-- 组合筛选卡片 -->
    <view class="filter-card">
      <view class="filter-row-top">
        <view class="type-pills">
          <text
            v-for="t in typeOptions"
            :key="t.value"
            class="mini-pill"
            :class="{ active: filters.type === t.value }"
            @click="setFilter('type', t.value)"
          >
            {{ t.label }}
          </text>
        </view>
        <text class="reset-link" @click="resetAllFilters">重置筛选</text>
      </view>

      <view class="filter-row-bottom">
        <picker mode="selector" :range="categoryPickerLabels" :value="categoryIndex" @change="onCategoryPick">
          <view class="drop-chip" :class="{ active: !!filters.categoryId }">
            <text>{{ currentCategoryLabel }} ▾</text>
          </view>
        </picker>

        <picker mode="selector" :range="statusPickerLabels" :value="statusIndex" @change="onStatusPick">
          <view class="drop-chip" :class="{ active: !!filters.status }">
            <text>{{ currentStatusLabel }} ▾</text>
          </view>
        </picker>

        <picker mode="selector" :range="sortPickerLabels" :value="sortIndex" @change="onSortPick">
          <view class="drop-chip">
            <text>{{ sortOptions[sortIndex].label }} ▾</text>
          </view>
        </picker>
      </view>
    </view>

    <view class="summary-bar" v-if="pageState === 'success'">
      <text>共找到 {{ total }} 条匹配记录（每页 {{ pageSize }} 条）</text>
    </view>

    <!-- 四态视图（单字段 pageState） -->
    <sg-state
      v-if="pageState !== 'success'"
      :state="pageState"
      emptyText="没有找到匹配的失物信息"
      emptySubText="换个关键词或放宽筛选条件试试看"
      actionText="重置筛选条件"
      :errorText="errorMsg"
      :isOffline="isOffline"
      @action="resetAllFilters"
      @retry="resetAndFetch"
    />

    <!-- 结果列表 -->
    <view v-else class="result-list">
      <sg-item-card
        v-for="item in list"
        :key="item._id"
        :item="item"
        @click="goDetail(item._id)"
      />

      <view class="load-footer">
        <text v-if="loadingMore">正在加载下一页...</text>
        <text v-else-if="hasMore">上拉加载更多（已显示 {{ list.length }} / {{ total }} 条）</text>
        <text v-else>—— 已显示全部共 {{ total }} 条 ——</text>
      </view>
    </view>
  </view>
</template>

<script>
import { CLOUD_FUNCTIONS, ITEM_TYPE, ITEM_STATUS, PAGE_STATE, PAGE_SIZE } from '@/common/constants.js'
import { callCloud, debounce } from '@/utils/request.js'

export default {
  data() {
    return {
      pageState: PAGE_STATE.LOADING,
      errorMsg: '加载失败，请重试',
      isOffline: false,
      keyword: '',
      filters: {
        type: ITEM_TYPE.ALL,
        categoryId: '',
        status: ITEM_STATUS.ALL,
        sortBy: 'createdAt'
      },
      categories: [],
      list: [],
      page: 1,
      pageSize: PAGE_SIZE,
      total: 0,
      hasMore: false,
      // 工程约定 6.3(3)：分页请求锁（仅防并发重入，不参与四态切换）
      isFetching: false,
      loadingMore: false,
      typeOptions: [
        { label: '全部', value: ITEM_TYPE.ALL },
        { label: '寻物', value: ITEM_TYPE.LOST },
        { label: '招领', value: ITEM_TYPE.FOUND }
      ],
      statusOptions: [
        { label: '状态: 全部', value: ITEM_STATUS.ALL },
        { label: '寻找中', value: ITEM_STATUS.OPEN },
        { label: '已认领', value: ITEM_STATUS.CLAIMED },
        { label: '已关闭', value: ITEM_STATUS.CLOSED }
      ],
      sortOptions: [
        { label: '最新发布', value: 'createdAt' },
        { label: '发生时间', value: 'happenTime' }
      ]
    }
  },
  computed: {
    categoryOptions() {
      return [{ _id: '', name: '全部分类' }, ...this.categories]
    },
    categoryPickerLabels() {
      return this.categoryOptions.map((c) => c.name)
    },
    categoryIndex() {
      const idx = this.categoryOptions.findIndex((c) => c._id === this.filters.categoryId)
      return idx >= 0 ? idx : 0
    },
    currentCategoryLabel() {
      return this.categoryOptions[this.categoryIndex] ? this.categoryOptions[this.categoryIndex].name : '全部分类'
    },
    statusPickerLabels() {
      return this.statusOptions.map((s) => s.label)
    },
    statusIndex() {
      const idx = this.statusOptions.findIndex((s) => s.value === this.filters.status)
      return idx >= 0 ? idx : 0
    },
    currentStatusLabel() {
      return this.statusOptions[this.statusIndex] ? this.statusOptions[this.statusIndex].label : '状态: 全部'
    },
    sortPickerLabels() {
      return this.sortOptions.map((s) => s.label)
    },
    sortIndex() {
      const idx = this.sortOptions.findIndex((s) => s.value === this.filters.sortBy)
      return idx >= 0 ? idx : 0
    }
  },
  onLoad() {
    // 验收要点 #16：400ms 搜索防抖
    this.debouncedSearch = debounce(() => {
      this.resetAndFetch()
    }, 400)
    this.resetAndFetch()
  },
  onShow() {
    const app = getApp()
    this.isOffline = Boolean(app && app.globalData && app.globalData.isOffline)
    // 消费首页宫格 / 查看更多传来的跨 TabBar 参数
    if (app && app.globalData && app.globalData.pendingListFilter) {
      const pf = app.globalData.pendingListFilter
      app.globalData.pendingListFilter = null
      this.filters.type = pf.type || ''
      this.filters.categoryId = pf.categoryId || ''
      this.filters.status = pf.status || ''
      this.keyword = pf.keyword || ''
      this.resetAndFetch()
    }
  },
  onUnload() {
    if (this.debouncedSearch) {
      this.debouncedSearch.cancel()
    }
  },
  onPullDownRefresh() {
    this.resetAndFetch().finally(() => {
      uni.stopPullDownRefresh()
    })
  },
  onReachBottom() {
    if (!this.hasMore || this.isFetching) return
    this.fetchPage(this.page + 1, true)
  },
  methods: {
    onKeywordInput() {
      if (this.debouncedSearch) {
        this.debouncedSearch()
      }
    },
    clearKeyword() {
      this.keyword = ''
      this.resetAndFetch()
    },
    setFilter(key, val) {
      if (this.filters[key] === val) return
      this.filters[key] = val
      this.resetAndFetch()
    },
    onCategoryPick(e) {
      const idx = Number(e.detail.value) || 0
      const chosen = this.categoryOptions[idx]
      this.setFilter('categoryId', chosen ? chosen._id : '')
    },
    onStatusPick(e) {
      const idx = Number(e.detail.value) || 0
      const chosen = this.statusOptions[idx]
      this.setFilter('status', chosen ? chosen.value : '')
    },
    onSortPick(e) {
      const idx = Number(e.detail.value) || 0
      const chosen = this.sortOptions[idx]
      this.setFilter('sortBy', chosen ? chosen.value : 'createdAt')
    },
    resetAllFilters() {
      this.keyword = ''
      this.filters = {
        type: ITEM_TYPE.ALL,
        categoryId: '',
        status: ITEM_STATUS.ALL,
        sortBy: 'createdAt'
      }
      this.resetAndFetch()
    },
    // 工程约定 6.3(3)：切换筛选或搜索必须重置页码并清空列表
    resetAndFetch() {
      this.page = 1
      this.list = []
      this.hasMore = false
      return this.fetchPage(1, false)
    },
    async fetchPage(targetPage, append) {
      if (this.isFetching) return
      this.isFetching = true
      if (append) {
        this.loadingMore = true
      } else {
        this.pageState = PAGE_STATE.LOADING
      }

      try {
        const res = await callCloud(
          CLOUD_FUNCTIONS.GET_ITEM_LIST,
          {
            type: this.filters.type,
            categoryId: this.filters.categoryId,
            status: this.filters.status,
            sortBy: this.filters.sortBy,
            keyword: this.keyword.trim(),
            page: targetPage,
            includeCategories: this.categories.length === 0
          },
          { silentError: true }
        )

        if (Array.isArray(res.categories) && res.categories.length > 0) {
          this.categories = res.categories
        }

        const incoming = res.list || []
        if (append) {
          // 防重复拼接保护
          const existIds = new Set(this.list.map((it) => it._id))
          const uniqueIncoming = incoming.filter((it) => !existIds.has(it._id))
          this.list = this.list.concat(uniqueIncoming)
        } else {
          this.list = incoming
        }

        this.page = targetPage
        this.total = res.total || 0
        this.hasMore = Boolean(res.hasMore)
        this.pageState = this.list.length > 0 ? PAGE_STATE.SUCCESS : PAGE_STATE.EMPTY
      } catch (err) {
        const app = getApp()
        this.isOffline = Boolean(app && app.globalData && app.globalData.isOffline)
        this.errorMsg = (err && err.message) || '检索失败，请重试'
        if (!append) {
          this.pageState = PAGE_STATE.ERROR
        } else {
          uni.showToast({ title: this.errorMsg, icon: 'none' })
        }
      } finally {
        this.isFetching = false
        this.loadingMore = false
      }
    },
    goDetail(id) {
      uni.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    }
  }
}
</script>

<style lang="scss" scoped>
.page-wrap {
  padding: $sg-page-px;
  padding-bottom: 40rpx;
}

.search-box {
  height: 78rpx;
  background-color: #FFFFFF;
  border: 1px solid $sg-border;
  border-radius: $sg-radius-pill;
  padding: 0 24rpx;
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
}

.search-input {
  flex: 1;
  font-size: 26rpx;
}

.clear-btn {
  padding: 0 14rpx;
  font-size: 34rpx;
  color: $sg-text-muted;
}

.search-btn {
  padding-left: 18rpx;
  border-left: 1px solid $sg-border;
  font-size: 26rpx;
  font-weight: 600;
  color: $sg-primary;
}

.filter-card {
  background-color: #FFFFFF;
  border-radius: $sg-radius-card;
  padding: 20rpx 22rpx;
  margin-bottom: 20rpx;
}

.filter-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 18rpx;
  border-bottom: 1px solid $sg-divider;
}

.type-pills {
  display: flex;
  align-items: center;
}

.mini-pill {
  padding: 8rpx 26rpx;
  border-radius: $sg-radius-pill;
  background-color: $sg-divider;
  color: $sg-text-sub;
  font-size: 24rpx;
  margin-right: 14rpx;
}

.mini-pill.active {
  background-color: $sg-primary;
  color: #FFFFFF;
  font-weight: 600;
}

.reset-link {
  font-size: 24rpx;
  color: $sg-primary;
}

.filter-row-bottom {
  display: flex;
  justify-content: space-between;
  padding-top: 16rpx;
}

.drop-chip {
  width: 208rpx;
  height: 56rpx;
  line-height: 56rpx;
  text-align: center;
  border-radius: 12rpx;
  background-color: $sg-bg;
  color: $sg-text-sub;
  font-size: 24rpx;
}

.drop-chip.active {
  background-color: $sg-primary-light;
  color: $sg-primary-dark;
  font-weight: 600;
}

.summary-bar {
  font-size: 22rpx;
  color: $sg-text-muted;
  margin-bottom: 14rpx;
  padding-left: 6rpx;
}

.load-footer {
  text-align: center;
  padding: 24rpx 0;
  font-size: 24rpx;
  color: $sg-text-muted;
}
</style>
