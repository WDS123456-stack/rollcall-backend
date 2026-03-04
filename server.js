const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

// 连接MongoDB数据库（稍后在Render上创建）
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/rollcall';
mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ 数据库连接成功'))
  .catch(err => console.error('❌ 数据库连接失败', err));

// 创建数据表的“模板”（Schema）
const UserSchema = new mongoose.Schema({
  username: { type: String, unique: true },
  password: String,
  role: { type: String, default: 'user' },
  modulePermissions: { type: Object, default: {} }
});

const UserDataSchema = new mongoose.Schema({
  username: { type: String, unique: true },
  classes: { type: Object, default: {} },
  callHistory: { type: Array, default: [] }
});

const User = mongoose.model('User', UserSchema);
const UserData = mongoose.model('UserData', UserDataSchema);

// --- API 路由定义（前端会来调用这些接口）---

// 1. 登录接口
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const user = await User.findOne({ username });
  
  if (user && bcrypt.compareSync(password, user.password)) {
    const token = jwt.sign(
      { username: user.username, role: user.role },
      'your-secret-key'  // 实际应用中应该用环境变量
    );
    res.json({ 
      success: true, 
      token,
      role: user.role,
      modulePermissions: user.modulePermissions,
      username: user.username
    });
  } else {
    res.json({ success: false, message: '用户名或密码错误' });
  }
});

// 2. 获取用户数据（班级、历史）
app.get('/api/user/:username/data', async (req, res) => {
  const data = await UserData.findOne({ username: req.params.username });
  res.json(data || { classes: {}, callHistory: [] });
});

// 3. 保存用户数据
app.put('/api/user/:username/data', async (req, res) => {
  await UserData.findOneAndUpdate(
    { username: req.params.username },
    { classes: req.body.classes, callHistory: req.body.callHistory },
    { upsert: true }
  );
  res.json({ success: true });
});

// 初始化默认管理员账号（第一次运行时执行）
async function initAdmin() {
  const adminExists = await User.findOne({ username: '邪恶阿宽' });
  if (!adminExists) {
    const hashedPassword = bcrypt.hashSync('SSYYLK', 10);
    await User.create({
      username: '邪恶阿宽',
      password: hashedPassword,
      role: 'admin'
    });
    await User.create({
      username: '大好人阿玉',
      password: hashedPassword,
      role: 'user'
    });
    console.log('✅ 默认管理员账号已创建');
  }
}
initAdmin();

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 后端服务运行在端口 ${PORT}`);
});