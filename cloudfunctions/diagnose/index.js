// cloudfunctions/diagnose/index.js
// 动作：create / list / detail
// 诊断流程：保存表单 → 规则引擎算指标 → 调 AI 生成完整报告 → 存库返回

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const AI_URL = 'https://4ce7f5fb.r39.cpolar.top/api/chat'

// ─── 规则引擎 ────────────────────────────────────────────────
function calcIndicators(form) {
  const { debtAmount, debtDueDate, disputeStage } = form
  const now = new Date()
  const due = new Date(debtDueDate)
  const overdueDays = Math.max(0, Math.floor((now - due) / 86400000))

  // 诉讼时效剩余（3年 = 1095天，从到期日起算）
  const limitationDays = Math.max(0, 1095 - overdueDays)

  // 风险评分（0-100，越高越危险）
  let score = 0
  // 金额权重
  if (debtAmount >= 1000000)     score += 30
  else if (debtAmount >= 100000) score += 20
  else                           score += 10
  // 逾期天数权重
  if (overdueDays >= 365)        score += 35
  else if (overdueDays >= 90)    score += 25
  else if (overdueDays >= 30)    score += 15
  else                           score += 5
  // 争议阶段权重
  const stageScore = { OVERDUE: 20, NEGOTIATION: 15, MEDIATION: 10, LITIGATION: 5, ENFORCEMENT: 3 }
  score += stageScore[disputeStage] || 10
  // 时效紧迫加分
  if (limitationDays < 90)       score += 15
  else if (limitationDays < 180) score += 8

  score = Math.min(score, 100)

  const riskLevel = score >= 70 ? 'HIGH' : score >= 40 ? 'MEDIUM' : 'LOW'

  const keyIndicators = [
    { key: '债务金额',   value: '¥' + Number(debtAmount).toLocaleString() },
    { key: '逾期天数',   value: overdueDays + ' 天' },
    { key: '时效剩余',   value: limitationDays + ' 天' },
    { key: '争议阶段',   value: { OVERDUE:'已逾期', NEGOTIATION:'协商阶段', MEDIATION:'调解阶段', LITIGATION:'诉讼阶段', ENFORCEMENT:'执行阶段' }[disputeStage] || disputeStage },
    { key: '风险评分',   value: score + ' / 100' },
  ]

  return { score, riskLevel, overdueDays, limitationDays, keyIndicators }
}

// ─── 注资模拟对比 ────────────────────────────────────────────
function calcInvestmentComparison(form, indicators, simulatedInvestment) {
  const investment = Number(simulatedInvestment)
  const debt = Number(form.debtAmount)
  if (!investment || investment <= 0) return null

  const coverageRatio = investment / debt
  const coveragePct = Math.min(Math.round(coverageRatio * 100), 100)

  // 风险评分降幅：完全覆盖最多降 65%，按比例
  const maxReduction = Math.round(indicators.score * 0.65)
  const scoreReduction = Math.round(maxReduction * Math.min(coverageRatio, 1))
  const newScore = Math.max(5, indicators.score - scoreReduction)
  const newRiskLevel = newScore >= 70 ? 'HIGH' : newScore >= 40 ? 'MEDIUM' : 'LOW'

  const RISK_TEXT = { HIGH: '高风险', MEDIUM: '中风险', LOW: '低风险' }
  const STRATEGY  = { HIGH: '先保全后诉讼', MEDIUM: '先函后诉', LOW: '协商优先' }

  // 简化 Z-Score 代理（基于债务/资产比估算）
  const totalAssets = debt * 3
  const zBefore = parseFloat((1.2 * (-debt / totalAssets) + 0.5).toFixed(2))
  const newAssets = totalAssets + investment
  const zAfter  = parseFloat((1.2 * ((investment - debt) / newAssets) + 0.5 + (investment / newAssets) * 2.5).toFixed(2))
  const zZone = z => z > 2.99 ? '安全区' : z >= 1.81 ? '灰色区' : '危险区'

  return {
    simulatedInvestment: investment,
    coveragePct,
    scoreChange: -scoreReduction,
    rows: [
      { label: '风险评分',    before: indicators.score + ' / 100', after: newScore + ' / 100',          improved: newScore < indicators.score },
      { label: '风险等级',    before: RISK_TEXT[indicators.riskLevel], after: RISK_TEXT[newRiskLevel],   improved: newRiskLevel !== indicators.riskLevel },
      { label: '债务覆盖率',  before: '0%',                         after: coveragePct + '%',            improved: true },
      { label: 'Z-Score 区间', before: zZone(zBefore),              after: zZone(zAfter),                improved: zZone(zAfter) !== zZone(zBefore) },
      { label: '建议策略',    before: STRATEGY[indicators.riskLevel], after: STRATEGY[newRiskLevel],     improved: newRiskLevel !== indicators.riskLevel },
    ],
    summary: coveragePct >= 100
      ? `注资 ¥${investment.toLocaleString()} 可完全覆盖债务，风险评分从 ${indicators.score} 降至 ${newScore}`
      : `注资 ¥${investment.toLocaleString()} 可覆盖 ${coveragePct}% 债务，风险评分降低 ${scoreReduction} 分`,
  }
}

