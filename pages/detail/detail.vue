<template>
  <view class="page-wrap">
    <sg-state
      v-if="pageState !== 'success'"
      :state="pageState"
      emptyText="该物品信息不存在"
      :errorText="errorMsg"
      :isOffline="isOffline"
      @retry="fetchDetail"
    />

    <view v-else class="detail-body">
      <!-- 1. 顶部动态状态横幅 -->
      <view class="status-banner" :style="{ backgroundColor: statusMeta.bg, color: statusMeta.color }">
        <text>{{ statusMeta.bannerText }}</text>
      </view>

      <!-- 2. 图片轮播（支持点击大图预览） -->
      <view class="swiper-card">
        <swiper
          v-if="item.imageUrls && item.imageUrls.length > 0"
          class="img-swiper"
          indicator-dots
          circular
          indicator-active-color="#F59E0B"
        >
          <swiper-item v-for="(url, idx) in item.imageUrls" :key="idx" @click="previewImage(idx)">
            <image class="swiper-img" :src="url" mode="aspectFill" />
          </swiper-item>
        </swiper>
        <view v-else class="no-img-box">
          <image class="no-img-icon" src="/static/empty/state_empty_01.png" mode="aspectFit" />
          <text class="no-img-tip">发布者未上传物品照片</text>
        </view>
      </view>

      <!-- 3. 物品详情字段卡 -->
      <view class="info-card">
        <view class="info-top">
          <view class="tags">
            <text class="pill" :class="item.type === 'found' ? 'pill-found' : 'pill-lost'">
              {{ item.type === 'found' ? '招领' : '寻物' }}
            </text>
            <text class="pill pill-cat">{{ item.categoryName }}</text>
            <text class="pill" :style="{ color: statusMeta.color, backgroundColor: statusMeta.bg }">
              {{ statusMeta.label }}
            </text>
          </view>
          <text class="views">浏览 {{ item.views || 0 }}</text>
        </view>

        <text class="item-title">{{ item.title }}</text>

        <view class="field-box">
          <view class="field-row">
            <text class="field-k">{{ item.type === 'found' ? '拾获时间：' : '丢失时间：' }}</text>
            <text class="field-v">{{ happenTimeText }}</text>
          </view>
          <view class="field-row">
            <text class="field-k">{{ item.type === 'found' ? '拾获地点：' : '丢失地点：' }}</text>
            <text class="field-v">{{ item.place }}</text>
          </view>
          <view class="field-row" v-if="item.type === 'found' && item.storagePlace">
            <text class="field-k">当前存放：</text>
            <text class="field-v">{{ item.storagePlace }}</text>
          </view>
          <view class="field-row" v-if="item.type === 'found' && item.verifyTip">
            <text class="field-k">核验问题：</text>
            <text class="field-v">{{ item.verifyTip }}</text>
          </view>
          <view class="field-row" v-if="item.type === 'lost' && item.reward">
            <text class="field-k">酬谢说明：</text>
            <text class="field-v">{{ item.reward }}</text>
          </view>
          <view class="field-row">
            <text class="field-k">联系方式：</text>
            <text class="field-v">{{ item.contact }}</text>
          </view>
          <view class="field-row">
            <text class="field-k">发布同学：</text>
            <text class="field-v">{{ item.ownerName || '校园同学' }}</text>
          </view>
        </view>

        <view class="desc-section">
          <text class="desc-label">详细描述</text>
          <text class="desc-content">{{ item.desc }}</text>
        </view>
      </view>

      <!-- 4. 线索与认领记录（手机号云端已脱敏） -->
      <view class="clues-card">
        <view class="clues-head">
          <text class="clues-title">线索与认领记录 ({{ claims.length }})</text>
          <text class="mask-badge">手机号云端已脱敏</text>
        </view>

        <view v-if="claims.length === 0" class="clues-empty">
          <text>暂无线索记录，欢迎知情同学提供线索</text>
        </view>

        <view v-else class="clue-item" v-for="c in claims" :key="c._id">
          <view class="clue-top">
            <text class="clue-user">{{ c.name }} · {{ c.phone }}</text>
            <text class="clue-tag" :class="c.claimType === 'claim' ? 'is-claim' : 'is-clue'">
              {{ c.claimType === 'claim' ? '抢占认领' : '补充线索' }}
            </text>
          </view>
          <text class="clue-text">{{ c.clue }}</text>
          <text class="clue-time">{{ formatClueTime(c.createdAt) }}</text>
        </view>
      </view>

      <!-- 5. 底部固定操作栏 -->
      <view class="bottom-bar">
        <view class="fav-btn" @click="handleToggleFav">
          <text class="fav-star" :class="{ active: favorited }">{{ favorited ? '★' : '☆' }}</text>
          <text class="fav-text" :class="{ active: favorited }">{{ favorited ? '已收藏' : '收藏' }}</text>
        </view>

        <button
          class="main-btn"
          :class="mainBtnClass"
          :disabled="item.status === 'closed' && !item.isOwner"
          @click="handleMainAction"
        >
          {{ mainBtnText }}
        </button>
      </view>
    </view>

    <!-- 底部抽屉：提交认领 / 补充线索弹窗 -->
    <view class="sheet-mask" v-if="showClaimSheet" @click="showClaimSheet = false">
      <view class="sheet-box" @click.stop>
        <view class="sheet-head">
          <text class="sheet-title">{{ claimAction === 'claim' ? '我要认领 / 提交线索' : '补充线索' }}</text>
          <text class="sheet-close" @click="showClaimSheet = false">×</text>
        </view>

        <view class="form-row">
          <text class="form-label">联系人称呼 *</text>
          <input class="form-input" v-model.trim="claimForm.name" placeholder="请输入 2~20 字称呼" maxlength="20" />
        </view>
        <view class="form-row">
          <text class="form-label">手机号 *（公开展示时云端自动脱敏）</text>
          <input class="form-input" v-model.trim="claimForm.phone" type="number" placeholder="请输入 11 位手机号" maxlength="11" />
        </view>
        <view class="form-row">
          <text class="form-label">特征核验 / 线索说明 *</text>
          <textarea
            class="form-textarea"
            v-model.trim="claimForm.clue"
            placeholder="请描述物品独有特征或交接时间地点（5~200字）"
            maxlength="200"
          />
        </view>

        <text class="form-err" v-if="claimErr">{{ claimErr }}</text>

        <button class="sheet-submit" :disabled="submittingClaim" @click="submitClaimForm">
          {{ submittingClaim ? '提交中...' : (claimAction === 'claim' ? '确认提交并抢占认领' : '提交补充线索') }}
        </button>
      </view>
    </view>

    <sg-auth-modal :visible="showAuth" @close="showAuth = false" @success="onLoginSuccess" />
  </view>
