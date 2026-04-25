// pages/index/index.js
const cloud = require('../../utils/cloud')
const app = getApp()

Page({
  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 })
    }
    const isLoggedIn = !!app.globalData.token
    this.setData({ isLoggedIn })
    if (isLoggedIn) {
      this._loadStats()
      this._loadRecentData()
    }
  },

  async _loadStats() {
    try {
      const data = await cloud.call('user', { action: 'stats' })
      this.setData({ _statsTarget: {
        todoCaseCount:       data.todoCaseCount       || 0,
        limitationAlertCount: data.limitationAlertCount || 0,
        materialPendingCount: data.materialPendingCount || 0,
      }})
      this._animateStats()
    } catch (e) {
      this._animateStats()
    }
  },

  async _loadRecentData() {
    try {
      const data = await cloud.call('cases', { action: 'list', pageNo: 1, pageSize: 3 })
      const { CASE_STATUS, RISK_LEVEL } = require('../../utils/constants')
      const recentCases = (data.list || []).map(c => ({
        ...c,
        statusText: CASE_STATUS[c.status]?.text  || c.status,
        riskText:   RISK_LEVEL[c.riskLevel]?.text || c.riskLevel,
      }))
      this.setData({ recentCases })
    } catch (e) { /* 保持空态 */ }

    try {
      const data = await cloud.call('diagnose', { action: 'list', pageNo: 1, pageSize: 3 })
      const { RISK_LEVEL } = require('../../utils/constants')
      const recentReports = (data.list || []).map(d => ({
        id:        d.id,
        title:     (d.debtorName || '未知债务人') + '债务诊断报告',
        riskLevel: d.riskLevel || 'MEDIUM',
        riskText:  RISK_LEVEL[d.riskLevel]?.text || d.riskLevel,
        createdAt: d.createdAt ? d.createdAt.slice(0, 10) : '',
      }))
      this.setData({ recentReports })
    } catch (e) { /* 保持空态 */ }
  },

  data: {
    isLoggedIn: false,
    stats: {
      todoCaseCount: 0,
      limitationAlertCount: 0,
      materialPendingCount: 0,
    },
    // 真实目标值（后续接口替换）
    _statsTarget: {
      todoCaseCount: 6,
      limitationAlertCount: 2,
      materialPendingCount: 4,
    },
    quickActions: [
      { key: 'cost',       title: '成本计算', symbol: '¥' },
      { key: 'limitation', title: '时效计算', symbol: '⊙' },
      { key: 'ai',         title: '法律AI',   symbol: '◈' },
      { key: 'library',    title: '案例库',   symbol: '▣' },
    ],
    recentCases: [],
    recentReports: [],
  },

  // ===== 数字 count-up 动效 =====
  _animateStats() {
    const targets = this.data._statsTarget
    // 先归零
    this.setData({ stats: { todoCaseCount: 0, limitationAlertCount: 0, materialPendingCount: 0 } })
    // 错开启动，营造依次跳动感
    Object.entries(targets).forEach(([key, target], i) => {
      setTimeout(() => this._countUp(`stats.${key}`, target, 700), 300 + i * 120)
    })
  },

  _countUp(path, target, duration) {
    const start = Date.now()
    const tick = () => {
      const elapsed = Date.now() - start
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3) // ease-out cubic
      this.setData({ [path]: Math.round(eased * target) })
      if (progress < 1) setTimeout(tick, 16)
    }
    tick()
  },

  // ===== 快捷入口跳转 =====
  onTapAiEntry() {
    if (!app.requireLogin()) return
    wx.navigateTo({ url: '/pages/tools/chat' })
  },

  onTapQuickAction(e) {
    const { key } = e.currentTarget.dataset
    // 需要登录的功能
    const protected_ = ['new-diagnosis', 'create-case', 'ai']
    if (protected_.includes(key) && !app.requireLogin()) return
    const routes = {
      'new-diagnosis': '/pages/diagnosis/form',
      'create-case':   '/pages/case/list',
      'cost':          '/pages/tools/cost',
      'limitation':    '/pages/tools/limitation',
      'ai':            '/pages/tools/chat',
      'library':       '/pages/tools/library',
    }
    const url = routes[key]
    if (url) wx.navigateTo({ url })
  },

  onTapLogin() {
    wx.navigateTo({ url: '/pages/login/index' })
  },

  onViewMore(e) {
    if (!app.requireLogin()) return
    const { type } = e.currentTarget.dataset
    if (type === 'case') {
      wx.switchTab({ url: '/pages/case/list' })
    } else {
      wx.navigateTo({ url: '/pages/diagnosis/list' })
    }
  },

  onTapCase(e) {
    if (!app.requireLogin()) return
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/case/detail?caseId=${id}` })
  },

  onTapReport(e) {
    if (!app.requireLogin()) return
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/diagnosis/result?diagnosisId=${id}` })
  },
})
