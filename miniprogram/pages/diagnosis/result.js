// pages/diagnosis/result.js
const cloud = require('../../utils/cloud')
const { parseMarkdown } = require('../../utils/markdown')

const RISK_CONFIG = {
  HIGH:   { text: '高风险', cls: 'high',   label: 'HIGH RISK',   color: '#ef4444' },
  MEDIUM: { text: '中风险', cls: 'medium', label: 'MEDIUM RISK', color: '#f59e0b' },
  LOW:    { text: '低风险', cls: 'low',    label: 'LOW RISK',    color: '#22c55e' },
}

// Z-Score 区间说明
const Z_ZONES = [
  { min: 2.99, label: '安全区',  cls: 'z-safe',   desc: 'Z > 2.99  财务健康，偿债可能性 >85%' },
  { min: 1.81, label: '灰色区',  cls: 'z-grey',   desc: '1.81 ≤ Z ≤ 2.99  存在风险，需持续监控' },
  { min: 0,    label: '危险区',  cls: 'z-danger', desc: 'Z < 1.81  高危，建议启动股东注资或保全' },
]

function getZZone(z) {
  if (z == null) return Z_ZONES[2]
  if (z > 2.99) return Z_ZONES[0]
  if (z >= 1.81) return Z_ZONES[1]
  return Z_ZONES[2]
}

function buildZScoreRows(report) {
  const rows = []
  if (report.zScore != null) {
    const z = report.zScore
    const xi = report.zScoreInputs || {}
    rows.push({ key: 'X₁  营运资本/总资产',   value: xi.x1 != null ? xi.x1.toFixed(3) : '—', sub: '× 1.2' })
    rows.push({ key: 'X₂  留存收益/总资产',   value: xi.x2 != null ? xi.x2.toFixed(3) : '—', sub: '× 1.4' })
    rows.push({ key: 'X₃  息税前利润/总资产', value: xi.x3 != null ? xi.x3.toFixed(3) : '—', sub: '× 3.3' })
    rows.push({ key: 'X₄  股东市值/总负债',   value: xi.x4 != null ? xi.x4.toFixed(3) : '—', sub: '× 0.6' })
    rows.push({ key: 'X₅  营业收入/总资产',   value: xi.x5 != null ? xi.x5.toFixed(3) : '—', sub: '× 1.0' })
    rows.push({ key: 'Z-Score 综合评分',       value: z.toFixed(2), sub: '', highlight: true })
  }
  return rows
}

// ─── 合规路径构建 ────────────────────────────────────────────
const COMPLIANCE_STEPS = [
  {
    key: 'EVIDENCE',
    title: '证据固化',
    desc: '收集并保全所有债权凭证，确保证据链完整',
    reqs: ['借款合同 / 欠条原件', '转账记录 / 银行流水', '往来邮件 / 短信截图', '收货单 / 验收记录（如有）'],
  },
  {
    key: 'DEMAND',
    title: '书面催款',
    desc: '发送正式催款函，同时中断诉讼时效',
    reqs: ['催款函（载明金额、还款期限）', '挂号信 / 快递送达凭证', '对方签收回执（留存）'],
    urgencyField: true,
  },
  {
    key: 'MEDIATION',
    title: '调解 / 仲裁',
    desc: '申请第三方调解或依合同约定提起仲裁',
    reqs: ['调解申请书', '证据材料清单', '仲裁协议（合同中如有约定）'],
  },
  {
    key: 'LITIGATION',
    title: '提起诉讼',
    desc: '向有管辖权的法院提交起诉状，可同步申请财产保全',
    reqs: ['起诉状（含诉讼请求）', '证据目录及副本', '财产保全申请书（可选）', '预缴诉讼费'],
  },
  {
    key: 'ENFORCEMENT',
    title: '申请执行',
    desc: '胜诉判决生效后，向法院申请强制执行',
    reqs: ['生效判决书 / 调解书', '执行申请书', '被执行人财产线索（账户、不动产等）'],
  },
]

