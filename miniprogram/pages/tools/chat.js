// pages/tools/chat.js
const API_URL = 'https://4ce7f5fb.r39.cpolar.top/api/chat'

const MOCK_REPLIES = [
  '根据《民法典》第188条，普通债权的诉讼时效为**3年**，自权利人知道或应当知道权利受损之日起算。\n\n建议您尽快收集以下证据：\n\n1. 书面合同或订单\n2. 对账单、收货凭证\n3. 催款记录（短信、邮件、EMS回执）\n\n如已超过时效，可尝试让债务人重新确认债务（书面认债可中断时效）。',
  '针对您的情况，建议采取**"先函后诉"**策略：\n\n- **第一步**：发送律师函，明确债务金额与还款期限\n- **第二步**：若7日内无回应，申请财产保全\n- **第三步**：正式起诉，同步申请强制执行',
  '根据您描述的情况，该债务属于**高风险**类别，主要风险点：\n\n| 风险项 | 评估 |\n|--------|------|\n| 时效风险 | 剩余约8个月 |\n| 对方偿债能力 | 存疑 |\n| 证据完整性 | 需补充 |\n\n建议优先完善证据链，再启动法律程序。',
]

// ─── Markdown 解析器 ───────────────────────────────────────────
// 将 markdown 字符串解析为 blocks 数组，每个 block 有 type 字段
// type: 'h1'|'h2'|'h3'|'p'|'li'|'ol'|'hr'|'table'|'blank'
// 行内：**bold** → spans: [{text, bold}]

