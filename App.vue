<script>
export default {
  // 全局共享数据：用于跨 TabBar 传参（解决 switchTab 不能带 URL 参数的问题）及网络状态同步
  globalData: {
    pendingListFilter: null, // 例如 { categoryId: 'cat_digital', type: 'lost' }
    needRefreshMinePublish: false,
    isOffline: false,
    networkType: 'unknown'
  },
  onLaunch() {
    // 启动时获取一次初始网络状态
    uni.getNetworkType({
      success: (res) => {
        this.globalData.networkType = res.networkType || 'unknown'
        this.globalData.isOffline = res.networkType === 'none'
      }
    })
  },
  onShow() {},
  onHide() {}
}
</script>

<style lang="scss">
page {
  background-color: $sg-bg;
  color: $sg-text-main;
  font-size: 28rpx;
  line-height: 1.5;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', 'Microsoft YaHei', sans-serif;
  box-sizing: border-box;
}

view,
text,
scroll-view,
input,
textarea,
button {
  box-sizing: border-box;
}

button::after {
  border: none;
}
</style>