// disputeStage → 当前激活步骤索引
const STAGE_STEP = { OVERDUE: 0, NEGOTIATION: 1, MEDIATION: 2, LITIGATION: 3, ENFORCEMENT: 4 }

function buildCompliancePath(disputeStage, limitationDays) {
  const activeIdx = STAGE_STEP[disputeStage] ?? 0
  return COMPLIANCE_STEPS.map((s, i) => ({
    ...s,
    status: i < activeIdx ? 'done' : i === activeIdx ? 'active' : 'pending',
    urgent: s.urgencyField && limitationDays != null && limitationDays < 180,
  }))
}

Page({
  data: {
    diagnosisId: '',
    loading: true,
    error: false,
    report: null,
    diagnosis: null,
    riskConfig: null,
    displayScore: 0,
    creating: false,
    // Z-Score 展示
    zZone: null,
    zScoreRows: [],
    zScoreVal: null,
    // 注资对比
    investmentComparison: null,
    // 合规路径
    compliancePath: [],
    // AI 报告 markdown
    aiBlocks: [],
    aiReportCollapsed: true,
  },

  onLoad(options) {
    const { diagnosisId } = options
    if (!diagnosisId) { wx.showToast({ title: '参数错误', icon: 'none' }); return }
    this.setData({ diagnosisId })
    this._loadReport(diagnosisId)
  },

  async _loadReport(diagnosisId) {
    this.setData({ loading: true, error: false })
    try {
      const data = await cloud.call('diagnose',
        { action: 'detail', diagnosisId },
        { showLoading: true, loadingText: '加载报告' }
      )
      const { report, diagnosis } = data
      const riskConfig = RISK_CONFIG[report.riskLevel] || RISK_CONFIG.MEDIUM

      // Z-Score 处理
      const zScoreVal = report.zScore != null ? report.zScore : null
      const zZone = getZZone(zScoreVal)
      const zScoreRows = buildZScoreRows(report)

      // AI 报告 markdown 解析
      const aiBlocks = report.aiReport ? parseMarkdown(report.aiReport) : []

      // 合规路径
      const compliancePath = buildCompliancePath(
        diagnosis.disputeStage,
        report.limitationDays != null ? report.limitationDays : null
      )

      this.setData({
        report, diagnosis, riskConfig,
        zScoreVal, zZone, zScoreRows,
        aiBlocks,
        investmentComparison: report.investmentComparison || null,
        compliancePath,
        loading: false,
      })
      this._countUp('displayScore', report.riskScore, 900)
    } catch (e) {
      this.setData({ loading: false, error: true })
    }
  },

  _countUp(path, target, duration) {
    const start = Date.now()
    const tick = () => {
      const elapsed = Date.now() - start
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      this.setData({ [path]: Math.round(eased * target) })
      if (progress < 1) setTimeout(tick, 16)
    }
    tick()
  },

  onToggleAiReport() {
    this.setData({ aiReportCollapsed: !this.data.aiReportCollapsed })
  },

  onRetry() { this._loadReport(this.data.diagnosisId) },

  async onCreateCase() {
    if (this.data.creating) return
    const { diagnosisId, diagnosis } = this.data
    this.setData({ creating: true })
    try {
      const data = await cloud.call('cases', {
        action: 'create',
        sourceDiagnosisId: diagnosisId,
        caseName: `${diagnosis?.debtorName || ''}追偿案`,
      }, { showLoading: true, loadingText: '创建案件' })
      wx.navigateTo({ url: `/pages/case/detail?caseId=${data.caseId}` })
    } catch (e) {
      // toast 已由 cloud.js 处理
    } finally {
      this.setData({ creating: false })
    }
  },

  onViewHistory() {
    wx.navigateTo({ url: '/pages/diagnosis/list' })
  },
})
