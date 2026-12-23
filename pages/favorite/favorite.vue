<template>
  <view class="page-wrap">
    <!-- 顶部统计与一键清空 -->
    <view class="count-bar">
      <text class="count-text">共收藏 {{ list.length }} 条信息（本地缓存持久化）</text>
      <text class="clear-link" v-if="list.length > 0" @click="handleClearAll">清空收藏</text>
    </view>

    <!-- 单字段状态驱动 -->
    <sg-state
      v-if="pageState !== 'success'"
      :state="pageState"
      emptyText="还没有收藏任何信息"
      emptySubText="在物品详情页点亮星标即可加入收藏"
      actionText="去首页逛逛"
      @action="goHome"
    />

    <view v-else class="fav-list">
      <sg-item-card
        v-for="item in list"
        :key="item._id"
        :item="item"
        @click="goDetail(item._id)"
      >
        <template v-slot:topRight>
          <text class="del-pill" @click.stop="handleRemove(item._id)">取消收藏</text>
        </template>
      </sg-item-card>
    </view>
  </view>
</template>

<script>
import { PAGE_STATE } from '@/common/constants.js'
import { getFavorites, removeFavorite, clearFavorites } from '@/utils/storage.js'

export default {
  data() {
    return {
      pageState: PAGE_STATE.EMPTY,
      list: []
    }
  },
  onShow() {
    this.loadFavorites()
  },
  methods: {
    loadFavorites() {
      // storage.js 内置 JSON 损坏容错降级，绝不白屏
      this.list = getFavorites()
      this.pageState = this.list.length > 0 ? PAGE_STATE.SUCCESS : PAGE_STATE.EMPTY
    },
    handleRemove(id) {
      this.list = removeFavorite(id)
      this.pageState = this.list.length > 0 ? PAGE_STATE.SUCCESS : PAGE_STATE.EMPTY
      uni.showToast({ title: '已取消收藏', icon: 'none' })
    },
    handleClearAll() {
      uni.showModal({
        title: '清空收藏',
        content: '确认清空全部本地收藏记录吗？',
        confirmText: '确认清空',
        success: (res) => {
          if (!res.confirm) return
          this.list = clearFavorites()
          this.pageState = PAGE_STATE.EMPTY
          uni.showToast({ title: '已清空', icon: 'none' })
        }
      })
    },
    goDetail(id) {
      uni.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    },
    goHome() {
      uni.switchTab({ url: '/pages/index/index' })
    }
  }
}
</script>

<style lang="scss" scoped>
.page-wrap {
  padding: $sg-page-px;
}

.count-bar {
  background-color: $sg-primary-light;
  color: $sg-primary-dark;
  border-radius: $sg-radius-sm;
  padding: 18rpx 24rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 24rpx;
  margin-bottom: 20rpx;
}

.clear-link {
  color: $sg-lost-color;
  font-weight: 600;
}

.del-pill {
  padding: 4rpx 16rpx;
  border-radius: $sg-radius-pill;
  border: 1px solid $sg-border;
  font-size: 22rpx;
  color: $sg-text-sub;
}
</style>
