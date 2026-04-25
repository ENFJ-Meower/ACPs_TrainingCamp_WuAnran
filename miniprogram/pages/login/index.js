// pages/login/index.js
const cloud = require('../../utils/cloud')

Page({
  data: { ready: false, logging: false, showPrivacyModal: false, agreed: false },

  onLoad() {
    // 扉页每次冷启动都展示，不因本地缓存跳过
    setTimeout(() => this.setData({ ready: true }), 80)
  },

  // 主 CTA：直接进首页体验，不登录
  onStartExplore() {
    wx.switchTab({ url: '/pages/index/index' })
  },

  // 次 CTA：登录账号
  onLoginBtnTap() {
    if (this.data.logging) return
    if (!this.data.agreed) {
      this.setData({ showPrivacyModal: true })
      return
    }
    this._doLogin()
  },

  onShowPrivacy() {
    this.setData({ showPrivacyModal: true })
  },

  onToggleAgree() {
    this.setData({ agreed: !this.data.agreed })
  },

  onPrivacyCancel() {
    this.setData({ showPrivacyModal: false, agreed: false })
  },

  onPrivacyConfirm() {
    if (!this.data.agreed) return
    this.setData({ showPrivacyModal: false })
    this._doLogin()
  },

  async _doLogin() {
    this.setData({ logging: true })
    try {
      const { code } = await new Promise((resolve, reject) =>
        wx.login({ success: resolve, fail: reject })
      )
      const data = await cloud.call('login', { code },
        { showLoading: true, loadingText: '登录中' })

      getApp().setAuth(data.token, data.user)
      // 从扉页登录 → 进首页；从功能页跳来 → 返回
      const pages = getCurrentPages()
      if (pages.length > 1) {
        wx.navigateBack({ delta: 1 })
      } else {
        wx.switchTab({ url: '/pages/index/index' })
      }
    } catch (e) {
      console.warn('登录失败', e)
      wx.showToast({ title: '登录失败，请重试', icon: 'none' })
    } finally {
      this.setData({ logging: false })
    }
  },
})

