// custom-tab-bar/index.js
Component({
  data: {
    selected: 0,
    list: [
      {
        pagePath: '/pages/index/index',
        text: '工作台',
        iconPath: '/images/icons/home.png',
      },
      {
        pagePath: '/pages/case/list',
        text: '案件',
        iconPath: '/images/icons/business.png',
      },
      {
        pagePath: '/pages/profile/index',
        text: '我的',
        iconPath: '/images/icons/usercenter.png',
      },
    ],
  },

  methods: {
    onTap(e) {
      const { path, index } = e.currentTarget.dataset
      this.setData({ selected: index })
      wx.switchTab({ url: path })
    },
  },
})