// ─── 调 AI 生成报告 ──────────────────────────────────────────
async function generateAIReport(form, indicators) {
  const prompt = `你是一名专业的债务追偿法律顾问。请根据以下债务纠纷信息，生成一份《智能偿还风险报告》。

## 债务基本信息
- 债权方：${form.companyName}
- 债务方：${form.debtorName}
- 债务金额：¥${Number(form.debtAmount).toLocaleString()}
- 到期日：${form.debtDueDate}
- 当前阶段：${form.disputeStage}
- 案情描述：${form.description || '无'}

## 系统计算指标
- 逾期天数：${indicators.overdueDays} 天
- 诉讼时效剩余：${indicators.limitationDays} 天
- 风险评分：${indicators.score}/100（${indicators.riskLevel}）

请生成包含以下内容的报告：
1. **风险综合评估**：当前债务回收的核心风险点
2. **双路径对比**：诉讼路径 vs 协商路径的成本收益对比
3. **当前阶段建议**（${form.disputeStage}）：针对当前诉讼阶段的具体行动建议
4. **优先行动清单**：按紧迫程度排列的3-5条具体行动
5. **时效预警**：是否存在时效风险及应对措施

报告要求：专业、简洁、可操作，使用 Markdown 格式。`

  try {
    const res = await new Promise((resolve, reject) => {
      const https = require('https')
      const body = JSON.stringify({ query: prompt, history: [], stream: false })
      const url = new URL(AI_URL)
      const req = https.request({
        hostname: url.hostname,
        port: url.port || 443,
        path: url.pathname,
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
        timeout: 25000,
      }, (resp) => {
        let data = ''
        resp.on('data', chunk => data += chunk)
        resp.on('end', () => {
          try { resolve(JSON.parse(data)) } catch (e) { reject(e) }
        })
      })
      req.on('error', reject)
      req.on('timeout', () => { req.destroy(); reject(new Error('timeout')) })
      req.write(body)
      req.end()
    })
    return res.answer || res.content || res.data?.answer || ''
  } catch (e) {
    // AI 不可用时返回规则生成的基础建议
    return null
  }
}

