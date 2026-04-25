// pages/case/detail.js
const cloud = require('../../utils/cloud')
const { CASE_STATUS, RISK_LEVEL } = require('../../utils/constants')

Page({
  data: {
    caseId: '',
    loading: true,
    error: false,
    caseInfo: null,
    timeline: [],
    attachments: [],
    statusText: '',
    riskText: '',
    riskCls: '',
    amountText: '',
    showAddNode: false,
    nodeForm: { nodeTitle: '', nodeDesc: '', nodeDate: '' },
    nodeErrors: {},
    submittingNode: false,
  },

  onLoad(options) {
    const { caseId } = options
    this.setData({ caseId })
    this._loadDetail(caseId)
  },

  async _loadDetail(caseId) {
    this.setData({ loading: true, error: false })
    try {
      const data = await cloud.call('cases',
        { action: 'detail', caseId },
        { showLoading: true, loadingText: '加载中' }
      )
      const { caseInfo, timeline, attachments } = data
      this.setData({
        caseInfo,
        timeline,
        attachments,
        statusText: CASE_STATUS[caseInfo.status]?.text  || caseInfo.status,
        riskText:   RISK_LEVEL[caseInfo.riskLevel]?.text || caseInfo.riskLevel,
        riskCls:    (caseInfo.riskLevel || '').toLowerCase(),
        amountText: '¥' + Number(caseInfo.debtAmount).toLocaleString(),
        loading: false,
      })
    } catch (e) {
      this.setData({ loading: false, error: true })
    }
  },

  onRetry() { this._loadDetail(this.data.caseId) },

  onOpenAddNode() {
    const today = new Date()
    const dateStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
    this.setData({ showAddNode: true, nodeForm: { nodeTitle: '', nodeDesc: '', nodeDate: dateStr }, nodeErrors: {} })
  },

  onCloseAddNode() { this.setData({ showAddNode: false }) },

  onNodeInput(e) {
    const { field } = e.currentTarget.dataset
    this.setData({ [`nodeForm.${field}`]: e.detail.value, [`nodeErrors.${field}`]: '' })
  },

  onNodeDateChange(e) {
    this.setData({ 'nodeForm.nodeDate': e.detail.value, 'nodeErrors.nodeDate': '' })
  },

  async onSubmitNode() {
    if (this.data.submittingNode) return
    const { nodeForm, caseId } = this.data
    const errors = {}
    if (!nodeForm.nodeTitle.trim()) errors.nodeTitle = '请填写进度标题'
    if (!nodeForm.nodeDate)         errors.nodeDate  = '请选择日期'
    if (Object.keys(errors).length) { this.setData({ nodeErrors: errors }); return }

    this.setData({ submittingNode: true })
    try {
      const newNode = await cloud.call('cases', {
        action: 'addTimeline',
        caseId,
        ...nodeForm,
      }, { showLoading: true, loadingText: '提交中' })

      this.setData({
        timeline: [newNode, ...this.data.timeline],
        showAddNode: false,
      })
      wx.showToast({ title: '进度已记录', icon: 'success' })
    } catch (e) {
      // toast 已由 cloud.js 处理
    } finally {
      this.setData({ submittingNode: false })
    }
  },

  onUploadAttachment() {
    wx.chooseMessageFile({
      count: 3,
      type: 'file',
      extension: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'png'],
      success: (res) => {
        const files = res.tempFiles
        wx.showLoading({ title: '上传中...', mask: true })
        const uploads = files.map(f =>
          new Promise((resolve, reject) => {
            wx.cloud.uploadFile({
              cloudPath: `cases/${this.data.caseId}/${Date.now()}_${f.name}`,
              filePath: f.path,
              success: (r) => resolve({ fileId: r.fileID, fileName: f.name, fileSize: f.size }),
              fail: reject,
            })
          })
        )
        Promise.allSettled(uploads).then(async (results) => {
          wx.hideLoading()
          const succeeded = results.filter(r => r.status === 'fulfilled').map(r => r.value)
          const failed = results.filter(r => r.status === 'rejected').length
          if (!succeeded.length) {
            wx.showToast({ title: '上传失败，请重试', icon: 'none' })
            return
          }
          // 逐个写入数据库
          const newAttachments = []
          for (const f of succeeded) {
            try {
              const att = await cloud.call('cases', { action: 'addAttachment', caseId: this.data.caseId, ...f })
              newAttachments.push(att)
            } catch (e) { /* cloud.js 已 toast */ }
          }
          if (newAttachments.length) {
            this.setData({ attachments: [...newAttachments, ...this.data.attachments] })
            wx.showToast({ title: `已上传 ${newAttachments.length} 个文件`, icon: 'success' })
          }
          if (failed) wx.showToast({ title: `${failed} 个文件上传失败`, icon: 'none' })
        })
      },
    })
  },
})
