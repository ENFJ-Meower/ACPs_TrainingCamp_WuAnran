// cloudfunctions/cases/index.js
// 动作：create / list / detail / addTimeline / updateStatus

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const { action } = event

  const userSnap = await db.collection('users').where({ openid: OPENID }).get()
  if (!userSnap.data.length) return { code: 40101, message: '请先登录' }
  const userId = userSnap.data[0]._id

  // ── 从诊断创建案件 ──
  if (action === 'create') {
    const { sourceDiagnosisId, caseName, currentStrategy } = event
    if (!caseName) return { code: 40001, message: '案件名称不能为空' }

    const now = new Date().toISOString()
    let riskLevel = 'MEDIUM', debtAmount = 0, nextAction = '制定追偿计划'

    if (sourceDiagnosisId) {
      const [dSnap, rSnap] = await Promise.all([
        db.collection('diagnoses').doc(sourceDiagnosisId).get().catch(() => ({ data: null })),
        db.collection('diagnosis_reports').where({ diagnosisId: sourceDiagnosisId }).get().catch(() => ({ data: [] })),
      ])
      if (dSnap.data) debtAmount = dSnap.data.debtAmount || 0
      if (rSnap.data[0]) {
        riskLevel  = rSnap.data[0].riskLevel  || 'MEDIUM'
        nextAction = rSnap.data[0].nextAction  || nextAction
      }
    }

    const newCase = {
      userId,
      sourceDiagnosisId: sourceDiagnosisId || '',
      caseName,
      status:          'FOLLOWING',
      riskLevel,
      debtAmount,
      currentStrategy: currentStrategy || (riskLevel === 'HIGH' ? '先保全后诉讼' : '先函后诉'),
      nextAction,
      lastFollowAt:    now,
      createdAt:       now,
      updatedAt:       now,
    }
    const { _id: caseId } = await db.collection('cases').add({ data: newCase })

    // 自动插入"案件立项"时间线节点
    await db.collection('case_timelines').add({
      data: {
        caseId,
        userId,
        nodeTitle: '案件立项',
        nodeDesc:  '完成诊断评估，正式建立追偿案件',
        nodeDate:  now.slice(0, 10),
        createdAt: now,
      }
    })

    return { code: 0, message: 'ok', data: { caseId } }
  }

  // ── 案件列表 ──
  if (action === 'list') {
    const { status, riskLevel, pageNo = 1, pageSize = 20 } = event
    const skip = (pageNo - 1) * pageSize

    let query = db.collection('cases').where({
      userId,
      ...(status    ? { status }    : {}),
      ...(riskLevel ? { riskLevel } : {}),
    })

    const [snap, countSnap] = await Promise.all([
      query.orderBy('updatedAt', 'desc').skip(skip).limit(pageSize).get(),
      query.count(),
    ])

    const list = snap.data.map(c => ({
      id:              c._id,
      caseName:        c.caseName,
      status:          c.status,
      riskLevel:       c.riskLevel,
      debtAmount:      c.debtAmount,
      currentStrategy: c.currentStrategy,
      nextAction:      c.nextAction,
      updatedAt:       c.updatedAt?.slice(0, 10) || '',
    }))

    return { code: 0, message: 'ok', data: { list, total: countSnap.total, pageNo, pageSize } }
  }

  // ── 案件详情 ──
  if (action === 'detail') {
    const { caseId } = event
    const [cSnap, tlSnap, attSnap] = await Promise.all([
      db.collection('cases').doc(caseId).get(),
      db.collection('case_timelines').where({ caseId }).orderBy('nodeDate', 'desc').get(),
      db.collection('attachments').where({ bizType: 'CASE', bizId: caseId }).orderBy('createdAt', 'desc').get(),
    ])
    const c = cSnap.data
    if (c.userId !== userId) return { code: 40301, message: '无权限' }

    return {
      code: 0, message: 'ok',
      data: {
        caseInfo: { ...c, id: c._id },
        timeline: tlSnap.data.map(t => ({ ...t, id: t._id })),
        attachments: attSnap.data.map(a => ({ ...a, id: a._id })),
      }
    }
  }

  // ── 新增时间线节点 ──
  if (action === 'addTimeline') {
    const { caseId, nodeTitle, nodeDesc, nodeDate } = event
    if (!caseId || !nodeTitle || !nodeDate) return { code: 40001, message: '缺少必填字段' }

    const now = new Date().toISOString()
    const { _id } = await db.collection('case_timelines').add({
      data: { caseId, userId, nodeTitle, nodeDesc: nodeDesc || '', nodeDate, createdAt: now }
    })
    // 更新案件 lastFollowAt
    await db.collection('cases').doc(caseId).update({
      data: { lastFollowAt: now, updatedAt: now, nextAction: nodeTitle }
    })

    return { code: 0, message: 'ok', data: { id: _id, caseId, nodeTitle, nodeDesc, nodeDate } }
  }

  // ── 新增附件记录 ──
  if (action === 'addAttachment') {
    const { caseId, fileId, fileName, fileSize } = event
    if (!caseId || !fileId || !fileName) return { code: 40001, message: '缺少必填字段' }

    const now = new Date().toISOString()
    const { _id } = await db.collection('attachments').add({
      data: { bizType: 'CASE', bizId: caseId, userId, fileId, fileName, fileSize: fileSize || 0, createdAt: now }
    })
    await db.collection('cases').doc(caseId).update({ data: { updatedAt: now } })

    return { code: 0, message: 'ok', data: { id: _id, fileId, fileName, fileSize, createdAt: now } }
  }

  // ── 更新案件状态 ──
  if (action === 'updateStatus') {
    const { caseId, status, nextAction, currentStrategy } = event
    const update = { updatedAt: new Date().toISOString() }
    if (status)          update.status          = status
    if (nextAction)      update.nextAction      = nextAction
    if (currentStrategy) update.currentStrategy = currentStrategy
    await db.collection('cases').doc(caseId).update({ data: update })
    return { code: 0, message: 'ok', data: null }
  }

  return { code: 40001, message: '未知 action' }
}
