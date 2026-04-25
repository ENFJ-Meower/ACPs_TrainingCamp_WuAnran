// utils/cloud.js
// 统一云函数调用层，替代 http.js 用于云开发场景

const ERROR_MSG = {
  40001: '参数有误，请检查后重试',
  40101: '登录已过期，请重新登录',
  40301: '无权限访问',
  40401: '资源不存在',
  50001: '服务异常，请稍后重试',
}

function call(name, data = {}, options = {}) {
  const { showLoading = false, loadingText = '加载中' } = options
  if (showLoading) wx.showLoading({ title: loadingText, mask: true })

  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name,
      data,
      success: (res) => {
        const body = res.result
        if (body && body.code === 0) {
          resolve(body.data)
        } else {
          const code = body?.code
          const msg = ERROR_MSG[code] || body?.message || '请求失败'
          if (code === 40101) {
            getApp().clearAuth()
            wx.reLaunch({ url: '/pages/login/index' })
          }
          wx.showToast({ title: msg, icon: 'none', duration: 2000 })
          reject({ code, message: msg })
        }
      },
      fail: (err) => {
        wx.showToast({ title: '网络异常，请稍后重试', icon: 'none', duration: 2000 })
        reject(err)
      },
      complete: () => {
        if (showLoading) wx.hideLoading()
      },
    })
  })
}

module.exports = { call }
