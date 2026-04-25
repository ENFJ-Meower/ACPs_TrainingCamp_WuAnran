// utils/constants.js
// 业务枚举字典，统一收口，页面只引用这里

// 风险等级
const RISK_LEVEL = {
  HIGH: { text: '高风险', cls: 'risk-high' },
  MEDIUM: { text: '中风险', cls: 'risk-medium' },
  LOW: { text: '低风险', cls: 'risk-low' },
}

// 案件状态
const CASE_STATUS = {
  DRAFT:       { text: '草稿' },
  FOLLOWING:   { text: '跟进中' },
  NEGOTIATING: { text: '谈判中' },
  LITIGATING:  { text: '诉讼中' },
  CLOSED:      { text: '已结案' },
}

// 争议阶段
const DISPUTE_STAGE = {
  OVERDUE:     { text: '已逾期' },
  NEGOTIATION: { text: '协商阶段' },
  MEDIATION:   { text: '调解阶段' },
  LITIGATION:  { text: '诉讼阶段' },
  ENFORCEMENT: { text: '执行阶段' },
}

// 附件分类
const ATTACHMENT_CATEGORY = {
  CONTRACT: { text: '合同' },
  VOUCHER:  { text: '凭证' },
  FINANCE:  { text: '财务' },
  OTHER:    { text: '其他' },
}

// 快捷工具入口
const QUICK_ACTIONS = [
  { key: 'cost',       title: '成本计算' },
  { key: 'limitation', title: '时效计算' },
  { key: 'ai',         title: '法律AI' },
  { key: 'template',   title: '文书模板' },
]

module.exports = {
  RISK_LEVEL,
  CASE_STATUS,
  DISPUTE_STAGE,
  ATTACHMENT_CATEGORY,
  QUICK_ACTIONS,
}
