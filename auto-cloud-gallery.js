// 《大学人生模拟器》云端全图鉴自动通关脚本
// ============================================================
// 运行方式：node auto-cloud-gallery.js（需先启动后端 node server/index.js，Node ≥ 18）
//
// 这个脚本做什么：
//   1. 注册/登录云端账号（默认：薛之谦 / 薛之谦）
//   2. 创建角色存档「薛之谦」→ 服务器记录计时起点（防作弊，客户端时间不参与）
//   3. 复用 auto-gallery.js 的十局策略打法，以"真实游玩"模拟跑完 10 局，
//      每局结束把游戏状态同步到服务器（与浏览器玩家的存档上报行为一致）
//   4. 集齐 17 结局后上报 is_all_endings_unlocked=true → 服务器结算用时并更新最佳成绩
//   5. 拉取全服排行榜，确认记录已留下
//
// 说明：脚本只做"选择"（剧情选项 / 行动分配 / 随机事件抉择），不改任何数值；
//   排行榜用时 = 服务器时间差（从创建存档到首次集齐上报的真实墙钟时间）。
// ============================================================

'use strict';

const gallery = require('./auto-gallery.js');

const CONFIG = gallery.game.CONFIG;
const API_BASE = CONFIG.API_BASE;
const USERNAME = '薛之谦';
const PASSWORD = '薛之谦';
const CHARACTER_NAME = '薛之谦';

// 统一的后端请求封装：返回 { ok, status, data }
async function api(path, options) {
  const res = await fetch(API_BASE + path, Object.assign({
    method: 'GET',
    headers: { 'Content-Type': 'application/json' }
  }, options || {}));
  let data = null;
  try { data = await res.json(); } catch (e) { /* 非 JSON 响应 */ }
  return { ok: res.ok, status: res.status, data: data };
}

// 同步一局结束后的游戏状态到云端存档（is_all_endings_unlocked 与浏览器端 syncCloudSave 同规则）
async function syncSave(saveId, unlockedCount) {
  return api('/api/saves/update', {
    method: 'POST',
    body: JSON.stringify({
      saveId: saveId,
      userId: gallery.userId, // 归属校验：后端按 id + user_id 双条件防越权
      game_state: JSON.stringify(gallery.gameState),
      is_all_endings_unlocked: unlockedCount >= gallery.game.ENDINGS.length
    })
  });
}

async function main() {
  // 1. 注册（账号已存在时直接继续登录）
  const reg = await api('/api/register', {
    method: 'POST',
    body: JSON.stringify({ username: USERNAME, password: PASSWORD })
  });
  if (reg.ok) {
    console.log('① 注册成功：' + USERNAME + '（userId = ' + reg.data.userId + '）');
  } else {
    console.log('① 注册跳过（' + (reg.data && reg.data.message) + '），继续登录');
  }

  // 2. 登录
  const login = await api('/api/login', {
    method: 'POST',
    body: JSON.stringify({ username: USERNAME, password: PASSWORD })
  });
  if (!login.ok || !login.data.success) {
    throw new Error('登录失败：' + JSON.stringify(login.data));
  }
  const userId = login.data.userId;
  gallery.userId = userId; // 供 syncSave 上报归属（后端 id + user_id 双重校验）
  console.log('② 登录成功：userId = ' + userId);

  // 3. 创建角色存档（服务器此刻记录计时起点）
  const created = await api('/api/saves', {
    method: 'POST',
    body: JSON.stringify({ userId: userId, character_name: CHARACTER_NAME })
  });
  if (!created.ok || !created.data.success) {
    throw new Error('创建存档失败：' + JSON.stringify(created.data));
  }
  const saveId = created.data.saveId;
  console.log('③ 角色存档已创建：「' + CHARACTER_NAME + '」 saveId = ' + saveId + '，服务器计时开始');

  // 4. 十局真实游玩模拟（每局结束同步一次，与浏览器玩家行为一致）
  let settleInfo = null; // 服务器结算信息（第 10 局同步时触发）
  for (let i = 0; i < gallery.RUNS.length; i++) {
    const run = gallery.RUNS[i];
    const r = gallery.playRun(run);
    const unlocked = gallery.game.getUnlockedEndings().length;
    const sync = await syncSave(saveId, unlocked);
    if (!sync.ok) throw new Error('第 ' + (i + 1) + ' 局云同步失败：' + JSON.stringify(sync.data));
    if (sync.data.is_completed) settleInfo = sync.data;
    console.log('④ 第 ' + (i + 1) + '/' + gallery.RUNS.length + ' 局 · ' + run.title +
      ' → 主结局【' + run.expect[0] + '】本局新收 ' + r.fresh.length +
      ' 个，图鉴 ' + r.total + '/' + gallery.game.ENDINGS.length + '，云同步 OK');
  }

  // 5. 最终核对：确认 17/17 后再补一次集齐上报（若第 10 局已结算，这次是幂等重复上报）
  const unlocked = gallery.game.getUnlockedEndings();
  const missing = gallery.game.ENDINGS.filter(function (e) { return unlocked.indexOf(e.name) < 0; });
  if (missing.length > 0) {
    throw new Error('图鉴未集齐，还差：' + missing.map(function (e) { return e.name; }).join('、'));
  }
  const final = await syncSave(saveId, unlocked.length);
  if (!final.ok) throw new Error('集齐上报失败：' + JSON.stringify(final.data));
  const settle = (final.data && final.data.is_completed) ? final.data : settleInfo;
  if (!settle) throw new Error('服务器未结算竞速用时');
  console.log('⑤ 全图鉴 17/17 达成！服务器结算用时：' + settle.total_duration + 'ms' +
    (settle.new_record ? '（刷新个人最佳 ' + settle.new_record.best_speedrun_time + 'ms）' : ''));

  // 6. 排行榜验证
  const board = await api('/api/leaderboard');
  if (!board.ok || !board.data.success) throw new Error('拉取排行榜失败');
  console.log('\n============ 全服排行榜 · 全图鉴竞速 ============');
  (board.data.leaderboard || []).forEach(function (row, i) {
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '  ';
    console.log('  ' + medal + ' 第' + (i + 1) + '名  ' + row.username +
      ' · 角色「' + row.character_name + '」 · 用时 ' + row.best_time + 'ms');
  });
}

main().then(function () {
  console.log('\n🎉 完成：账号「薛之谦」的角色「薛之谦」已在全服排行榜留下全图鉴竞速记录。');
}).catch(function (err) {
  console.error('✘ ' + err.message);
  process.exitCode = 1;
});
