// 《大学人生模拟器》云端后端服务
// 功能：注册/登录 + 云端存档（每人上限10个）+ 全图鉴竞速计时（服务器端防作弊）+ 排行榜
// 计时原则：起点与终点都用服务器 Date.now()，客户端只上报"是否集齐"，无法伪造用时

const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const db = require('./db');

const app = express();
const PORT = 3000;

// 密码规则：6~30 位、只允许数字和字母（与前端 config.js PASSWORD_RULE 保持一致，改动需两边同步）
const PASSWORD_PATTERN = /^[A-Za-z0-9]+$/;
const PASSWORD_MIN = 6;
const PASSWORD_MAX = 30;

app.use(cors());               // 允许前端跨域访问
app.use(express.json());       // 解析 JSON 请求体

// 把 sqlite3 的回调包成 Promise，避免回调地狱
// 注意：sqlite3 驱动的自增 ID 与影响行数在回调 this 上（this.lastID / this.changes）
function run(sql, params) {
  return new Promise(function (resolve, reject) {
    db.run(sql, params, function (err) {
      if (err) reject(err); else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}
function get(sql, params) {
  return new Promise(function (resolve, reject) {
    db.get(sql, params, function (err, row) {
      if (err) reject(err); else resolve(row);
    });
  });
}
function all(sql, params) {
  return new Promise(function (resolve, reject) {
    db.all(sql, params, function (err, rows) {
      if (err) reject(err); else resolve(rows);
    });
  });
}

// ============ 1. 注册 ============
app.post('/api/register', async function (req, res) {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ success: false, message: '用户名和密码不能为空' });
    }

    const existed = await get('SELECT id FROM users WHERE username = ?', [username]);
    if (existed) {
      return res.status(400).json({ success: false, message: '用户名已存在' });
    }

    // 密码规则校验：6~30 位、只含数字和字母
    const pwd = String(password);
    if (pwd.length < PASSWORD_MIN || pwd.length > PASSWORD_MAX || !PASSWORD_PATTERN.test(pwd)) {
      return res.status(400).json({ success: false, message: '密码须为 6~30 位、只含数字和字母' });
    }

    // bcryptjs 加密（10 轮 salt）
    const hash = bcrypt.hashSync(String(password), 10);
    const result = await run('INSERT INTO users (username, password) VALUES (?, ?)', [username, hash]);

    res.json({ success: true, userId: result.lastID, username: username });
  } catch (err) {
    console.error('[register]', err.message);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// ============ 2. 登录 ============
app.post('/api/login', async function (req, res) {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ success: false, message: '用户名和密码不能为空' });
    }

    const user = await get('SELECT * FROM users WHERE username = ?', [username]);
    if (!user) {
      return res.status(400).json({ success: false, message: '用户名或密码错误' });
    }

    // bcryptjs 校验密码哈希
    if (!bcrypt.compareSync(String(password), user.password)) {
      return res.status(400).json({ success: false, message: '用户名或密码错误' });
    }

    res.json({ success: true, userId: user.id, username: user.username });
  } catch (err) {
    console.error('[login]', err.message);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// ============ 3. 查询某玩家的存档列表（只返回基本信息，不带游戏状态 JSON） ============
app.get('/api/saves/:userId', async function (req, res) {
  try {
    const userId = parseInt(req.params.userId, 10);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ success: false, message: 'userId 不合法' });
    }

    const rows = await all(
      'SELECT id, character_name, is_completed FROM saves WHERE user_id = ? ORDER BY id DESC LIMIT 10',
      [userId]
    );

    res.json({ success: true, saves: rows });
  } catch (err) {
    console.error('[saves:list]', err.message);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// ============ 3.1 单个存档详情（进入存档时拉取 game_state 恢复属性） ============
app.get('/api/saves/:userId/:saveId', async function (req, res) {
  try {
    const userId = parseInt(req.params.userId, 10);
    const saveId = parseInt(req.params.saveId, 10);
    if (!Number.isInteger(userId) || !Number.isInteger(saveId)) {
      return res.status(400).json({ success: false, message: '参数不合法' });
    }

    const save = await get('SELECT id, character_name, game_state, start_time, is_completed FROM saves WHERE id = ? AND user_id = ?', [saveId, userId]);
    if (!save) {
      return res.status(404).json({ success: false, message: '存档不存在' });
    }

    res.json({ success: true, save: save });
  } catch (err) {
    console.error('[saves:detail]', err.message);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// ============ 4. 创建存档（每人最多 10 个，start_time 记录服务器时间） ============
app.post('/api/saves', async function (req, res) {
  try {
    const { userId, character_name } = req.body || {};
    if (!Number.isInteger(userId) || userId <= 0 || !character_name) {
      return res.status(400).json({ success: false, message: 'userId 和 character_name 不能为空' });
    }

    const user = await get('SELECT id FROM users WHERE id = ?', [userId]);
    if (!user) {
      return res.status(400).json({ success: false, message: '用户不存在' });
    }

    const countRow = await get('SELECT COUNT(*) AS cnt FROM saves WHERE user_id = ?', [userId]);
    if (countRow.cnt >= 10) {
      return res.status(400).json({ success: false, message: '最多只能创建10个存档' });
    }

    // 关键：计时起点 = 服务器当前时间，客户端传的时间一律不信任
    const startTime = Date.now();
    const result = await run(
      'INSERT INTO saves (user_id, character_name, game_state, start_time, is_completed, total_duration) ' +
      'VALUES (?, ?, ?, ?, 0, 0)',
      [userId, character_name, '{}', startTime]
    );

    res.json({
      success: true,
      saveId: result.lastID,
      character_name: character_name,
      start_time: startTime
    });
  } catch (err) {
    console.error('[saves:create]', err.message);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// ============ 5. 更新存档（含集齐判定 + 最佳成绩更新，服务器端计时防作弊） ============
app.post('/api/saves/update', async function (req, res) {
  try {
    const { saveId, userId, game_state, is_all_endings_unlocked } = req.body || {};
    if (!Number.isInteger(saveId) || saveId <= 0) {
      return res.status(400).json({ success: false, message: 'saveId 不合法' });
    }
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ success: false, message: 'userId 不合法' });
    }

    // 双重校验：存档必须同时匹配 id 与归属用户，防止越权修改他人存档
    const save = await get('SELECT * FROM saves WHERE id = ? AND user_id = ?', [saveId, userId]);
    if (!save) {
      return res.status(403).json({ success: false, message: '存档不存在或无权访问' });
    }

    // 常规更新：写入游戏状态 JSON
    await run('UPDATE saves SET game_state = ? WHERE id = ?', [
      typeof game_state === 'string' ? game_state : JSON.stringify(game_state || {}),
      saveId
    ]);

    // 核心计时逻辑：首次集齐全图鉴时才结算用时（之后重复上报不再改成绩）
    let newRecord = null;
    if (is_all_endings_unlocked === true && save.is_completed === 0) {
      const totalDuration = Date.now() - save.start_time;

      await run('UPDATE saves SET is_completed = 1, total_duration = ? WHERE id = ?', [
        totalDuration, saveId
      ]);
      console.log('[speedrun] 用户 ' + save.user_id + ' 的存档「' + save.character_name +
        '」首次集齐全图鉴，用时 ' + totalDuration + 'ms');

      // 更新用户最佳成绩：为空或本次更快才写入
      const user = await get('SELECT id, best_speedrun_time FROM users WHERE id = ?', [save.user_id]);
      if (user && (user.best_speedrun_time === null || totalDuration < user.best_speedrun_time)) {
        await run('UPDATE users SET best_speedrun_time = ? WHERE id = ?', [totalDuration, user.id]);
        newRecord = { user_id: user.id, best_speedrun_time: totalDuration };
        console.log('[speedrun] 用户 ' + user.id + ' 刷新个人最佳：' + totalDuration + 'ms');
      }

      return res.json({
        success: true,
        is_completed: true,
        total_duration: totalDuration,
        new_record: newRecord
      });
    }

    res.json({ success: true });
  } catch (err) {
    console.error('[saves:update]', err.message);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// ============ 6. 排行榜（只看已集齐存档，按用户最佳成绩升序，每人只保留最快的一个存档） ============
app.get('/api/leaderboard', async function (req, res) {
  try {
    // 防刷榜门槛：机器/脚本可在数百毫秒内"真实"跑完全流程，低于该用时的成绩不计入榜单
    const SPEEDRUN_MIN_MS = 60000; // 1 分钟
    const rows = await all(
      'SELECT u.username, s.character_name, s.total_duration AS best_time ' +
      'FROM users u ' +
      'JOIN saves s ON s.user_id = u.id AND s.is_completed = 1 ' +
      'WHERE u.best_speedrun_time IS NOT NULL ' +
      'AND s.total_duration >= ? ' +
      'AND s.total_duration = (' +
      '  SELECT MIN(s2.total_duration) FROM saves s2 ' +
      '  WHERE s2.user_id = u.id AND s2.is_completed = 1 AND s2.total_duration >= ?' +
      ') ' +
      'ORDER BY u.best_speedrun_time ASC, u.id ASC',
      [SPEEDRUN_MIN_MS, SPEEDRUN_MIN_MS]
    );

    res.json({ success: true, leaderboard: rows });
  } catch (err) {
    console.error('[leaderboard]', err.message);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// ============ 7. 删除存档（归属校验防越权） ============
app.post('/api/saves/delete', async function (req, res) {
  try {
    const { userId, saveId } = req.body || {};
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ success: false, message: 'userId 不合法' });
    }
    if (!Number.isInteger(saveId) || saveId <= 0) {
      return res.status(400).json({ success: false, message: 'saveId 不合法' });
    }
    const result = await run('DELETE FROM saves WHERE id = ? AND user_id = ?', [saveId, userId]);
    if (result.changes === 0) {
      return res.status(403).json({ success: false, message: '存档不存在或无权删除' });
    }
    console.log('[saves:delete] 用户 ' + userId + ' 删除存档 #' + saveId);
    res.json({ success: true, deleted: saveId });
  } catch (err) {
    console.error('[saves:delete]', err.message);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// 健康检查
app.get('/api/health', function (req, res) {
  res.json({ success: true, message: 'server is running' });
});

app.listen(PORT, function () {
  console.log('《大学人生模拟器》云端服务已启动：http://localhost:' + PORT);
});
