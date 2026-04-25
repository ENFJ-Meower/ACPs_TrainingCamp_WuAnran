// pages/tools/limitation.js
// 诉讼时效计算器
// 普通诉讼时效 3 年（民法典第188条）
// 特殊情形：票据 3 年、租金 3 年、人身损害 3 年（统一为 3 年）

Page({
  data: {
    // 输入
    debtType: 0,          // 债务类型索引
    debtTypeOptions: ['普通债务', '票据债务', '租金债务', '借款合同'],
    dueDate: '',          // 到期日 / 知道权利被侵害之日
    hasInterruption: false, // 是否有时效中断
    interruptDate: '',    // 最近一次中断日期
    // 结果
    result: null,
    ready: false,
  },

  onLoad() {
    // 默认到期日为今天
    const today = new Date()
    const dateStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
    this.setData({ dueDate: dateStr, ready: true })
  },

  onDebtTypeChange(e) {
    this.setData({ debtType: e.detail.value, result: null })
  },

  onDueDateChange(e) {
    this.setData({ dueDate: e.detail.value, result: null })
  },

  onInterruptionToggle() {
    this.setData({ hasInterruption: !this.data.hasInterruption, result: null })
  },

  onInterruptDateChange(e) {
    this.setData({ interruptDate: e.detail.value, result: null })
  },

  onCalculate() {
    const { dueDate, hasInterruption, interruptDate } = this.data
    if (!dueDate) {
      wx.showToast({ title: '请选择到期日', icon: 'none' })
      return
    }

    // 起算日：有中断则从中断日起算，否则从到期日次日起算
    const startDate = hasInterruption && interruptDate
      ? new Date(interruptDate)
      : new Date(dueDate)

    // 诉讼时效统一 3 年（民法典第188条）
    const years = 3
    const deadline = new Date(startDate)
    deadline.setFullYear(deadline.getFullYear() + years)

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    deadline.setHours(0, 0, 0, 0)

    const diffMs = deadline - today
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

    const fmtDate = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`

    let status, statusCls, urgency
    if (diffDays < 0) {
      status = '已超时效'
      statusCls = 'expired'
      urgency = '诉讼时效已过，建议咨询律师评估是否有救济途径'
    } else if (diffDays <= 30) {
      status = '紧急'
      statusCls = 'urgent'
      urgency = `仅剩 ${diffDays} 天，请立即采取诉讼或中断时效措施`
    } else if (diffDays <= 90) {
      status = '即将到期'
      statusCls = 'warning'
      urgency = `还有 ${diffDays} 天，建议尽快准备起诉材料`
    } else {
      status = '时效充足'
      statusCls = 'safe'
      urgency = `还有 ${diffDays} 天，时效充裕，可从容准备`
    }

    this.setData({
      result: {
        startDateStr: fmtDate(startDate),
        deadlineStr:  fmtDate(deadline),
        diffDays:     diffDays < 0 ? Math.abs(diffDays) : diffDays,
        isExpired:    diffDays < 0,
        status,
        statusCls,
        urgency,
      }
    })
  },

  onReset() {
    const today = new Date()
    const dateStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
    this.setData({
      debtType: 0, dueDate: dateStr,
      hasInterruption: false, interruptDate: '',
      result: null,
    })
  },
})
