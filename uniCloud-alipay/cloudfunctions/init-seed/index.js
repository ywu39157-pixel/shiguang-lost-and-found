'use strict'

const fs = require('fs')
const path = require('path')
const { hashPassword, ok, fail } = require('shiguang-auth')

const db = uniCloud.database()

const CATEGORIES = [
  { _id: 'cat_card', name: '校园卡/证件', icon: '/static/category/cat_01_card.png', order: 1 },
  { _id: 'cat_digital', name: '电子数码', icon: '/static/category/cat_02_digital.png', order: 2 },
  { _id: 'cat_key', name: '钥匙/门禁', icon: '/static/category/cat_03_key.png', order: 3 },
  { _id: 'cat_book', name: '书籍/文具', icon: '/static/category/cat_04_book.png', order: 4 },
  { _id: 'cat_daily', name: '雨伞/水杯', icon: '/static/category/cat_05_daily.png', order: 5 },
  { _id: 'cat_clothes', name: '衣物/配饰', icon: '/static/category/cat_06_clothes.png', order: 6 },
  { _id: 'cat_wallet', name: '钱包/卡包', icon: '/static/category/cat_07_wallet.png', order: 7 },
  { _id: 'cat_other', name: '其他物品', icon: '/static/category/cat_08_other.png', order: 8 }
]

const SAMPLE_FILES = [
  'item_01_headphone.jpg',
  'item_02_card.jpg',
  'item_03_umbrella.jpg',
  'item_04_cup.jpg',
  'item_05_keys.jpg',
  'item_06_book.jpg'
]

