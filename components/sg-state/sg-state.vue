<template>
  <view class="sg-state" v-if="state !== 'success'">
    <!-- 加载中 -->
    <view class="state-box" v-if="state === 'loading'">
      <view class="spinner"></view>
      <text class="state-title">{{ loadingText }}</text>
    </view>

    <!-- 空态 -->
    <view class="state-box" v-else-if="state === 'empty'">
      <image class="state-img" src="/static/empty/state_empty_01.png" mode="aspectFit" />
      <text class="state-title">{{ emptyText }}</text>
      <text class="state-sub" v-if="emptySubText">{{ emptySubText }}</text>
      <button v-if="actionText" class="state-btn primary" @click="$emit('action')">{{ actionText }}</button>
    </view>

    <!-- 加载失败 / 断网 -->
    <view class="state-box" v-else-if="state === 'error'">
      <image
        class="state-img"
        :src="isOffline ? '/static/empty/state_offline_03.png' : '/static/empty/state_error_02.png'"
        mode="aspectFit"
      />
      <text class="state-title">{{ errorText }}</text>
      <text class="state-sub">{{ isOffline ? '请检查网络后重新加载' : '点击下方按钮重试' }}</text>
      <button class="state-btn outline" @click="$emit('retry')">重新加载</button>
    </view>
  </view>
</template>

<script>
/**
 * 全局统一四态视图组件（配合单字段 pageState: loading | success | empty | error）
 */
export default {
  name: 'sg-state',
  props: {
    state: { type: String, default: 'loading' },
    loadingText: { type: String, default: '正在加载云端数据...' },
    emptyText: { type: String, default: '暂无相关数据' },
    emptySubText: { type: String, default: '' },
    actionText: { type: String, default: '' },
    errorText: { type: String, default: '数据加载失败' },
    isOffline: { type: Boolean, default: false }
  }
}
</script>

<style lang="scss" scoped>
.sg-state {
  background-color: $sg-card-bg;
  border-radius: $sg-radius-card;
  padding: 72rpx 36rpx;
  margin-top: 16rpx;
}

.state-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.spinner {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  border: 6rpx solid $sg-primary-light;
  border-top-color: $sg-primary;
  animation: sg-spin 0.8s linear infinite;
  margin-bottom: 24rpx;
}

@keyframes sg-spin {
  to {
    transform: rotate(360deg);
  }
}

.state-img {
  width: 240rpx;
  height: 180rpx;
  margin-bottom: 20rpx;
}

.state-title {
  font-size: 30rpx;
  font-weight: 600;
  color: $sg-text-main;
}

.state-sub {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: $sg-text-muted;
}

.state-btn {
  margin-top: 32rpx;
  height: 72rpx;
  line-height: 72rpx;
  padding: 0 44rpx;
  border-radius: $sg-radius-pill;
  font-size: 26rpx;
  font-weight: 600;
}

.state-btn.primary {
  background-color: $sg-primary;
  color: #FFFFFF;
}

.state-btn.outline {
  background-color: #FFFFFF;
  color: $sg-primary;
  border: 2rpx solid $sg-primary;
}
</style>
