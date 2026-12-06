// 《大学人生模拟器》云端数据库逻辑
// 负责：连接 game.db + 初始化 users / saves 两张表
// 遵循项目规则：不引入第三方框架级封装，只用 sqlite3 驱动

const sqlite3 = require('sqlite3');
const path = require('path');

// 数据库文件固定放在 server 目录下
const DB_PATH = path.join(__dirname, 'game.db');

// 开启 verbose 可以在控制台看到实际执行的 SQL（调试用，需要时取消注释）
// sqlite3.verbose();
const db = new sqlite3.Database(DB_PATH, function (err) {
  if (err) {
    console.error('[db] 数据库连接失败：', err.message);
    process.exit(1);
  }
  console.log('[db] 已连接数据库：' + DB_PATH);
});

db.serialize(function () {
  // 用户表：账号唯一，密码存 bcrypt 哈希，best_speedrun_time 记录历史最好全图鉴竞速用时（毫秒）
  db.run(
    'CREATE TABLE IF NOT EXISTS users (' +
    '  id INTEGER PRIMARY KEY AUTOINCREMENT,' +
    '  username TEXT UNIQUE NOT NULL,' +
    '  password TEXT NOT NULL,' +
    '  best_speedrun_time INTEGER DEFAULT NULL' +
    ')'
  );

  // 存档表：一个玩家最多 10 个存档（由接口层限制）
  // game_state 存游戏六维属性/剧情进度的 JSON 字符串
  // start_time 为创建存档的服务器时间戳（毫秒），作为竞速计时起点
  // is_completed 1 表示已集齐全图鉴；total_duration 为集齐时总耗时（毫秒）
  db.run(
    'CREATE TABLE IF NOT EXISTS saves (' +
    '  id INTEGER PRIMARY KEY AUTOINCREMENT,' +
    '  user_id INTEGER NOT NULL,' +
    '  character_name TEXT NOT NULL,' +
    '  game_state TEXT,' +
    '  start_time INTEGER NOT NULL,' +
    '  is_completed INTEGER DEFAULT 0,' +
    '  total_duration INTEGER DEFAULT 0,' +
    '  FOREIGN KEY(user_id) REFERENCES users(id)' +
    ')'
  );
});

module.exports = db;
