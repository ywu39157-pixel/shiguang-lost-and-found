'use strict'

const { requireAuth, isValidCloudFileID, ok, fail } = require('shiguang-auth')

const db = uniCloud.database()
const itemsCol = db.collection('items')

exports.main = async (event = {}) => {
  try {
    // 1. 云端 JWT 验签，绝不信任客户端直接传来的 ownerId
    const { user, error } = requireAuth(event)
    if (error) return error

    const mode = event.mode === 'edit' ? 'edit' : 'create'
    const id = String(event.id || '').trim()
    const type = event.type === 'found' ? 'found' : (event.type === 'lost' ? 'lost' : '')
    const title = String(event.title || '').trim()
    const categoryId = String(event.categoryId || '').trim()
    const happenTime = Number(event.happenTime)
    const place = String(event.place || '').trim()
    const desc = String(event.desc || '').trim()
    const contact = String(event.contact || '').trim()
    const contactPublic = event.contactPublic !== false
    const images = Array.isArray(event.images) ? event.images.filter(Boolean) : []

    // 寻物/招领差异字段：按类型只保留对应专属字段，另一侧强制清空防脏数据
    const reward = type === 'lost' ? String(event.reward || '').trim() : ''
    const storagePlace = type === 'found' ? String(event.storagePlace || '').trim() : ''
    const verifyTip = type === 'found' ? String(event.verifyTip || '').trim() : ''

    // 2. 云端二次校验
    if (!type) return fail(400, '请选择信息类型（寻物或招领）')
    if (title.length < 2 || title.length > 30) return fail(400, '物品名称需在 2~30 字之间')
    if (!categoryId) return fail(400, '请选择物品分类')
    if (!happenTime || Number.isNaN(happenTime)) return fail(400, '请选择有效的时间')
    if (happenTime > Date.now() + 60 * 1000) return fail(400, '发生时间不得晚于当前时间')
    if (place.length < 2 || place.length > 50) return fail(400, '地点描述需在 2~50 字之间')
    if (desc.length < 5 || desc.length > 300) return fail(400, '详细描述需在 5~300 字之间')
    if (!/^1\d{10}$/.test(contact) && !/^[A-Za-z0-9_-]{5,25}$/.test(contact)) {
      return fail(400, '联系方式请填写 11 位手机号或合法微信号')
    }
    if (type === 'found' && (storagePlace.length < 2 || storagePlace.length > 50)) {
      return fail(400, '招领信息请填写当前存放位置（2~50 字）')
    }
    if (images.length > 6) return fail(400, '最多上传 6 张图片')
    for (const fid of images) {
      if (!isValidCloudFileID(fid)) {
        return fail(400, '图片仅允许保存云存储 fileID，禁止提交本地路径或 base64')
      }
    }

    const now = Date.now()

    // 3. 新增模式：强制由云端初始化 status = 'open'
    if (mode === 'create') {
      const addRes = await itemsCol.add({
        title,
        type,
        categoryId,
        happenTime,
        place,
        desc,
        images,
        contact,
        contactPublic,
        reward,
        storagePlace,
        verifyTip,
        status: 'open',
        ownerId: user.uid,
        ownerName: user.nickname,
        claimedBy: '',
        views: 0,
        claimCount: 0,
        closedAt: null,
        createdAt: now,
        updatedAt: now
      })
      return ok({ id: addRes.id }, '发布成功')
    }

    // 4. 编辑模式：严格校验存在性与归属（非本人返回 403），禁止覆盖 status/views/claimCount
    if (!id) return fail(400, '缺少待编辑物品 ID')
    const existingRes = await itemsCol.doc(id).get()
    const existing = existingRes.data && existingRes.data[0]
    if (!existing) return fail(404, '该物品不存在')
    if (existing.ownerId !== user.uid) {
      return fail(403, '无权编辑他人发布的信息')
    }

    await itemsCol.doc(id).update({
      title,
      type,
      categoryId,
      happenTime,
      place,
      desc,
      images,
      contact,
      contactPublic,
      reward,
      storagePlace,
      verifyTip,
      updatedAt: now
    })
    return ok({ id }, '修改已保存')
  } catch (err) {
    console.error('[publish-item] error:', err)
    return fail(500, '保存失败，请稍后重试')
  }
}