</template>

<script>
import { CLOUD_FUNCTIONS, ITEM_STATUS_META, PAGE_STATE, ERROR_CODE } from '@/common/constants.js'
import { callCloud, formatTime } from '@/utils/request.js'
import { getToken, getUserInfo, isFavorited, toggleFavorite, addHistory } from '@/utils/storage.js'

export default {
  data() {
    return {
      itemId: '',
      pageState: PAGE_STATE.LOADING,
      errorMsg: '加载失败，请重试',
      isOffline: false,
      item: {},
      claims: [],
      favorited: false,
      showAuth: false,
      showClaimSheet: false,
      claimAction: 'claim', // 'claim' 抢占认领 | 'clue' 补充线索
      claimForm: { name: '', phone: '', clue: '' },
      claimErr: '',
      submittingClaim: false
    }
  },
  computed: {
    statusMeta() {
      return ITEM_STATUS_META[this.item.status] || ITEM_STATUS_META.open
    },
    happenTimeText() {
      return formatTime(this.item.happenTime)
    },
    mainBtnText() {
      if (this.item.isOwner) return '管理 / 编辑此信息'
      if (this.item.status === 'open') return '我要认领 / 提供线索'
      if (this.item.status === 'claimed') return '补充线索（已被他人认领）'
      return '信息已关闭（已归还）'
    },
    mainBtnClass() {
      if (this.item.isOwner) return 'btn-primary'
      if (this.item.status === 'open') return 'btn-primary'
      if (this.item.status === 'claimed') return 'btn-blue'
      return 'btn-disabled'
    }
  },
  onLoad(options) {
    this.itemId = (options && options.id) || ''
    if (!this.itemId) {
      this.errorMsg = '缺少物品 ID'
      this.pageState = PAGE_STATE.ERROR
      return
    }
    this.fetchDetail()
  },
  methods: {
    formatClueTime(ts) {
      return formatTime(ts)
    },
    async fetchDetail(skipViewInc = false) {
      this.pageState = PAGE_STATE.LOADING
      try {
        const res = await callCloud(
          CLOUD_FUNCTIONS.GET_ITEM_DETAIL,
          { id: this.itemId, skipViewInc },
          { silentError: true }
        )
        this.item = res.item || {}
        this.claims = res.claims || []
        this.favorited = isFavorited(this.item._id)
        // 记录本地浏览足迹
        addHistory(this.item)
        this.pageState = PAGE_STATE.SUCCESS
      } catch (err) {
        const app = getApp()
        this.isOffline = Boolean(app && app.globalData && app.globalData.isOffline)
        this.errorMsg = (err && err.message) || '加载详情失败'
        this.pageState = err && err.code === ERROR_CODE.NOT_FOUND ? PAGE_STATE.EMPTY : PAGE_STATE.ERROR
      }
    },
    previewImage(idx) {
      if (!this.item.imageUrls || this.item.imageUrls.length === 0) return
      uni.previewImage({
        current: idx,
        urls: this.item.imageUrls
      })
    },
    handleToggleFav() {
      const res = toggleFavorite(this.item)
      this.favorited = res.favorited
      uni.showToast({ title: res.favorited ? '已加入收藏' : '已取消收藏', icon: 'none' })
    },
    handleMainAction() {
      if (this.item.isOwner) {
        uni.showActionSheet({
          itemList: ['编辑此信息', '前往我的发布管理'],
          success: (res) => {
            if (res.tapIndex === 0) {
              uni.navigateTo({ url: `/pages/publish/publish?mode=edit&id=${this.item._id}` })
            } else {
              uni.switchTab({ url: '/pages/mine-publish/mine-publish' })
            }
          }
        })
        return
      }
      if (this.item.status === 'closed') return

      if (!getToken()) {
        this.showAuth = true
        return
      }
      const user = getUserInfo()
      this.claimAction = this.item.status === 'open' ? 'claim' : 'clue'
      this.claimForm = {
        name: (user && user.nickname) || '',
        phone: '',
        clue: ''
      }
      this.claimErr = ''
      this.showClaimSheet = true
    },
    onLoginSuccess() {
      // 登录后刷新详情以识别 isOwner，再打开线索抽屉
      this.fetchDetail(true)
    },
    async submitClaimForm() {
      this.claimErr = ''
      const { name, phone, clue } = this.claimForm
      if (name.length < 2 || name.length > 20) {
        this.claimErr = '请填写 2~20 字联系人称呼'
        return
      }
      if (!/^1\d{10}$/.test(phone)) {
        this.claimErr = '请输入正确的 11 位手机号'
        return
      }
      if (clue.length < 5 || clue.length > 200) {
        this.claimErr = '线索说明需在 5~200 字之间'
        return
      }

      this.submittingClaim = true
      try {
        await callCloud(
          CLOUD_FUNCTIONS.SUBMIT_CLAIM,
          {
            itemId: this.item._id,
            action: this.claimAction,
            name,
            phone,
            clue
          },
          { loading: true, loadingText: '正在提交...', silentError: true }
        )
        this.showClaimSheet = false
        uni.showToast({
          title: this.claimAction === 'claim' ? '抢占认领成功！' : '补充线索已提交',
          icon: 'success'
        })
        this.fetchDetail(true)
      } catch (err) {
        // 验收要点 #12：409 并发冲突时，明确提示并允许失败方继续以普通线索提交
        if (err && err.code === ERROR_CODE.CONFLICT) {
          uni.showModal({
            title: '物品已被他人抢先认领',
            content: '手慢一步，该物品刚刚已被其他同学认领。是否改以“补充线索”继续提交给发布者备用？',
            confirmText: '改交线索',
            success: (mRes) => {
              if (mRes.confirm) {
                this.claimAction = 'clue'
                this.submitClaimForm()
              } else {
                this.showClaimSheet = false
                this.fetchDetail(true)
              }
            }
          })
          return
        }
        if (err && err.code === ERROR_CODE.UNAUTHORIZED) {
          this.showClaimSheet = false
          this.showAuth = true
          return
        }
        this.claimErr = (err && err.message) || '提交失败，请重试'
      } finally {
        this.submittingClaim = false
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.page-wrap {
  padding-bottom: 160rpx;
}

.status-banner {
  padding: 20rpx 28rpx;
  font-size: 24rpx;
  font-weight: 600;
}

.swiper-card {
  margin: 20rpx 24rpx;
  border-radius: $sg-radius-card;
  overflow: hidden;
  background-color: #FFFFFF;
}

.img-swiper {
  width: 100%;
  height: 420rpx;
}

.swiper-img {
  width: 100%;
  height: 100%;
}

.no-img-box {
  height: 280rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.no-img-icon {
  width: 140rpx;
  height: 105rpx;
}

.no-img-tip {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: $sg-text-muted;
}

.info-card,
.clues-card {
  margin: 0 24rpx 20rpx;
  background-color: #FFFFFF;
  border-radius: $sg-radius-card;
  padding: 26rpx;
}

.info-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tags {
  display: flex;
  flex-wrap: wrap;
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

.pill-cat {
  color: $sg-text-sub;
  background-color: $sg-divider;
}

.views {
  font-size: 22rpx;
  color: $sg-text-muted;
}

.item-title {
  display: block;
  margin-top: 18rpx;
  font-size: 34rpx;
  font-weight: 700;
  color: $sg-text-main;
}

.field-box {
  margin-top: 20rpx;
  background-color: $sg-bg;
  border-radius: $sg-radius-sm;
  padding: 18rpx 20rpx;
}

.field-row {
  display: flex;
  font-size: 26rpx;
  margin-bottom: 10rpx;
}

.field-row:last-child {
  margin-bottom: 0;
}

.field-k {
  color: $sg-text-sub;
  width: 150rpx;
  flex-shrink: 0;
}

.field-v {
  color: $sg-text-main;
  flex: 1;
}

.desc-section {
  margin-top: 20rpx;
}

.desc-label {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  margin-bottom: 8rpx;
}

.desc-content {
  font-size: 26rpx;
  color: $sg-text-sub;
  line-height: 1.6;
}

.clues-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18rpx;
}

.clues-title {
  font-size: 30rpx;
  font-weight: 700;
}

.mask-badge {
  font-size: 22rpx;
  color: $sg-found-color;
}

.clues-empty {
  text-align: center;
  padding: 36rpx 0;
  font-size: 24rpx;
  color: $sg-text-muted;
}

.clue-item {
  background-color: $sg-bg;
  border-radius: $sg-radius-sm;
  padding: 20rpx;
  margin-bottom: 16rpx;
}

.clue-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.clue-user {
  font-size: 26rpx;
  font-weight: 600;
}

.clue-tag {
  padding: 2rpx 12rpx;
  border-radius: 8rpx;
  font-size: 20rpx;
}

.clue-tag.is-claim {
  color: $sg-claimed-color;
  background-color: $sg-claimed-bg;
}

.clue-tag.is-clue {
  color: $sg-text-sub;
  background-color: $sg-divider;
}

.clue-text {
  display: block;
  margin-top: 10rpx;
  font-size: 26rpx;
  color: $sg-text-sub;
}

.clue-time {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: $sg-text-muted;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #FFFFFF;
  border-top: 1px solid $sg-border;
  padding: 16rpx 24rpx;
  display: flex;
  align-items: center;
  z-index: 60;
}

.fav-btn {
  width: 120rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-right: 20rpx;
}

.fav-star {
  font-size: 40rpx;
  color: $sg-text-muted;
  line-height: 1;
}

.fav-text {
  font-size: 22rpx;
  color: $sg-text-muted;
  margin-top: 4rpx;
}

.fav-star.active,
.fav-text.active {
  color: $sg-primary;
}

.main-btn {
  flex: 1;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: $sg-radius-pill;
  font-size: 30rpx;
  font-weight: 600;
  color: #FFFFFF;
}

.btn-primary {
  background-color: $sg-primary;
}

.btn-blue {
  background-color: $sg-claimed-color;
}

.btn-disabled {
  background-color: #D1D5DB;
  color: #FFFFFF;
}

/* 底部弹出抽屉 */
.sheet-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background-color: rgba(15, 23, 42, 0.48);
  z-index: 900;
  display: flex;
  align-items: flex-end;
}

.sheet-box {
  width: 100%;
  background-color: #FFFFFF;
  border-radius: 36rpx 36rpx 0 0;
  padding: 32rpx 28rpx 44rpx;
}

.sheet-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}

.sheet-title {
  font-size: 32rpx;
  font-weight: 700;
}

.sheet-close {
  font-size: 44rpx;
  color: $sg-text-muted;
  padding: 0 10rpx;
}

.form-row {
  margin-bottom: 18rpx;
}

.form-label {
  display: block;
  font-size: 24rpx;
  color: $sg-text-sub;
  margin-bottom: 8rpx;
}

.form-input {
  height: 76rpx;
  background-color: $sg-bg;
  border: 1px solid $sg-border;
  border-radius: $sg-radius-sm;
  padding: 0 20rpx;
  font-size: 26rpx;
}

.form-textarea {
  width: 100%;
  height: 150rpx;
  background-color: $sg-bg;
  border: 1px solid $sg-border;
  border-radius: $sg-radius-sm;
  padding: 16rpx 20rpx;
  font-size: 26rpx;
}

.form-err {
  display: block;
  color: $sg-lost-color;
  font-size: 24rpx;
  margin-bottom: 14rpx;
}

.sheet-submit {
  height: 84rpx;
  line-height: 84rpx;
  border-radius: $sg-radius-pill;
  background-color: $sg-primary;
  color: #FFFFFF;
  font-size: 30rpx;
  font-weight: 600;
}
</style>
