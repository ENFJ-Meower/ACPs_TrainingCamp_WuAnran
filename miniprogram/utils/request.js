// utils/request.js
// 统一请求层：token 注入 / 错误处理 / loading 控制

const BASE_URL = 'https://your-api-domain.com/api/v1' // 联调时替换

// 错误码 -> 用户提示文案
const ERROR_MSG = {
  40001: '参数有误，请检查后重试',
  40101: '登录已过期，请重新登录',
  40301: '无权限访问',
  40401: '资源不存在',
  40901: '操作冲突，请刷新后重试',
  41301: '文件过大',
  41501: '不支持该文件类型',
  42901: '操作太频繁，请稍后再试',
  50001: '服务异常，请稍后重试',
}

/**
 * 核心请求方法
 * @param {string} url       接口路径，如 '/diagnoses'
 * @param {string} method    HTTP 方法，默认 GET
 * @param {object} data      请求体 / query 参数
 * @param {object} options   { showLoading, loadingText }
 */
function request(url, method = 'GET', data = {}, options = {}) {
  const { showLoading = false, loadingText = '加载中' } = options

  if (showLoading) {
    wx.showLoading({ title: loadingText, mask: true })
  }

  const app = getApp()
  const token = app.globalData.token || ''

  return new Promise((resolve, reject) => {
    wx.request({
      url: BASE_URL + url,
      method,
      data,
      header: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
      },
      timeout: 15000,
      success(res) {
        const body = res.data
        if (res.statusCode === 200 && body.code === 0) {
          resolve(body.data)
        } else {
          const code = body?.code
          const msg = ERROR_MSG[code] || body?.message || '请求失败'

          // 登录态过期，跳转登录
          if (code === 40101) {
            app.globalData.token = ''
            wx.removeStorageSync('token')
            wx.reLaunch({ url: '/pages/index/index' })
          }

          wx.showToast({ title: msg, icon: 'none', duration: 2000 })
          reject({ code, message: msg })
        }
      },
      fail(err) {
        wx.showToast({ title: '网络异常，请稍后重试', icon: 'none', duration: 2000 })
        reject(err)
      },
      complete() {
        if (showLoading) wx.hideLoading()
      },
    })
  })
}

// 语义化快捷方法
const http = {
  get: (url, data, options) => request(url, 'GET', data, options),
  post: (url, data, options) => request(url, 'POST', data, options),
  put: (url, data, options) => request(url, 'PUT', data, options),
  delete: (url, data, options) => request(url, 'DELETE', data, options),
}

module.exports = http