// ─── 主入口 ─────────────────────────────────────────────────
exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const { action } = event

  // 查当前用户
  const userSnap = await db.collection('users').where({ openid: OPENID }).get()
  if (!userSnap.data.length) return { code: 40101, message: '请先登录' }
  const userId = userSnap.data[0]._id

  // ── 创建诊断 ──
  if (action === 'create') {
    const { companyName, debtorName, debtAmount, debtDueDate, disputeStage, description, simulatedInvestment } = event
    if (!companyName || !debtorName || !debtAmount || !debtDueDate || !disputeStage) {
      return { code: 40001, message: '缺少必填字段' }
    }

    const now = new Date().toISOString()
    const form = { companyName, debtorName, debtAmount: Number(debtAmount), debtDueDate, disputeStage, description: description || '' }
    const indicators = calcIndicators(form)

    // 注资模拟对比（可选）
    const investmentComparison = simulatedInvestment ? calcInvestmentComparison(form, indicators, simulatedInvestment) : null

    // 保存诊断记录
    const { _id: diagnosisId } = await db.collection('diagnoses').add({
      data: { ...form, userId, status: 'PROCESSING', createdAt: now, updatedAt: now }
    })

    // 生成 AI 报告（异步，超时不阻塞）
    const aiContent = await generateAIReport(form, indicators)

    // 默认行动建议（AI 失败时兜底）
    const defaultSuggestions = [
      '立即整理并补全债务凭证（合同、对账单、收货单）',
      indicators.limitationDays < 180 ? '⚠️ 时效紧迫，尽快发送书面催款函中断时效' : '发送正式催款函，明确还款期限',
      indicators.riskLevel === 'HIGH' ? '建议委托律师评估诉讼可行性' : '尝试协商分期还款方案',
      '记录所有沟通记录（短信、邮件、通话录音）',
    ]

    const report = {
      diagnosisId,
      userId,
      riskLevel:        indicators.riskLevel,
      riskScore:        indicators.score,
      overdueDays:      indicators.overdueDays,
      limitationDays:   indicators.limitationDays,
      keyIndicators:    indicators.keyIndicators,
      actionSuggestions: defaultSuggestions,
      aiReport:         aiContent || '',
      currentStrategy:  indicators.riskLevel === 'HIGH' ? '先保全后诉讼' : indicators.riskLevel === 'MEDIUM' ? '先函后诉' : '协商优先',
      nextAction:       indicators.limitationDays < 90 ? '立即发送催款函中断时效' : '整理证据材料，评估追偿路径',
      investmentComparison,
      canCreateCase:    true,
      createdAt:        now,
    }

    await db.collection('diagnosis_reports').add({ data: report })
    // 更新诊断状态
    await db.collection('diagnoses').doc(diagnosisId).update({ data: { status: 'COMPLETED', updatedAt: now } })

    return { code: 0, message: 'ok', data: { diagnosisId, report } }
  }

  // ── 列表 ──
  if (action === 'list') {
    const { pageNo = 1, pageSize = 20 } = event
    const skip = (pageNo - 1) * pageSize
    const [snap, countSnap] = await Promise.all([
      db.collection('diagnoses').where({ userId }).orderBy('createdAt', 'desc').skip(skip).limit(pageSize).get(),
      db.collection('diagnoses').where({ userId }).count(),
    ])
    // 批量拉报告
    const ids = snap.data.map(d => d._id)
    const reportSnap = ids.length
      ? await db.collection('diagnosis_reports').where({ diagnosisId: db.command.in(ids) }).get()
      : { data: [] }
    const reportMap = {}
    reportSnap.data.forEach(r => { reportMap[r.diagnosisId] = r })

    const list = snap.data.map(d => ({
      id:          d._id,
      companyName: d.companyName,
      debtorName:  d.debtorName,
      debtAmount:  d.debtAmount,
      disputeStage: d.disputeStage,
      status:      d.status,
      riskLevel:   reportMap[d._id]?.riskLevel || 'MEDIUM',
      riskScore:   reportMap[d._id]?.riskScore || 0,
      createdAt:   d.createdAt,
    }))

    return { code: 0, message: 'ok', data: { list, total: countSnap.total, pageNo, pageSize } }
  }

  // ── 详情 ──
  if (action === 'detail') {
    const { diagnosisId } = event
    const [dSnap, rSnap] = await Promise.all([
      db.collection('diagnoses').doc(diagnosisId).get(),
      db.collection('diagnosis_reports').where({ diagnosisId }).get(),
    ])
    const diagnosis = dSnap.data
    if (diagnosis.userId !== userId) return { code: 40301, message: '无权限' }
    const report = rSnap.data[0] || null
    return { code: 0, message: 'ok', data: { diagnosis: { ...diagnosis, id: diagnosis._id }, report } }
  }

  return { code: 40001, message: '未知 action' }
}
