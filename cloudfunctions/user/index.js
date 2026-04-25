// cloudfunctions/user/index.js
// 动作：me / updateCompany / stats

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const { action } = event

  const userSnap = await db.collection('users').where({ openid: OPENID }).get()
  if (!userSnap.data.length) return { code: 40101, message: '请先登录' }
  const user = userSnap.data[0]
  const userId = user._id

  if (action === 'me') {
    return {
      code: 0, message: 'ok',
      data: {
        id:          user._id,
        nickname:    user.nickname,
        avatarUrl:   user.avatarUrl,
        companyName: user.companyName,
        role:        user.role,
        notifySettings: user.notifySettings,
      }
    }
  }

  if (action === 'updateProfile') {
    const { nickname, companyName } = event
    const update = { updatedAt: new Date().toISOString() }
    if (nickname?.trim())    update.nickname    = nickname.trim()
    if (companyName?.trim()) update.companyName = companyName.trim()
    if (!Object.keys(update).length > 1) return { code: 40001, message: '没有可更新的字段' }
    await db.collection('users').doc(userId).update({ data: update })
    return { code: 0, message: 'ok', data: { nickname: update.nickname || user.nickname, companyName: update.companyName || user.companyName } }
  }

  if (action === 'updateCompany') {
    const { companyName } = event
    if (!companyName) return { code: 40001, message: '企业名称不能为空' }
    await db.collection('users').doc(userId).update({
      data: { companyName, updatedAt: new Date().toISOString() }
    })
    return { code: 0, message: 'ok', data: null }
  }

  if (action === 'stats') {
    const [caseSnap, diagSnap] = await Promise.all([
      db.collection('cases').where({ userId }).get(),
      db.collection('diagnoses').where({ userId }).get(),
    ])
    const totalAmount = caseSnap.data.reduce((sum, c) => sum + (c.debtAmount || 0), 0)
    const todoCaseCount = caseSnap.data.filter(c => c.status === 'FOLLOWING' || c.status === 'NEGOTIATING').length

    // 时效预警：案件中有诊断报告且时效剩余 < 90 天
    const now = new Date()
    let limitationAlertCount = 0
    for (const c of caseSnap.data) {
      if (c.sourceDiagnosisId) {
        const rSnap = await db.collection('diagnosis_reports').where({ diagnosisId: c.sourceDiagnosisId }).get()
        const r = rSnap.data[0]
        if (r) {
          const dSnap = await db.collection('diagnoses').doc(c.sourceDiagnosisId).get().catch(() => null)
          if (dSnap?.data?.debtDueDate) {
            const due = new Date(dSnap.data.debtDueDate)
            const overdueDays = Math.floor((now - due) / 86400000)
            const limitationDays = Math.max(0, 1095 - overdueDays)
            if (limitationDays < 90) limitationAlertCount++
          }
        }
      }
    }

    return {
      code: 0, message: 'ok',
      data: {
        caseCount:            caseSnap.data.length,
        diagnosisCount:       diagSnap.data.length,
        totalAmount:          '¥' + totalAmount.toLocaleString(),
        todoCaseCount,
        limitationAlertCount,
        materialPendingCount: 0,
      }
    }
  }

  return { code: 40001, message: '未知 action' }
}
