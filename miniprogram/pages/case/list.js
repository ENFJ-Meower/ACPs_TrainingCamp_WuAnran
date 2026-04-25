// pages/case/list.js
const cloud = require('../../utils/cloud')
const { CASE_STATUS, RISK_LEVEL } = require('../../utils/constants')

Page({
  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 })
    }
    if (!getApp().checkLogin()) {
      this.setData({ loading: false })
      getApp().requireLogin()
      return
    }
    // 每次 show 都刷新（登录后返回也能自动加载）
    this._loadCases()
  },

  onLoad() {
    // 加载由 onShow 统一触发
  },

  data: {
    loading: false,
    error: false,
    cases: [],
    // 筛选
    filterStatus: '',
    filterRisk: '',
    statusOptions: [
      { key: '', text: '全部状态' },
      ...Object.entries(CASE_STATUS).map(([k, v]) => ({ key: k, text: v.text })),
    ],
    riskOptions: [
      { key: '', text: '全部风险' },
      { key: 'HIGH',   text: '高风险' },
      { key: 'MEDIUM', text: '中风险' },
      { key: 'LOW',    text: '低风险' },
    ],
    statusIndex: 0,
    riskIndex: 0,
  },

  async _loadCases() {
    this.setData({ loading: true, error: false })
    try {
      const { filterStatus, filterRisk } = this.data
      const params = { action: 'list', pageNo: 1, pageSize: 20 }
      if (filterStatus) params.status    = filterStatus
      if (filterRisk)   params.riskLevel = filterRisk
      const data = await cloud.call('cases', params)
      let list = data.list

      // 附加展示字段
      list = list.map(c => ({
        ...c,
        statusText:  CASE_STATUS[c.status]?.text  || c.status,
        riskText:    RISK_LEVEL[c.riskLevel]?.text || c.riskLevel,
        riskCls:     (c.riskLevel || '').toLowerCase(),
        amountText:  '¥' + Number(c.debtAmount).toLocaleString(),
      }))

      this.setData({ cases: list, loading: false })
    } catch (e) {
      this.setData({ loading: false, error: true })
    }
  },

  onStatusChange(e) {
    const index = e.detail.value
    const key = this.data.statusOptions[index].key
    this.setData({ statusIndex: index, filterStatus: key }, () => this._loadCases())
  },

  onRiskChange(e) {
    const index = e.detail.value
    const key = this.data.riskOptions[index].key
    this.setData({ riskIndex: index, filterRisk: key }, () => this._loadCases())
  },

  onTapCase(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/case/detail?caseId=${id}` })
  },

  onCreateCase() {
    wx.navigateTo({ url: '/pages/diagnosis/form' })
  },

  onRetry() {
    this._loadCases()
  },
})
