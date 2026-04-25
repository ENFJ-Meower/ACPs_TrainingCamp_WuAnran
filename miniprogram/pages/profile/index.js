// pages/profile/index.js
const app = getApp()
const cloud = require('../../utils/cloud')

Page({
  data: {
    isLoggedIn: false,
    userInfo: null,
    stats: { caseCount: 0, diagnosisCount: 0, totalAmount: '0' },
    ready: false,
    showEdit: false,
    editForm: { nickname: '', companyName: '' },
    saving: false,
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 })
    }
    const isLoggedIn = !!app.globalData.token
    this.setData({ isLoggedIn })
    if (isLoggedIn) this._loadProfile()
    else this.setData({ ready: true })
  },

  async _loadProfile() {
    const userInfo = app.globalData.userInfo || {
      nickname: '企业用户', companyName: '未设置企业名称', avatarUrl: '',
    }
    this.setData({ userInfo, ready: true })
    try {
      const data = await cloud.call('user', { action: 'stats' })
      this.setData({
        stats: {
          caseCount:      data.caseCount      || 0,
          diagnosisCount: data.diagnosisCount  || 0,
          totalAmount:    data.totalAmount     || '¥0',
        }
      })
    } catch (e) { /* 保留默认值 */ }
  },

  onTapLogin() {
    wx.navigateTo({ url: '/pages/login/index' })
  },

  onTapEdit() {
    const { userInfo } = this.data
    this.setData({
      showEdit: true,
      editForm: { nickname: userInfo.nickname || '', companyName: userInfo.companyName || '' },
    })
  },

  onCloseEdit() { this.setData({ showEdit: false }) },

  onEditInput(e) {
    const { field } = e.currentTarget.dataset
    this.setData({ [`editForm.${field}`]: e.detail.value })
  },

  async onSaveProfile() {
    if (this.data.saving) return
    const { editForm } = this.data
    if (!editForm.nickname.trim() && !editForm.companyName.trim()) {
      wx.showToast({ title: '请至少填写一项', icon: 'none' }); return
    }
    this.setData({ saving: true })
    try {
      const data = await cloud.call('user', {
        action: 'updateProfile',
        nickname: editForm.nickname,
        companyName: editForm.companyName,
      })
      const newInfo = { ...this.data.userInfo, ...data }
      app.globalData.userInfo = newInfo
      wx.setStorageSync('userInfo', newInfo)
      this.setData({ userInfo: newInfo, showEdit: false })
      wx.showToast({ title: '已保存', icon: 'success' })
    } catch (e) {
      // toast 已由 cloud.js 处理
    } finally {
      this.setData({ saving: false })
    }
  },

  onTapCases() {
    wx.switchTab({ url: '/pages/case/list' })
  },

  onTapDiagnoses() {
    wx.navigateTo({ url: '/pages/diagnosis/list' })
  },

  onTapCostTool() {
    wx.navigateTo({ url: '/pages/tools/cost' })
  },

  onTapLimitationTool() {
    wx.navigateTo({ url: '/pages/tools/limitation' })
  },

  onTapAiTool() {
    wx.navigateTo({ url: '/pages/tools/chat' })
  },

  onTapAbout() {
    wx.navigateTo({ url: '/pages/about/index' })
  },

  onTapLogout() {
    wx.showModal({
      title: '退出登录',
      content: '确认退出当前账号？',
      confirmText: '退出',
      confirmColor: '#ef4444',
      success: (res) => {
        if (res.confirm) {
          app.clearAuth()
          wx.reLaunch({ url: '/pages/login/index' })
        }
      },
    })
  },
})
