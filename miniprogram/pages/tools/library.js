// pages/tools/library.js
const CASES = [
  {
    id: 'c001',
    title: '建材供应商货款追偿案',
    industry: '建材',
    debtAmount: 850000,
    overdueDays: 420,
    outcome: 'WON',
    duration: '8个月',
    summary: '通过财产保全+诉讼，成功追回全额货款及利息',
    keyPoints: ['提前申请财产保全冻结账户', '完整的送货单证据链', '法院支持全额本金+利息'],
    lesson: '证据链完整是胜诉关键，财产保全需在起诉前申请',
    riskLevel: 'HIGH',
  },
  {
    id: 'c002',
    title: '软件服务费协商回款案',
    industry: '科技',
    debtAmount: 320000,
    overdueDays: 95,
    outcome: 'SETTLED',
    duration: '3个月',
    summary: '通过分期还款协议，3个月内全额回款',
    keyPoints: ['及时发送律师函施压', '提出分期方案降低对方压力', '签署还款协议并公证'],
    lesson: '金额适中时协商成本远低于诉讼，分期方案提高回款概率',
    riskLevel: 'MEDIUM',
  },
  {
    id: 'c003',
    title: '工程款时效险情处置案',
    industry: '建筑',
    debtAmount: 2400000,
    overdueDays: 1050,
    outcome: 'WON',
    duration: '14个月',
    summary: '时效仅剩45天时紧急起诉，最终追回80%款项',
    keyPoints: ['紧急起诉中断时效', '申请工程款优先受偿权', '与对方达成执行和解'],
    lesson: '时效预警至关重要，超过1000天逾期需立即启动法律程序',
    riskLevel: 'HIGH',
  },
  {
    id: 'c004',
    title: '餐饮加盟费退款纠纷',
    industry: '餐饮',
    debtAmount: 180000,
    overdueDays: 210,
    outcome: 'SETTLED',
    duration: '5个月',
    summary: '通过消费者协会调解，退回70%加盟费',
    keyPoints: ['收集加盟合同违约证据', '申请消费者协会介入调解', '接受70%和解方案'],
    lesson: '调解成本低，对于中小金额纠纷是性价比最高的路径',
    riskLevel: 'MEDIUM',
  },
  {
    id: 'c005',
    title: '跨境贸易货款追偿案',
    industry: '外贸',
    debtAmount: 5600000,
    overdueDays: 180,
    outcome: 'PARTIAL',
    duration: '18个月',
    summary: '通过国际仲裁追回60%货款，对方已资不抵债',
    keyPoints: ['及时申请国际仲裁', '查明对方资产状况', '接受60%和解避免执行风险'],
    lesson: '跨境债务需尽早行动，对方资产状况调查是关键前置步骤',
    riskLevel: 'HIGH',
  },
  {
    id: 'c006',
    title: '小额借款快速回款案',
    industry: '个人',
    debtAmount: 45000,
    overdueDays: 60,
    outcome: 'WON',
    duration: '1个月',
    summary: '发送律师函后对方主动还款，全额回收',
    keyPoints: ['律师函施压效果显著', '保留完整转账记录', '明确还款期限'],
    lesson: '小额债务律师函往往比诉讼更高效，成本仅需几百元',
    riskLevel: 'LOW',
  },
]

const OUTCOME_CONFIG = {
  WON:     { text: '胜诉全额', cls: 'won' },
  SETTLED: { text: '协商和解', cls: 'settled' },
  PARTIAL: { text: '部分回款', cls: 'partial' },
}

const FILTERS = [
  { key: '', text: '全部' },
  { key: 'WON', text: '胜诉' },
  { key: 'SETTLED', text: '和解' },
  { key: 'PARTIAL', text: '部分' },
]

Page({
  data: {
    filters: FILTERS,
    filterKey: '',
    list: [],
    expandedId: '',
  },

  onLoad() {
    this._applyFilter('')
  },

  _applyFilter(key) {
    const raw = key ? CASES.filter(c => c.outcome === key) : CASES
    const list = raw.map(c => ({
      ...c,
      amountText: '¥' + Number(c.debtAmount).toLocaleString(),
      outcomeConfig: OUTCOME_CONFIG[c.outcome] || OUTCOME_CONFIG.PARTIAL,
    }))
    this.setData({ list, filterKey: key })
  },

  onFilter(e) {
    const { key } = e.currentTarget.dataset
    this._applyFilter(key)
  },

  onTapCard(e) {
    const { id } = e.currentTarget.dataset
    this.setData({ expandedId: this.data.expandedId === id ? '' : id })
  },
})
