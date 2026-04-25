// pages/tools/cost.js
// 维权成本计算器

Page({
  data: {
    debtAmount: '',
    hasLawyer: true,
    lawyerRate: '10',
    includeExecution: true,
    otherCost: '',
    result: null,
    ready: false,
  },

  onLoad() {
    setTimeout(() => this.setData({ ready: true }), 50)
  },

  onAmountInput(e) {
    this.setData({ debtAmount: e.detail.value, result: null })
  },

  onLawyerToggle() {
    this.setData({ hasLawyer: !this.data.hasLawyer, result: null })
  },

  onLawyerRateInput(e) {
    this.setData({ lawyerRate: e.detail.value, result: null })
  },

  onExecutionToggle() {
    this.setData({ includeExecution: !this.data.includeExecution, result: null })
  },

  onOtherCostInput(e) {
    this.setData({ otherCost: e.detail.value, result: null })
  },

  onCalculate() {
    const amount = parseFloat(this.data.debtAmount)
    if (!amount || amount <= 0) {
      wx.showToast({ title: '请输入有效债务金额', icon: 'none' })
      return
    }

    const courtFee = this._calcCourtFee(amount)
    const lawyerFee = this.data.hasLawyer
      ? amount * (parseFloat(this.data.lawyerRate) || 10) / 100
      : 0
    const execFee = this.data.includeExecution ? this._calcExecFee(amount) : 0
    const otherFee = parseFloat(this.data.otherCost) || 0
    const total = courtFee + lawyerFee + execFee + otherFee
    const ratio = (total / amount * 100).toFixed(1)

    this.setData({
      result: {
        courtFee:  this._fmt(courtFee),
        lawyerFee: this._fmt(lawyerFee),
        execFee:   this._fmt(execFee),
        otherFee:  this._fmt(otherFee),
        total:     this._fmt(total),
        ratio,
        worthIt: total / amount < 0.3,
      }
    })
  },

  // 诉讼费阶梯（参考《诉讼费用交纳办法》）
  _calcCourtFee(a) {
    if (a <= 10000)    return Math.max(50, a * 0.025)
    if (a <= 100000)   return 250  + (a - 10000)  * 0.02
    if (a <= 200000)   return 2050 + (a - 100000) * 0.015
    if (a <= 500000)   return 3550 + (a - 200000) * 0.01
    if (a <= 1000000)  return 6550 + (a - 500000) * 0.0075
    if (a <= 2000000)  return 10300 + (a - 1000000) * 0.005
    return 15300 + (a - 2000000) * 0.0025
  },

  // 申请执行费
  _calcExecFee(a) {
    if (a <= 10000)   return Math.max(50, a * 0.025)
    if (a <= 500000)  return 250  + (a - 10000)  * 0.015
    if (a <= 5000000) return 6850 + (a - 500000) * 0.01
    return 51850 + (a - 5000000) * 0.005
  },

  _fmt(n) {
    return '¥' + Math.round(n).toLocaleString()
  },

  onReset() {
    this.setData({
      debtAmount: '', lawyerRate: '10', otherCost: '',
      hasLawyer: true, includeExecution: true, result: null,
    })
  },
})
