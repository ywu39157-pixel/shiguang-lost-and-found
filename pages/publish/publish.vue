<template>
  <view class="page-wrap">
    <!-- 寻物 / 招领 类型切换（切换时保留公共字段、清空差异字段） -->
    <view class="toggle-card">
      <view
        class="toggle-btn"
        :class="{ 'active-lost': form.type === 'lost' }"
        @click="switchType('lost')"
      >
        我丢了东西（寻物）
      </view>
      <view
        class="toggle-btn"
        :class="{ 'active-found': form.type === 'found' }"
        @click="switchType('found')"
      >
        我捡到东西（招领）
      </view>
    </view>

    <!-- 公共字段卡片 -->
    <view class="form-card">
      <text class="card-heading">公共信息（切换类型自动保留）</text>

      <view class="field">
        <text class="label">物品名称 *</text>
        <input class="input" v-model.trim="form.title" placeholder="请输入 2~30 字物品名称" maxlength="30" />
        <text class="err-msg" v-if="errors.title">{{ errors.title }}</text>
      </view>

      <view class="field">
        <text class="label">物品分类 *</text>
        <picker mode="selector" :range="categoryLabels" :value="categoryIndex" @change="onCategoryChange">
          <view class="picker-box">{{ currentCategoryName }} ▾</view>
        </picker>
        <text class="err-msg" v-if="errors.categoryId">{{ errors.categoryId }}</text>
      </view>

      <view class="field">
        <text class="label">联系方式 *（11 位手机号或微信号）</text>
        <input class="input" v-model.trim="form.contact" placeholder="请输入联系方式" maxlength="25" />
        <text class="err-msg" v-if="errors.contact">{{ errors.contact }}</text>
      </view>

      <view class="switch-row">
        <text class="label-inline">公开展示联系方式</text>
        <switch :checked="form.contactPublic" color="#F59E0B" @change="onPublicChange" />
      </view>

      <view class="field">
        <text class="label">详细描述 *</text>
        <textarea
          class="textarea"
          v-model.trim="form.desc"
          placeholder="请描述外观颜色、贴纸特征等（5~300 字）"
          maxlength="300"
        />
        <text class="err-msg" v-if="errors.desc">{{ errors.desc }}</text>
      </view>

      <!-- 图片上传（带进度条、失败可重试，只保存云存储 fileID） -->
      <view class="field">
        <text class="label">物品照片（最多 6 张，仅保存云存储 fileID）</text>
        <view class="img-grid">
          <view class="img-tile" v-for="(img, idx) in uploadItems" :key="img.key">
            <image class="tile-img" :src="img.previewUrl" mode="aspectFill" />
            <view class="tile-del" @click="removeImage(idx)">×</view>

            <view class="tile-mask" v-if="img.status === 'uploading'">
              <text class="mask-text">上传 {{ img.progress }}%</text>
              <view class="prog-track">
                <view class="prog-bar" :style="{ width: img.progress + '%' }"></view>
              </view>
            </view>

            <view class="tile-mask err-mask" v-if="img.status === 'error'" @click="retryUpload(idx)">
              <text class="mask-text">失败·点重试</text>
            </view>
          </view>

          <view class="add-tile" v-if="uploadItems.length < 6" @click="chooseAndUpload">
            <text class="add-plus">+</text>
            <text class="add-tip">添加照片</text>
          </view>
        </view>
        <text class="err-msg" v-if="errors.images">{{ errors.images }}</text>
      </view>
    </view>

    <!-- 差异字段卡片：使用条件渲染 v-if 清晰隔离两套字段 -->
    <view class="form-card diff-card" :class="form.type === 'found' ? 'diff-found' : 'diff-lost'">
      <text class="card-heading">
        {{ form.type === 'found' ? '招领专属信息（切换寻物时清空）' : '寻物专属信息（切换招领时清空）' }}
      </text>

      <!-- 寻物专属表单 -->
      <view v-if="form.type === 'lost'">
        <view class="field">
          <text class="label">丢失日期与时间 *（不得晚于当前）</text>
          <view class="datetime-row">
            <picker mode="date" :value="form.happenDate" :end="todayDate" @change="onDateChange">
              <view class="picker-box half">{{ form.happenDate || '选择日期' }}</view>
            </picker>
            <picker mode="time" :value="form.happenClock" @change="onTimeChange">
              <view class="picker-box half">{{ form.happenClock || '选择时间' }}</view>
            </picker>
          </view>
          <text class="err-msg" v-if="errors.happenTime">{{ errors.happenTime }}</text>
        </view>

        <view class="field">
          <text class="label">可能丢失地点 *</text>
          <input class="input" v-model.trim="form.place" placeholder="如：图书馆三楼东区 308 桌" maxlength="50" />
          <text class="err-msg" v-if="errors.place">{{ errors.place }}</text>
        </view>

        <view class="field">
          <text class="label">酬谢 / 补充说明（选填）</text>
          <input class="input" v-model.trim="form.reward" placeholder="如：找回请喝一杯奶茶感谢" maxlength="50" />
        </view>
      </view>

      <!-- 招领专属表单 -->
      <view v-else>
        <view class="field">
          <text class="label">拾获日期与时间 *（不得晚于当前）</text>
          <view class="datetime-row">
            <picker mode="date" :value="form.happenDate" :end="todayDate" @change="onDateChange">
              <view class="picker-box half">{{ form.happenDate || '选择日期' }}</view>
            </picker>
            <picker mode="time" :value="form.happenClock" @change="onTimeChange">
              <view class="picker-box half">{{ form.happenClock || '选择时间' }}</view>
            </picker>
          </view>
          <text class="err-msg" v-if="errors.happenTime">{{ errors.happenTime }}</text>
        </view>

        <view class="field">
          <text class="label">拾获地点 *</text>
          <input class="input" v-model.trim="form.place" placeholder="如：第一食堂二楼扶梯口" maxlength="50" />
          <text class="err-msg" v-if="errors.place">{{ errors.place }}</text>
        </view>

        <view class="field">
          <text class="label">当前存放位置 *</text>
          <input class="input" v-model.trim="form.storagePlace" placeholder="如：一食堂一楼失物招领箱 / 本人暂存" maxlength="50" />
          <text class="err-msg" v-if="errors.storagePlace">{{ errors.storagePlace }}</text>
        </view>

        <view class="field">
          <text class="label">认领核验问题（选填）</text>
          <input class="input" v-model.trim="form.verifyTip" placeholder="如：请说明卡套背面贴纸图案" maxlength="80" />
        </view>
      </view>
    </view>

    <button class="submit-btn" :disabled="submitting" @click="handleSubmit">
      {{ submitting ? '正在保存...' : (mode === 'edit' ? '保存修改' : '确认发布') }}
    </button>

    <sg-auth-modal :visible="showAuth" @close="showAuth = false" @success="handleSubmit" />
  </view>
