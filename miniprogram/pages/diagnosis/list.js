// pages/diagnosis/list.js
const cloud = require('../../utils/cloud')
const { RISK_LEVEL } = require('../../utils/constants')

Page({
  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 })
    }
    this._loadList()
  },

  data: {
    loading: true,
    error: false,
    list: [],
    filterRisk: '',
    riskOptions: [
      { key: '', text: '全部风险' },
      { key: 'HIGH',   text: '高风险' },
      { key: 'MEDIUM', text: '中风险' },
      { key: 'LOW',    text: '低风险' },
    ],
    riskIndex: 0,
  },

  async _loadList() {
    this.setData({ loading: true, error: false })
    try {
      const { filterRisk } = this.data
      const params = { action: 'list', pageNo: 1, pageSize: 30 }
      if (filterRisk) params.riskLevel = filterRisk
      const data = await cloud.call('diagnose', params)
      const list = (data.list || []).map(d => ({
        ...d,
        riskText: RISK_LEVEL[d.riskLevel]?.text || d.riskLevel || '未知',
        riskCls:  (d.riskLevel || 'medium').toLowerCase(),
        amountText: d.debtAmount ? '¥' + Number(d.debtAmount).toLocaleString() : '—',
        scoreText: d.riskScore != null ? String(d.riskScore) : '—',
        dateText: d.createdAt ? d.createdAt.slice(0, 10) : '',
      }))
      this.setData({ list, loading: false })
    } catch (e) {
      this.setData({ loading: false, error: true })
    }
  },

  onRiskChange(e) {
    const index = e.detail.value
    const key = this.data.riskOptions[index].key
    this.setData({ riskIndex: index, filterRisk: key }, () => this._loadList())
  },

  onTapItem(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/diagnosis/result?diagnosisId=${id}` })
  },

  onNewDiagnosis() {
    wx.navigateTo({ url: '/pages/diagnosis/form' })
  },

  onRetry() {
    this._loadList()
  },
})
