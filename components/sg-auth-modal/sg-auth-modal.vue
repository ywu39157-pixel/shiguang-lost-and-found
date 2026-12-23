<template>
  <view class="modal-mask" v-if="visible" @click="close">
    <view class="modal-box" @click.stop>
      <view class="modal-header">
        <text class="modal-title">{{ mode === 'login' ? '校园账号登录' : '新同学注册' }}</text>
        <text class="close-btn" @click="close">×</text>
      </view>

      <view class="tab-bar">
        <text class="tab-item" :class="{ active: mode === 'login' }" @click="switchMode('login')">密码登录</text>
        <text class="tab-item" :class="{ active: mode === 'register' }" @click="switchMode('register')">注册账号</text>
      </view>

      <view class="form-item">
        <text class="label">学号</text>
        <input class="input" v-model.trim="studentNo" placeholder="请输入 4~20 位学号（如 20240001）" maxlength="20" />
      </view>

      <view class="form-item" v-if="mode === 'register'">
        <text class="label">昵称</text>
        <input class="input" v-model.trim="nickname" placeholder="请输入 2~16 字校园昵称" maxlength="16" />
      </view>

      <view class="form-item">
        <text class="label">密码</text>
        <input class="input" v-model="password" password placeholder="请输入 6~32 位密码" maxlength="32" />
      </view>

      <text class="err-tip" v-if="errMsg">{{ errMsg }}</text>

      <button class="submit-btn" :disabled="submitting" @click="handleSubmit">
        {{ submitting ? '提交中...' : (mode === 'login' ? '立即登录' : '注册并登录') }}
      </button>

      <!-- 课堂演示快捷填入（测试林同学 / 陈同学双账号并发认领与 403 越权） -->
      <view class="demo-bar" v-if="mode === 'login'">
        <text class="demo-label">测试账号一键填：</text>
        <text class="demo-link" @click="fillDemo('20240001')">林同学(20240001)</text>
        <text class="demo-link" @click="fillDemo('20240002')">陈同学(20240002)</text>
      </view>
    </view>
  </view>
</template>

<script>
import { CLOUD_FUNCTIONS } from '@/common/constants.js'
import { callCloud } from '@/utils/request.js'
import { setAuth } from '@/utils/storage.js'

export default {
  name: 'sg-auth-modal',
  props: {
    visible: { type: Boolean, default: false }
  },
  data() {
    return {
      mode: 'login',
      studentNo: '',
      nickname: '',
      password: '',
      errMsg: '',
      submitting: false
    }
  },
  methods: {
    switchMode(m) {
      this.mode = m
      this.errMsg = ''
    },
    fillDemo(no) {
      this.studentNo = no
      this.password = '123456'
      this.errMsg = ''
    },
    close() {
      this.errMsg = ''
      this.$emit('close')
    },
    async handleSubmit() {
      this.errMsg = ''
      if (!/^[A-Za-z0-9_-]{4,20}$/.test(this.studentNo)) {
        this.errMsg = '学号需为 4~20 位字母或数字'
        return
      }
      if (this.mode === 'register' && (this.nickname.length < 2 || this.nickname.length > 16)) {
        this.errMsg = '昵称长度需在 2~16 字之间'
        return
      }
      if (this.password.length < 6) {
        this.errMsg = '密码至少 6 位'
        return
      }

      this.submitting = true
      try {
        const res = await callCloud(
          CLOUD_FUNCTIONS.USER_AUTH,
          {
            action: this.mode,
            studentNo: this.studentNo,
            nickname: this.nickname,
            password: this.password
          },
          { loading: true, loadingText: this.mode === 'login' ? '登录中...' : '注册中...', silentError: true }
        )
        setAuth(res.token, res.user)
        uni.showToast({ title: this.mode === 'login' ? '登录成功' : '注册并登录成功', icon: 'success' })
        this.$emit('success', res.user)
        this.close()
      } catch (err) {
        this.errMsg = (err && err.message) || '操作失败，请重试'
      } finally {
        this.submitting = false
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.modal-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background-color: rgba(15, 23, 42, 0.5);
  z-index: 999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
}

.modal-box {
  width: 100%;
  max-width: 640rpx;
  background-color: #FFFFFF;
  border-radius: 32rpx;
  padding: 36rpx 32rpx;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.modal-title {
  font-size: 34rpx;
  font-weight: 700;
  color: $sg-text-main;
}

.close-btn {
  font-size: 44rpx;
  color: $sg-text-muted;
  padding: 0 12rpx;
  line-height: 1;
}

.tab-bar {
  display: flex;
  margin-top: 24rpx;
  border-bottom: 1px solid $sg-divider;
  padding-bottom: 14rpx;
}

.tab-item {
  font-size: 28rpx;
  color: $sg-text-muted;
  margin-right: 36rpx;
}

.tab-item.active {
  color: $sg-primary;
  font-weight: 700;
}

.form-item {
  margin-top: 22rpx;
}

.label {
  display: block;
  font-size: 24rpx;
  color: $sg-text-sub;
  margin-bottom: 8rpx;
}

.input {
  height: 78rpx;
  background-color: $sg-bg;
  border: 1px solid $sg-border;
  border-radius: $sg-radius-sm;
  padding: 0 22rpx;
  font-size: 28rpx;
}

.err-tip {
  display: block;
  margin-top: 14rpx;
  font-size: 24rpx;
  color: $sg-lost-color;
}

.submit-btn {
  margin-top: 28rpx;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: $sg-radius-pill;
  background-color: $sg-primary;
  color: #FFFFFF;
  font-size: 30rpx;
  font-weight: 600;
}

.demo-bar {
  margin-top: 22rpx;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  font-size: 22rpx;
  color: $sg-text-muted;
}

.demo-label {
  margin-right: 10rpx;
}

.demo-link {
  color: $sg-primary-dark;
  margin-right: 18rpx;
  text-decoration: underline;
}
</style>
