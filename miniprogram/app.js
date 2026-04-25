// app.js
const { QUICK_ACTIONS } = require('./utils/constants')

App({
  onLaunch() {
    // 初始化云开发（env 填入你的云环境 ID）
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      wx.cloud.init({ env: 'zyd-5gm9lq7e934cd0ee', traceUser: true })
    }

    // 从本地恢复登录态
    const token = wx.getStorageSync('token') || ''
    const userInfo = wx.getStorageSync('userInfo') || null
    this.globalData.token = token
    this.globalData.userInfo = userInfo
  },

  globalData: {
    token: '',
    userInfo: null,       // { id, nickname, companyName, avatarUrl }
    quickActions: QUICK_ACTIONS,
  },

  // 保存登录态
  setAuth(token, userInfo) {
    this.globalData.token = token
    this.globalData.userInfo = userInfo
    wx.setStorageSync('token', token)
    wx.setStorageSync('userInfo', userInfo)
  },

  // 清除登录态
  clearAuth() {
    this.globalData.token = ''
    this.globalData.userInfo = null
    wx.removeStorageSync('token')
    wx.removeStorageSync('userInfo')
  },

  // 检查是否已登录，未登录则弹窗引导
  checkLogin() {
    return !!this.globalData.token
  },

  // 需要登录时调用：已登录返回 true，未登录弹窗引导并返回 false
  requireLogin() {
    if (this.globalData.token) return true
    wx.showModal({
      title: '登录后使用',
      content: '该功能需要登录，是否前往登录？',
      confirmText: '去登录',
      confirmColor: '#f59e0b',
      cancelText: '暂不',
      success: (res) => {
        if (res.confirm) wx.navigateTo({ url: '/pages/login/index' })
      },
    })
    return false
  },
})
