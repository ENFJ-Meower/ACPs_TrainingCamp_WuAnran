// cloudfunctions/login/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()

  try {
    const { data } = await db.collection('users').where({ openid: OPENID }).get()

    let user
    if (data.length > 0) {
      user = data[0]
    } else {
      // 首次登录，生成随机序号 0000-9999
      const seq = String(Math.floor(Math.random() * 10000)).padStart(4, '0')
      const now = new Date().toISOString()
      const newUser = {
        openid:      OPENID,
        nickname:    `企业用户#${seq}`,
        avatarUrl:   '',
        companyName: '',
        role:        'CREDITOR',
        notifySettings: { system: true, node: true, collab: false },
        createdAt:   now,
        updatedAt:   now,
      }
      const { _id } = await db.collection('users').add({ data: newUser })
      user = { _id, ...newUser }
    }

    return {
      code: 0,
      message: 'ok',
      data: {
        token: user._id,
        user: {
          id:          user._id,
          nickname:    user.nickname,
          avatarUrl:   user.avatarUrl,
          companyName: user.companyName,
          role:        user.role,
        }
      }
    }
  } catch (e) {
    return { code: 50001, message: e.message || '服务异常' }
  }
}