</template>

<script>
import { CLOUD_FUNCTIONS, ERROR_CODE } from '@/common/constants.js'
import { callCloud, uploadImageToCloud } from '@/utils/request.js'
import { getToken } from '@/utils/storage.js'

const DEFAULT_CATEGORIES = [
  { _id: 'cat_card', name: '校园卡/证件' },
  { _id: 'cat_digital', name: '电子数码' },
  { _id: 'cat_key', name: '钥匙/门禁' },
  { _id: 'cat_book', name: '书籍/文具' },
  { _id: 'cat_daily', name: '雨伞/水杯' },
  { _id: 'cat_clothes', name: '衣物/配饰' },
  { _id: 'cat_wallet', name: '钱包/卡包' },
  { _id: 'cat_other', name: '其他物品' }
]

function pad(n) {
  return n < 10 ? '0' + n : '' + n
}

function splitDateTime(ts) {
  const d = new Date(ts || Date.now())
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    clock: `${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
}

export default {
  data() {
    const nowParts = splitDateTime(Date.now())
    return {
      mode: 'create',
      editId: '',
      todayDate: nowParts.date,
      categories: DEFAULT_CATEGORIES,
      form: {
        type: 'lost',
        // 公共字段（切换类型保留）
        title: '',
        categoryId: 'cat_digital',
        contact: '',
        contactPublic: true,
        desc: '',
        // 差异字段（切换类型清空）
        happenDate: nowParts.date,
        happenClock: nowParts.clock,
        place: '',
        reward: '',
        storagePlace: '',
        verifyTip: ''
      },
      // { key, localPath, previewUrl, fileID, progress, status: 'done'|'uploading'|'error' }
      uploadItems: [],
      errors: {},
      submitting: false,
      showAuth: false
    }
  },
  computed: {
    categoryLabels() {
      return this.categories.map((c) => c.name)
    },
    categoryIndex() {
      const idx = this.categories.findIndex((c) => c._id === this.form.categoryId)
      return idx >= 0 ? idx : 0
    },
    currentCategoryName() {
      return (this.categories[this.categoryIndex] && this.categories[this.categoryIndex].name) || '请选择分类'
    }
  },
  onLoad(options) {
    if (options && options.mode === 'edit' && options.id) {
      this.mode = 'edit'
      this.editId = options.id
      uni.setNavigationBarTitle({ title: '编辑信息' })
      this.loadEditData()
    }
  },
  methods: {
    async loadEditData() {
      try {
        const res = await callCloud(
          CLOUD_FUNCTIONS.GET_ITEM_DETAIL,
          { id: this.editId, skipViewInc: true },
          { loading: true, loadingText: '加载原信息...' }
        )
        const it = res.item
        if (!it) return
        const dt = splitDateTime(it.happenTime)
        this.form = {
          type: it.type || 'lost',
          title: it.title || '',
          categoryId: it.categoryId || 'cat_other',
          contact: it.contact || '',
          contactPublic: it.contactPublic !== false,
          desc: it.desc || '',
          happenDate: dt.date,
          happenClock: dt.clock,
          place: it.place || '',
          reward: it.reward || '',
          storagePlace: it.storagePlace || '',
          verifyTip: it.verifyTip || ''
        }
        const ids = Array.isArray(it.images) ? it.images : []
        const urls = Array.isArray(it.imageUrls) ? it.imageUrls : []
        this.uploadItems = ids.map((fid, i) => ({
          key: `exist_${i}_${Date.now()}`,
          localPath: '',
          previewUrl: urls[i] || fid,
          fileID: fid,
          progress: 100,
          status: 'done'
        }))
      } catch (err) {
        uni.showToast({ title: '加载待编辑信息失败', icon: 'none' })
      }
    },
    // 验收要点 #9 & 思考题 3：切换寻物/招领时保留公共字段、清空差异字段与对应报错
    switchType(nextType) {
      if (this.form.type === nextType) return
      this.form.type = nextType
      this.form.happenDate = ''
      this.form.happenClock = ''
      this.form.place = ''
      this.form.reward = ''
      this.form.storagePlace = ''
      this.form.verifyTip = ''
      this.$delete(this.errors, 'happenTime')
      this.$delete(this.errors, 'place')
      this.$delete(this.errors, 'storagePlace')
    },
    onCategoryChange(e) {
      const idx = Number(e.detail.value) || 0
      if (this.categories[idx]) {
        this.form.categoryId = this.categories[idx]._id
      }
    },
    onPublicChange(e) {
      this.form.contactPublic = Boolean(e.detail.value)
    },
    onDateChange(e) {
      this.form.happenDate = e.detail.value
    },
    onTimeChange(e) {
      this.form.happenClock = e.detail.value
    },
    chooseAndUpload() {
      const remain = 6 - this.uploadItems.length
      if (remain <= 0) return
      uni.chooseImage({
        count: remain,
        sizeType: ['compressed'],
        success: (res) => {
          const paths = res.tempFilePaths || []
          paths.forEach((fp) => {
            const entry = {
              key: `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              localPath: fp,
              previewUrl: fp,
              fileID: '',
              progress: 1,
              status: 'uploading'
            }
            this.uploadItems.push(entry)
            this.startUpload(entry)
          })
        }
      })
    },
    async startUpload(entry) {
      entry.status = 'uploading'
      entry.progress = 5
      try {
        const fileID = await uploadImageToCloud(entry.localPath, (pct) => {
          entry.progress = pct
        })
        entry.fileID = fileID
        entry.progress = 100
        entry.status = 'done'
      } catch (err) {
        entry.status = 'error'
        uni.showToast({ title: '有图片上传失败，可点击重试', icon: 'none' })
      }
    },
    retryUpload(idx) {
      const entry = this.uploadItems[idx]
      if (entry && entry.localPath) {
        this.startUpload(entry)
      }
    },
    removeImage(idx) {
      this.uploadItems.splice(idx, 1)
    },
    // 验收要点 #10：全量校验，未通过绝不发起云端请求
    validateForm() {
      const errs = {}
      const f = this.form

      if (!f.title || f.title.length < 2 || f.title.length > 30) {
        errs.title = '请输入 2~30 字的物品名称'
      }
      if (!f.categoryId) {
        errs.categoryId = '请选择物品分类'
      }
      if (!/^1\d{10}$/.test(f.contact) && !/^[A-Za-z0-9_-]{5,25}$/.test(f.contact)) {
        errs.contact = '请填写正确的 11 位手机号或微信号'
      }
      if (!f.desc || f.desc.length < 5 || f.desc.length > 300) {
        errs.desc = '详细描述需在 5~300 字之间'
      }

      if (!f.happenDate || !f.happenClock) {
        errs.happenTime = '请选择完整的日期和时间'
      } else {
        const ts = new Date(`${f.happenDate.replace(/-/g, '/')} ${f.happenClock}:00`).getTime()
        if (Number.isNaN(ts)) {
          errs.happenTime = '时间格式无效'
        } else if (ts > Date.now() + 60 * 1000) {
          errs.happenTime = '时间不得晚于当前时刻'
        }
      }

      if (!f.place || f.place.length < 2 || f.place.length > 50) {
        errs.place = '请输入 2~50 字的地点说明'
      }
      if (f.type === 'found' && (!f.storagePlace || f.storagePlace.length < 2 || f.storagePlace.length > 50)) {
        errs.storagePlace = '招领信息必须填写当前存放位置（2~50 字）'
      }

      if (this.uploadItems.some((it) => it.status === 'uploading')) {
        errs.images = '图片仍在上传中，请稍候'
      } else if (this.uploadItems.some((it) => it.status === 'error')) {
        errs.images = '存在上传失败的图片，请点击重试或删除'
      }

      this.errors = errs
      return Object.keys(errs).length === 0
    },
    async handleSubmit() {
      if (!this.validateForm()) {
        uni.showToast({ title: '请先修正标红字段', icon: 'none' })
        return
      }
      if (!getToken()) {
        this.showAuth = true
        return
      }

      const happenTime = new Date(`${this.form.happenDate.replace(/-/g, '/')} ${this.form.happenClock}:00`).getTime()
      const fileIDs = this.uploadItems.filter((it) => it.status === 'done' && it.fileID).map((it) => it.fileID)

      this.submitting = true
      try {
        await callCloud(
          CLOUD_FUNCTIONS.PUBLISH_ITEM,
          {
            mode: this.mode,
            id: this.editId,
            type: this.form.type,
            title: this.form.title,
            categoryId: this.form.categoryId,
            happenTime,
            place: this.form.place,
            desc: this.form.desc,
            images: fileIDs,
            contact: this.form.contact,
            contactPublic: this.form.contactPublic,
            reward: this.form.reward,
            storagePlace: this.form.storagePlace,
            verifyTip: this.form.verifyTip
          },
          { loading: true, loadingText: '正在提交...' }
        )

        const app = getApp()
        if (app && app.globalData) {
          app.globalData.needRefreshMinePublish = true
        }
        uni.showToast({ title: this.mode === 'edit' ? '修改成功' : '发布成功', icon: 'success' })
        setTimeout(() => {
          uni.switchTab({ url: '/pages/mine-publish/mine-publish' })
        }, 700)
      } catch (err) {
        if (err && err.code === ERROR_CODE.UNAUTHORIZED) {
          this.showAuth = true
        }
      } finally {
        this.submitting = false
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.page-wrap {
  padding: $sg-page-px;
  padding-bottom: 60rpx;
}

.toggle-card {
  background-color: #FFFFFF;
  border-radius: $sg-radius-card;
  padding: 8rpx;
  display: flex;
  margin-bottom: 20rpx;
}

.toggle-btn {
  flex: 1;
  height: 74rpx;
  line-height: 74rpx;
  text-align: center;
  border-radius: $sg-radius-sm;
  font-size: 28rpx;
  color: $sg-text-sub;
}

.active-lost {
  background-color: $sg-lost-color;
  color: #FFFFFF;
  font-weight: 700;
}

.active-found {
  background-color: $sg-found-color;
  color: #FFFFFF;
  font-weight: 700;
}

.form-card {
  background-color: #FFFFFF;
  border-radius: $sg-radius-card;
  padding: 26rpx;
  margin-bottom: 20rpx;
}

.diff-lost {
  border-left: 6rpx solid $sg-lost-color;
}

.diff-found {
  border-left: 6rpx solid $sg-found-color;
}

.card-heading {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: $sg-text-main;
  margin-bottom: 20rpx;
}

.field {
  margin-bottom: 22rpx;
}

.label {
  display: block;
  font-size: 24rpx;
  color: $sg-text-sub;
  margin-bottom: 8rpx;
}

.input,
.picker-box {
  height: 76rpx;
  line-height: 76rpx;
  background-color: $sg-bg;
  border: 1px solid $sg-border;
  border-radius: $sg-radius-sm;
  padding: 0 20rpx;
  font-size: 26rpx;
}

.textarea {
  width: 100%;
  height: 150rpx;
  background-color: $sg-bg;
  border: 1px solid $sg-border;
  border-radius: $sg-radius-sm;
  padding: 16rpx 20rpx;
  font-size: 26rpx;
}

.switch-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 22rpx;
}

.label-inline {
  font-size: 26rpx;
  color: $sg-text-main;
}

.datetime-row {
  display: flex;
  justify-content: space-between;
}

.picker-box.half {
  width: 300rpx;
}

.err-msg {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: $sg-lost-color;
}

.img-grid {
  display: flex;
  flex-wrap: wrap;
}

.img-tile,
.add-tile {
  width: 148rpx;
  height: 148rpx;
  border-radius: $sg-radius-sm;
  margin-right: 16rpx;
  margin-bottom: 16rpx;
  position: relative;
  overflow: hidden;
}

.tile-img {
  width: 100%;
  height: 100%;
}

.tile-del {
  position: absolute;
  right: 4rpx;
  top: 4rpx;
  width: 36rpx;
  height: 36rpx;
  line-height: 34rpx;
  text-align: center;
  border-radius: 50%;
  background-color: rgba(0, 0, 0, 0.6);
  color: #FFFFFF;
  font-size: 24rpx;
  z-index: 5;
}

.tile-mask {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background-color: rgba(15, 23, 42, 0.65);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 10rpx;
}

.err-mask {
  background-color: rgba(220, 38, 38, 0.78);
}

.mask-text {
  color: #FFFFFF;
  font-size: 20rpx;
}

.prog-track {
  width: 100rpx;
  height: 8rpx;
  border-radius: 4rpx;
  background-color: rgba(255, 255, 255, 0.3);
  margin-top: 10rpx;
  overflow: hidden;
}

.prog-bar {
  height: 100%;
  background-color: $sg-primary;
}

.add-tile {
  border: 2rpx dashed #D1D5DB;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: $sg-text-muted;
}

.add-plus {
  font-size: 44rpx;
  line-height: 1;
}

.add-tip {
  font-size: 20rpx;
  margin-top: 6rpx;
}

.submit-btn {
  margin-top: 16rpx;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: $sg-radius-pill;
  background-color: $sg-primary;
  color: #FFFFFF;
  font-size: 30rpx;
  font-weight: 700;
}
</style>
