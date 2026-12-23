<template>
  <view class="item-card" @click="$emit('click', item)">
    <view class="card-main">
      <view class="thumb-wrap">
        <image
          v-if="item.coverUrl"
          class="thumb-img"
          :src="item.coverUrl"
          mode="aspectFill"
        />
        <view v-else class="thumb-fallback">
          <image class="fallback-icon" :src="categoryIcon" mode="aspectFit" />
        </view>
      </view>

      <view class="card-body">
        <view class="tag-row">
          <view class="tags-left">
            <text class="pill" :class="item.type === 'found' ? 'pill-found' : 'pill-lost'">
              {{ item.type === 'found' ? '招领' : '寻物' }}
            </text>
            <text class="pill" :style="{ color: statusMeta.color, backgroundColor: statusMeta.bg }">
              {{ statusMeta.label }}
            </text>
          </view>
          <slot name="topRight"></slot>
        </view>

        <text class="card-title">{{ item.title }}</text>
        <text class="card-sub">{{ item.place }} · {{ timeText }}</text>

        <view class="card-meta">
          <text>{{ categoryLabel }}</text>
          <text>浏览 {{ item.views || 0 }} · 线索 {{ item.claimCount || 0 }}</text>
        </view>
      </view>
    </view>

    <!-- 底部操作插槽（我的发布页放编辑/关闭/导出按钮） -->
    <view class="card-footer" v-if="$slots.footer" @click.stop>
      <slot name="footer"></slot>
    </view>
  </view>
</template>

<script>
import { ITEM_STATUS_META } from '@/common/constants.js'
import { formatTime } from '@/utils/request.js'

const CAT_MAP = {
  cat_card: { name: '校园卡/证件', icon: '/static/category/cat_01_card.png' },
  cat_digital: { name: '电子数码', icon: '/static/category/cat_02_digital.png' },
  cat_key: { name: '钥匙/门禁', icon: '/static/category/cat_03_key.png' },
  cat_book: { name: '书籍/文具', icon: '/static/category/cat_04_book.png' },
  cat_daily: { name: '雨伞/水杯', icon: '/static/category/cat_05_daily.png' },
  cat_clothes: { name: '衣物/配饰', icon: '/static/category/cat_06_clothes.png' },
  cat_wallet: { name: '钱包/卡包', icon: '/static/category/cat_07_wallet.png' },
  cat_other: { name: '其他物品', icon: '/static/category/cat_08_other.png' }
}

export default {
  name: 'sg-item-card',
  props: {
    item: { type: Object, required: true }
  },
  computed: {
    statusMeta() {
      return ITEM_STATUS_META[this.item.status] || ITEM_STATUS_META.open
    },
    categoryLabel() {
      return (CAT_MAP[this.item.categoryId] && CAT_MAP[this.item.categoryId].name) || '其他物品'
    },
    categoryIcon() {
      return (CAT_MAP[this.item.categoryId] && CAT_MAP[this.item.categoryId].icon) || '/static/category/cat_08_other.png'
    },
    timeText() {
      return formatTime(this.item.happenTime || this.item.createdAt).slice(5, 16)
    }
  }
}
</script>

<style lang="scss" scoped>
.item-card {
  background-color: $sg-card-bg;
  border-radius: $sg-radius-card;
  padding: 24rpx;
  margin-bottom: 20rpx;
}

.card-main {
  display: flex;
  align-items: center;
}

.thumb-wrap {
  width: 184rpx;
  height: 184rpx;
  border-radius: $sg-radius-sm;
  overflow: hidden;
  background-color: $sg-bg;
  flex-shrink: 0;
  margin-right: 22rpx;
}

.thumb-img {
  width: 100%;
  height: 100%;
}

.thumb-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #FFFBEB;
}

.fallback-icon {
  width: 96rpx;
  height: 96rpx;
}

.card-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 184rpx;
}

.tag-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tags-left {
  display: flex;
  align-items: center;
}

.pill {
  padding: 4rpx 16rpx;
  border-radius: $sg-radius-pill;
  font-size: 22rpx;
  font-weight: 600;
  margin-right: 12rpx;
}

.pill-lost {
  color: $sg-lost-color;
  background-color: $sg-lost-bg;
}

.pill-found {
  color: $sg-found-color;
  background-color: $sg-found-bg;
}

.card-title {
  font-size: 28rpx;
  font-weight: 700;
  color: $sg-text-main;
  margin-top: 10rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-sub {
  font-size: 24rpx;
  color: $sg-text-sub;
  margin-top: 8rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-meta {
  display: flex;
  justify-content: space-between;
  font-size: 22rpx;
  color: $sg-text-muted;
  margin-top: 12rpx;
}

.card-footer {
  margin-top: 20rpx;
  padding-top: 18rpx;
  border-top: 1px solid $sg-divider;
  display: flex;
  justify-content: flex-end;
  align-items: center;
}
</style>