function parseInline(text) {
  // 去掉行内代码 `code` → 保留文字
  text = text.replace(/`([^`]+)`/g, '$1')
  const spans = []
  const re = /\*\*(.+?)\*\*|\*(.+?)\*/g
  let last = 0, m
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) spans.push({ text: text.slice(last, m.index), bold: false })
    spans.push({ text: m[1] || m[2], bold: true })
    last = m.index + m[0].length
  }
  if (last < text.length) spans.push({ text: text.slice(last), bold: false })
  return spans.length ? spans : [{ text, bold: false }]
}

function parseMarkdown(md) {
  if (!md) return []
  const rawLines = md.split('\n')
  const blocks = []
  let i = 0

  while (i < rawLines.length) {
    const line = rawLines[i]
    const trimmed = line.trim()

    // 空行
    if (!trimmed) { blocks.push({ type: 'blank' }); i++; continue }

    // 水平线
    if (/^[-*_]{3,}$/.test(trimmed)) { blocks.push({ type: 'hr' }); i++; continue }

    // 标题
    const hm = trimmed.match(/^(#{1,3})\s+(.+)/)
    if (hm) {
      const level = hm[1].length
      blocks.push({ type: `h${level}`, spans: parseInline(hm[2]) })
      i++; continue
    }

    // 表格（连续的 | 行）
    if (trimmed.startsWith('|')) {
      const tableLines = []
      while (i < rawLines.length && rawLines[i].trim().startsWith('|')) {
        tableLines.push(rawLines[i].trim())
        i++
      }
      // 过滤分隔行 |---|
      const dataRows = tableLines.filter(l => !/^\|[-| :]+\|$/.test(l))
      const rows = dataRows.map(l =>
        l.replace(/^\||\|$/g, '').split('|').map(cell => ({
          spans: parseInline(cell.trim())
        }))
      )
      if (rows.length) blocks.push({ type: 'table', rows, head: rows[0], body: rows.slice(1) })
      continue
    }

    // 无序列表
    const ulm = trimmed.match(/^[-*+]\s+(.+)/)
    if (ulm) {
      blocks.push({ type: 'li', spans: parseInline(ulm[1]), ordered: false })
      i++; continue
    }

    // 有序列表
    const olm = trimmed.match(/^\d+\.\s+(.+)/)
    if (olm) {
      blocks.push({ type: 'li', spans: parseInline(olm[1]), ordered: true, num: trimmed.match(/^(\d+)/)[1] })
      i++; continue
    }

    // 普通段落
    blocks.push({ type: 'p', spans: parseInline(trimmed) })
    i++
  }

  // 合并连续空行为一个
  return blocks.filter((b, idx) => !(b.type === 'blank' && blocks[idx - 1]?.type === 'blank'))
}
// ──────────────────────────────────────────────────────────────

Page({
  data: {
    messages: [],
    inputVal: '',
    sending: false,
    glowing: false,
    ready: false,
  },

  onLoad() {
    if (!getApp().requireLogin()) return
    const welcome = '您好，我是**债优盾法律顾问 Justitia**。\n\n请描述您的债务纠纷情况，我将为您提供专业的法律分析与追偿建议。'
    this.setData({
      messages: [this._makeAiMsg(welcome, '', true)],
      ready: true,
    })
  },

  _makeAiMsg(content, thinking, thinkingDone) {
    return {
      id: `m_${Date.now()}_${Math.random()}`,
      role: 'ai',
      content,
      blocks: parseMarkdown(content),
      thinking: thinking || '',
      thinkingDone: !!thinkingDone,
      thinkingCollapsed: !!thinkingDone,
    }
  },

  onInputChange(e) {
    this.setData({ inputVal: e.detail.value })
  },

  onToggleThinking(e) {
    const { idx } = e.currentTarget.dataset
    this.setData({ [`messages[${idx}].thinkingCollapsed`]: !this.data.messages[idx].thinkingCollapsed })
  },

  async onSend() {
    const text = this.data.inputVal.trim()
    if (!text || this.data.sending) return

    const userMsg = { id: `m_${Date.now()}`, role: 'user', content: text, blocks: [] }
    const aiMsg = this._makeAiMsg('', 'Justitia 正在解析逻辑链...', false)

    const history = this.data.messages
      .filter(m => m.content)
      .slice(-10)
      .map(m => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.content }))

    this.setData({
      messages: [...this.data.messages, userMsg, aiMsg],
      inputVal: '',
      sending: true,
      glowing: true,
    })
    this._scrollToBottom()

    const aiIdx = this.data.messages.length - 1

    try {
      const res = await this._request({ query: text, history, stream: false })
      const answer = res.answer || res.content || res.data?.answer || res.data?.content || ''
      const thinking = res.reasoning || res.thinking || res.data?.reasoning || ''

      this.setData({
        [`messages[${aiIdx}].content`]: answer,
        [`messages[${aiIdx}].blocks`]: parseMarkdown(answer),
        [`messages[${aiIdx}].thinking`]: thinking || 'Justitia 已完成逻辑推演',
        [`messages[${aiIdx}].thinkingDone`]: true,
        [`messages[${aiIdx}].thinkingCollapsed`]: true,
      })
    } catch (e) {
      const mock = MOCK_REPLIES[Math.floor(Math.random() * MOCK_REPLIES.length)]
      this.setData({
        [`messages[${aiIdx}].content`]: mock,
        [`messages[${aiIdx}].blocks`]: parseMarkdown(mock),
        [`messages[${aiIdx}].thinking`]: 'Justitia 已完成逻辑推演（离线模式）',
        [`messages[${aiIdx}].thinkingDone`]: true,
        [`messages[${aiIdx}].thinkingCollapsed`]: true,
      })
    } finally {
      this.setData({ sending: false, glowing: false })
      this._scrollToBottom()
    }
  },

  _request(body) {
    return new Promise((resolve, reject) => {
      wx.request({
        url: API_URL,
        method: 'POST',
        header: { 'Content-Type': 'application/json' },
        data: body,
        timeout: 60000,
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300) resolve(res.data)
          else reject(new Error(`HTTP ${res.statusCode}`))
        },
        fail: reject,
      })
    })
  },

  _scrollToBottom() {
    setTimeout(() => {
      this.setData({ scrollAnchor: `msg_${this.data.messages.length - 1}` })
    }, 100)
  },

  onQuickAsk(e) {
    this.setData({ inputVal: e.currentTarget.dataset.text })
  },
})