exports.main = async (event = {}) => {
  try {
    const force = Boolean(event.force)
    const now = Date.now()
    const hour = 3600 * 1000
    const day = 24 * hour

    // 1. 写入 8 个分类（幂等：存在则跳过）
    const catCol = db.collection('categories')
    const existingCats = await catCol.limit(20).get()
    const existingCatIds = new Set((existingCats.data || []).map((c) => c._id))
    let catInserted = 0
    for (const cat of CATEGORIES) {
      if (!existingCatIds.has(cat._id)) {
        await catCol.add(cat)
        catInserted++
      }
    }

    // 2. 写入 2 个测试校园账号（林同学 20240001 / 陈同学 20240002，密码均为 123456）
    const userCol = db.collection('users')
    const demoUsers = [
      { _id: 'user_lin_20240001', studentNo: '20240001', nickname: '林同学', password: '123456' },
      { _id: 'user_chen_20240002', studentNo: '20240002', nickname: '陈同学', password: '123456' }
    ]
    let userInserted = 0
    for (const u of demoUsers) {
      const check = await userCol.where({ studentNo: u.studentNo }).limit(1).get()
      if (!check.data || check.data.length === 0) {
        const { salt, hash } = hashPassword(u.password)
        await userCol.add({
          _id: u._id,
          studentNo: u.studentNo,
          nickname: u.nickname,
          passwordSalt: salt,
          passwordHash: hash,
          createdAt: now - 10 * day
        })
        userInserted++
      }
    }

    // 3. 检查 items 是否已初始化（默认幂等，不重复写入）
    const itemCol = db.collection('items')
    const existingItems = await itemCol.count()
    if (existingItems.total >= 15 && !force) {
      return ok(
        {
          skipped: true,
          existingItems: existingItems.total,
          catInserted,
          userInserted
        },
        '种子数据已存在，跳过重复导入（如需重建可传 force: true）'
      )
    }

    // 4. 将 6 张本地示例照片上传至真实 uniCloud 云存储，获取真实 fileID（严禁存本地路径）
    const uploadedFileIDs = {}
    for (const filename of SAMPLE_FILES) {
      const filePath = path.join(__dirname, 'assets', filename)
      if (fs.existsSync(filePath)) {
        const fileContent = fs.readFileSync(filePath)
        const uploadRes = await uniCloud.uploadFile({
          cloudPath: `samples/${filename}`,
          fileContent
        })
        if (uploadRes && uploadRes.fileID) {
          uploadedFileIDs[filename] = uploadRes.fileID
        }
      }
    }

    const pickImg = (name) => (uploadedFileIDs[name] ? [uploadedFileIDs[name]] : [])

    // 5. 构造 16 条真实校园物品记录（寻物 8 条 + 招领 8 条，涵盖 open / claimed / closed 三态）
    const seedItems = [
      // --- 寻物（8 条）---
      {
        _id: 'seed_item_01',
        title: '黑色 Sony WH-1000XM4 头戴式耳机',
        type: 'lost',
        categoryId: 'cat_digital',
        happenTime: now - 18 * hour,
        place: '图书馆三楼东区自习室 308 桌',
        desc: '耳机右侧耳罩贴有一张小小的黄色笑脸贴纸，黑色拉链收纳盒也在一起，里面装有两根原装充电线。',
        images: pickImg('item_01_headphone.jpg'),
        contact: '13812346201',
        contactPublic: true,
        reward: '找回请喝一杯奶茶感谢！',
        storagePlace: '',
        verifyTip: '',
        status: 'open',
        ownerId: 'user_lin_20240001',
        ownerName: '林同学',
        claimedBy: '',
        views: 42,
        claimCount: 1,
        closedAt: null,
        createdAt: now - 16 * hour,
        updatedAt: now - 16 * hour
      },
      {
        _id: 'seed_item_02',
        title: '米白色膳魔师保温杯 500ml',
        type: 'lost',
        categoryId: 'cat_daily',
        happenTime: now - 3 * day,
        place: '操场北侧看台第三排',
        desc: '杯身侧面贴有一枚圆形校园纪念贴纸，已由热心同学送还，感谢拾光平台！',
        images: pickImg('item_04_cup.jpg'),
        contact: '13812346201',
        contactPublic: true,
        reward: '',
        storagePlace: '',
        verifyTip: '',
        status: 'closed',
        ownerId: 'user_lin_20240001',
        ownerName: '林同学',
        claimedBy: 'user_chen_20240002',
        views: 51,
        claimCount: 1,
        closedAt: now - 1 * day,
        createdAt: now - 3 * day,
        updatedAt: now - 1 * day
      },
      {
        _id: 'seed_item_03',
        title: '深蓝色线性代数教材与米白活页本',
        type: 'lost',
        categoryId: 'cat_book',
        happenTime: now - 26 * hour,
        place: '教学楼 A 栋 105 教室靠窗位',
        desc: '教材扉页写有姓名缩写，活页本里夹着一支黑色中性笔和期中复习提纲，期末急用！',
        images: pickImg('item_06_book.jpg'),
        contact: '13912344820',
        contactPublic: true,
        reward: '找到请喝咖啡',
        storagePlace: '',
        verifyTip: '',
        status: 'open',
        ownerId: 'user_chen_20240002',
        ownerName: '陈同学',
        claimedBy: '',
        views: 29,
        claimCount: 0,
        closedAt: null,
        createdAt: now - 24 * hour,
        updatedAt: now - 24 * hour
      },
      {
        _id: 'seed_item_04',
        title: '一串三把宿舍与自行车钥匙（带蓝门禁卡）',
        type: 'lost',
        categoryId: 'cat_key',
        happenTime: now - 30 * hour,
        place: '第二食堂一楼门口共享单车区',
        desc: '钥匙扣是一条编织琥珀色短挂绳，挂着一个蓝色圆形门禁扣和三把银色钥匙。',
        images: pickImg('item_05_keys.jpg'),
        contact: '13912344820',
        contactPublic: false,
        reward: '万分感谢，当面致谢',
        storagePlace: '',
        verifyTip: '',
        status: 'open',
        ownerId: 'user_chen_20240002',
        ownerName: '陈同学',
        claimedBy: '',
        views: 19,
        claimCount: 0,
        closedAt: null,
        createdAt: now - 28 * hour,
        updatedAt: now - 28 * hour
      },
      {
        _id: 'seed_item_05',
        title: '白色 AirPods Pro 二代充电仓（透明壳）',
        type: 'lost',
        categoryId: 'cat_digital',
        happenTime: now - 2 * day,
        place: '实验楼 C 栋 402 机房后排',
        desc: '耳机盒套着透明软硅胶壳，右下角有一点轻微划痕，左耳耳机在盒内。',
        images: [],
        contact: '13812346201',
        contactPublic: true,
        reward: '感谢红包 30 元',
        storagePlace: '',
        verifyTip: '',
        status: 'claimed',
        ownerId: 'user_lin_20240001',
        ownerName: '林同学',
        claimedBy: 'user_chen_20240002',
        views: 64,
        claimCount: 1,
        closedAt: null,
        createdAt: now - 2 * day,
        updatedAt: now - 8 * hour
      },
      {
        _id: 'seed_item_06',
        title: '深棕色短款折叠皮钱包',
        type: 'lost',
        categoryId: 'cat_wallet',
        happenTime: now - 4 * day,
        place: '校内超市收银台旁储物柜',
        desc: '里面有少量零钱、健身房次卡和两张电影票根，没有贵重证件但钱包很有纪念意义。',
        images: [],
        contact: '13912344820',
        contactPublic: true,
        reward: '请吃一顿饭致谢',
        storagePlace: '',
        verifyTip: '',
        status: 'open',
        ownerId: 'user_chen_20240002',
        ownerName: '陈同学',
        claimedBy: '',
        views: 31,
        claimCount: 0,
        closedAt: null,
        createdAt: now - 4 * day,
        updatedAt: now - 4 * day
      },
      {
        _id: 'seed_item_07',
        title: '藏青色连帽卫衣（L 码）',
        type: 'lost',
        categoryId: 'cat_clothes',
        happenTime: now - 5 * day,
        place: '体育馆羽毛球场 4 号场地长椅',
        desc: '打完球忘在场边休息长椅上，袖口有白色刺绣小字母标志。',
        images: [],
        contact: '13812346201',
        contactPublic: false,
        reward: '',
        storagePlace: '',
        verifyTip: '',
        status: 'open',
        ownerId: 'user_lin_20240001',
        ownerName: '林同学',
        claimedBy: '',
        views: 15,
        claimCount: 0,
        closedAt: null,
        createdAt: now - 5 * day,
        updatedAt: now - 5 * day
      },
      {
        _id: 'seed_item_08',
        title: '黑色 Type-C 扩展坞（6 合 1）',
        type: 'lost',
        categoryId: 'cat_other',
        happenTime: now - 6 * day,
        place: '信息学院 201 研讨室讲台',
        desc: '汇报答辩完拔电脑时落在投影仪连接线旁边，金属灰外壳。',
        images: [],
        contact: '13912344820',
        contactPublic: true,
        reward: '找回请喝奶茶',
        storagePlace: '',
        verifyTip: '',
        status: 'closed',
        ownerId: 'user_chen_20240002',
        ownerName: '陈同学',
        claimedBy: 'user_lin_20240001',
        views: 22,
        claimCount: 0,
        closedAt: now - 2 * day,
        createdAt: now - 6 * day,
        updatedAt: now - 2 * day
      },

      // --- 招领（8 条）---
      {
        _id: 'seed_item_09',
        title: '银蓝色校园一卡通（带磨砂小猫卡套）',
        type: 'found',
        categoryId: 'cat_card',
        happenTime: now - 5 * hour,
        place: '第一食堂二楼扶梯口',
        desc: '上午在扶梯口地面拾获，卡套为半透明磨砂材质，背面贴着一张可爱小猫贴纸，带编织挂绳。',
        images: pickImg('item_02_card.jpg'),
        contact: '13812346201',
        contactPublic: false,
        reward: '',
        storagePlace: '一食堂一楼失物招领箱',
        verifyTip: '请提交线索核对本人姓名及学号后四位',
        status: 'open',
        ownerId: 'user_lin_20240001',
        ownerName: '林同学',
        claimedBy: '',
        views: 28,
        claimCount: 0,
        closedAt: null,
        createdAt: now - 4 * hour,
        updatedAt: now - 4 * hour
      },
      {
        _id: 'seed_item_10',
        title: '蓝色天堂折叠伞（白色雏菊图案）',
        type: 'found',
        categoryId: 'cat_daily',
        happenTime: now - 2 * day,
        place: '教学楼 B 栋 204 阶梯教室后排',
        desc: '高数课后发现遗落在最后一排靠窗座位，伞柄挂着一根硅胶挂绳。',
        images: pickImg('item_03_umbrella.jpg'),
        contact: '13812346201',
        contactPublic: true,
        reward: '',
        storagePlace: '本人暂存（南区宿舍楼下可交接）',
        verifyTip: '请说出伞柄挂绳的颜色与刻字字母',
        status: 'claimed',
        ownerId: 'user_lin_20240001',
        ownerName: '林同学',
        claimedBy: 'user_chen_20240002',
        views: 37,
        claimCount: 1,
        closedAt: null,
        createdAt: now - 2 * day,
        updatedAt: now - 6 * hour
      },
      {
        _id: 'seed_item_11',
        title: '三把宿舍钥匙与蓝色圆形门禁扣',
        type: 'found',
        categoryId: 'cat_key',
        happenTime: now - 12 * hour,
        place: '综合教学楼三楼西侧饮水机旁',
        desc: '接水时看到放在台面上的钥匙串，带着一条琥珀色编织绳，已交至楼管阿姨处登记。',
        images: pickImg('item_05_keys.jpg'),
        contact: '13912344820',
        contactPublic: true,
        reward: '',
        storagePlace: '综合教学楼一楼物业值班室',
        verifyTip: '请核对钥匙数量及挂绳颜色',
        status: 'open',
        ownerId: 'user_chen_20240002',
        ownerName: '陈同学',
        claimedBy: '',
        views: 24,
        claimCount: 0,
        closedAt: null,
        createdAt: now - 11 * hour,
        updatedAt: now - 11 * hour
      },
      {
        _id: 'seed_item_12',
        title: '米白色不锈钢保温杯（带贴纸）',
        type: 'found',
        categoryId: 'cat_daily',
        happenTime: now - 20 * hour,
        place: '图书馆四楼考研自习区窗台',
        desc: '昨晚闭馆前发现还留在窗台，外观完好无磕碰，已放在四楼服务台。',
        images: pickImg('item_04_cup.jpg'),
        contact: '13912344820',
        contactPublic: true,
        reward: '',
        storagePlace: '图书馆四楼前台失物暂存架',
        verifyTip: '请说明杯身贴纸图案内容',
        status: 'open',
        ownerId: 'user_chen_20240002',
        ownerName: '陈同学',
        claimedBy: '',
        views: 17,
        claimCount: 0,
        closedAt: null,
        createdAt: now - 19 * hour,
        updatedAt: now - 19 * hour
      },
      {
        _id: 'seed_item_13',
        title: '高等数学/线性代数教材与活页笔记',
        type: 'found',
        categoryId: 'cat_book',
        happenTime: now - 36 * hour,
        place: '图书馆二楼咖啡角卡座',
        desc: '连同一支黑色中性笔落在沙发角，笔记写得非常工整，失主快联系领取！',
        images: pickImg('item_06_book.jpg'),
        contact: '13812346201',
        contactPublic: true,
        reward: '',
        storagePlace: '图书馆一楼总服务台',
        verifyTip: '请说出笔记第一页标题',
        status: 'open',
        ownerId: 'user_lin_20240001',
        ownerName: '林同学',
        claimedBy: '',
        views: 33,
        claimCount: 0,
        closedAt: null,
        createdAt: now - 35 * hour,
        updatedAt: now - 35 * hour
      },
      {
        _id: 'seed_item_14',
        title: '银框防蓝光眼镜（含黑色硬壳眼镜盒）',
        type: 'found',
        categoryId: 'cat_clothes',
        happenTime: now - 3 * day,
        place: '大礼堂前排右侧 5 排座位',
        desc: '讲座结束后在座椅下方捡到，眼镜布也在盒内，镜片完好。',
        images: [],
        contact: '13912344820',
        contactPublic: false,
        reward: '',
        storagePlace: '大礼堂门卫值班室',
        verifyTip: '请说明眼镜布颜色',
        status: 'open',
        ownerId: 'user_chen_20240002',
        ownerName: '陈同学',
        claimedBy: '',
        views: 21,
        claimCount: 0,
        closedAt: null,
        createdAt: now - 3 * day,
        updatedAt: now - 3 * day
      },
      {
        _id: 'seed_item_15',
        title: '黑色卡片包（内含地铁卡与门禁卡）',
        type: 'found',
        categoryId: 'cat_wallet',
        happenTime: now - 4 * day,
        place: '校车北门候车亭长椅',
        desc: '等校车时捡到，黑色荔枝纹卡包，里面有地铁卡和一张门禁卡。',
        images: [],
        contact: '13812346201',
        contactPublic: true,
        reward: '',
        storagePlace: '北门保卫处值班窗口',
        verifyTip: '请说明地铁卡卡面图案',
        status: 'open',
        ownerId: 'user_lin_20240001',
        ownerName: '林同学',
        claimedBy: '',
        views: 26,
        claimCount: 0,
        closedAt: null,
        createdAt: now - 4 * day,
        updatedAt: now - 4 * day
      },
      {
        _id: 'seed_item_16',
        title: 'U 盘 64G（银色金属旋转款）',
        type: 'found',
        categoryId: 'cat_other',
        happenTime: now - 5 * day,
        place: '计算中心 306 实验室 12 号机位',
        desc: '下课发现插在机箱前置接口上忘拔了，已交给实验室老师保管并已归还失主。',
        images: [],
        contact: '13912344820',
        contactPublic: true,
        reward: '',
        storagePlace: '计算中心 306 教师讲台',
        verifyTip: '请说明盘内课程文件夹名称',
        status: 'closed',
        ownerId: 'user_chen_20240002',
        ownerName: '陈同学',
        claimedBy: 'user_lin_20240001',
        views: 39,
        claimCount: 0,
        closedAt: now - 2 * day,
        createdAt: now - 5 * day,
        updatedAt: now - 2 * day
      }
    ]

    let itemInserted = 0
    for (const item of seedItems) {
      const exists = await itemCol.doc(item._id).get()
      if (!exists.data || exists.data.length === 0) {
        await itemCol.add(item)
        itemInserted++
      }
    }

    // 6. 写入 3 条示例线索（用于验证详情页脱敏展示与认领闭环）
    const claimCol = db.collection('claims')
    const seedClaims = [
      {
        _id: 'seed_claim_01',
        itemId: 'seed_item_10',
        userId: 'user_chen_20240002',
        name: '陈同学',
        phone: '13912344820',
        clue: '伞柄挂绳是我挂的紫色硅胶绳，上面刻着字母 C，请问今天下午方便在 B 栋楼下核对领取吗？',
        evidence: [],
        claimType: 'claim',
        result: 'pending',
        createdAt: now - 6 * hour
      },
      {
        _id: 'seed_claim_02',
        itemId: 'seed_item_01',
        userId: 'user_chen_20240002',
        name: '陈同学',
        phone: '13912344820',
        clue: '昨晚 19 点左右在图书馆三楼东区还看到有管理员把一个黑色耳机盒收去三楼服务台登记了，可以去问问！',
        evidence: [],
        claimType: 'clue',
        result: 'pending',
        createdAt: now - 10 * hour
      },
      {
        _id: 'seed_claim_03',
        itemId: 'seed_item_05',
        userId: 'user_chen_20240002',
        name: '陈同学',
        phone: '13912344820',
        clue: '在 402 机房 28 号桌抽屉里捡到了，确实是透明壳且右下角有划痕，已交到我这里保管。',
        evidence: [],
        claimType: 'claim',
        result: 'pending',
        createdAt: now - 8 * hour
      }
    ]

    let claimInserted = 0
    for (const cl of seedClaims) {
      const exists = await claimCol.doc(cl._id).get()
      if (!exists.data || exists.data.length === 0) {
        await claimCol.add(cl)
        claimInserted++
      }
    }

    return ok(
      {
        catInserted,
        userInserted,
        itemInserted,
        claimInserted,
        uploadedSamples: Object.keys(uploadedFileIDs).length
      },
      '拾光云端种子数据初始化完成！'
    )
  } catch (err) {
    console.error('[init-seed] error:', err)
    return fail(500, '种子数据初始化失败：' + (err.message || '未知错误'))
  }
}
