// pages/diagnosis/form.js
const cloud = require('../../utils/cloud')
const { DISPUTE_STAGE } = require('../../utils/constants')

// 争议阶段选项列表（用于 picker）
const STAGE_OPTIONS = Object.entries(DISPUTE_STAGE).map(([key, val]) => ({
  key,
  text: val.text,
}))

Page({
  data: {
    // 表单字段
    form: {
      companyName: '',
      debtorName: '',
      debtAmount: '',
      debtDueDate: '',
      disputeStage: '',
      description: '',
      simulatedInvestment: '',
    },
    // 字段错误提示
    errors: {},
    // 争议阶段 picker
    stageOptions: STAGE_OPTIONS,
    stageIndex: -1,
    stageText: '',
    // 附件列表 [{ tempPath, name, status: 'uploading'|'done'|'fail', fileId }]
    attachments: [],
    // 提交中
    submitting: false,
  },

  // ===== 表单输入 =====
  onLoad() {
    getApp().requireLogin()
  },

  onInput(e) {
    const { field } = e.currentTarget.dataset
    const value = e.detail.value
    this.setData({
      [`form.${field}`]: value,
      [`errors.${field}`]: '',
    })
  },

  onDateChange(e) {
    this.setData({
      'form.debtDueDate': e.detail.value,
      'errors.debtDueDate': '',
    })
  },

  onStageChange(e) {
    const index = e.detail.value
    const stage = this.data.stageOptions[index]
    this.setData({
      stageIndex: index,
      stageText: stage.text,
      'form.disputeStage': stage.key,
      'errors.disputeStage': '',
    })
  },

  // ===== 附件上传 =====
  onChooseFile() {
    wx.chooseMessageFile({
      count: 5,
      type: 'file',
      extension: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png'],
      success: (res) => {
        const newFiles = res.tempFiles.map(f => ({
          tempPath: f.path,
          name: f.name,
          status: 'uploading',
          fileId: '',
        }))
        const attachments = [...this.data.attachments, ...newFiles]
        this.setData({ attachments })
        // 逐个上传
        newFiles.forEach((_, i) => {
          this._uploadFile(this.data.attachments.length - newFiles.length + i)
        })
      },
    })
  },

  _uploadFile(index) {
    const file = this.data.attachments[index]
    wx.cloud.uploadFile({
      cloudPath: `diagnosis/${Date.now()}_${file.name}`,
      filePath: file.tempPath,
      success: (res) => {
        this.setData({
          [`attachments[${index}].status`]: 'done',
          [`attachments[${index}].fileId`]: res.fileID,
        })
      },
      fail: () => {
        this.setData({ [`attachments[${index}].status`]: 'fail' })
        wx.showToast({ title: `${file.name} 上传失败，可重试`, icon: 'none' })
      },
    })
  },

  onRetryUpload(e) {
    const { index } = e.currentTarget.dataset
    this.setData({ [`attachments[${index}].status`]: 'uploading' })
    this._uploadFile(index)
  },

  onRemoveFile(e) {
    const { index } = e.currentTarget.dataset
    const attachments = [...this.data.attachments]
    attachments.splice(index, 1)
    this.setData({ attachments })
  },

  // ===== 校验 =====
  _validate() {
    const { form } = this.data
    const errors = {}
    if (!form.companyName.trim()) errors.companyName = '请填写您的公司名称'
    if (!form.debtorName.trim()) errors.debtorName = '请填写债务人名称'
    if (!form.debtAmount || isNaN(Number(form.debtAmount)) || Number(form.debtAmount) <= 0) {
      errors.debtAmount = '请输入正确的欠款金额'
    }
    if (!form.debtDueDate) errors.debtDueDate = '请选择债务到期日'
    if (!form.disputeStage) errors.disputeStage = '请选择当前争议阶段'
    this.setData({ errors })
    return Object.keys(errors).length === 0
  },

  // ===== 提交 =====
  async onSubmit() {
    if (this.data.submitting) return
    if (!this._validate()) {
      wx.showToast({ title: '请检查填写内容', icon: 'none' })
      return
    }

    // 检查是否有附件还在上传中
    const uploading = this.data.attachments.some(f => f.status === 'uploading')
    if (uploading) {
      wx.showToast({ title: '附件上传中，请稍候', icon: 'none' })
      return
    }

    this.setData({ submitting: true })

    const { form, attachments } = this.data
    const payload = {
      ...form,
      debtAmount: Number(form.debtAmount),
      simulatedInvestment: form.simulatedInvestment ? Number(form.simulatedInvestment) : null,
      attachmentIds: attachments.filter(f => f.status === 'done').map(f => f.fileId),
    }

    try {
      const data = await cloud.call('diagnose', {
        action: 'create',
        ...payload,
      }, { showLoading: true, loadingText: 'AI 诊断中...' })
      wx.navigateTo({ url: `/pages/diagnosis/result?diagnosisId=${data.diagnosisId}` })
    } catch (e) {
      // 错误已由 request 层统一 toast
    } finally {
      this.setData({ submitting: false })
    }
  },
})
