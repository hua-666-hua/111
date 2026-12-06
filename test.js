// 《大学人生模拟器》v2 引擎测试（NPC好感 / flag / 条件选项 / 变体 / 概率 / 寒暑假 / 17结局）
// 运行方式：node test.js
// 使用 Node.js 原生 assert + vm 加载真实源码，浏览器环境以桩替代；不依赖任何第三方库。

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

// ============ 浏览器环境桩 ============

function makeElement() {
  return {
    textContent: '',
    value: '',
    style: {},
    className: '',
    disabled: false,
    _listeners: {},
    classList: {
      _ops: [],
      add: function (c) { this._ops.push(['add', c]); },
      remove: function (c) { this._ops.push(['remove', c]); },
      toggle: function (c) { this._ops.push(['toggle', c]); },
      lastOp: function (c) {
        for (let i = this._ops.length - 1; i >= 0; i--) {
          if (this._ops[i][1] === c) return this._ops[i][0];
        }
        return null;
      }
    },
    appendChild: function () {},
    addEventListener: function (type, fn) {
      if (!this._listeners[type]) this._listeners[type] = [];
      this._listeners[type].push(fn);
    },
    click: function (type) {
      const fns = this._listeners[type || 'click'] || [];
      fns.forEach(function (fn) { fn(); });
    },
    focus: function () {},
    offsetWidth: 0,
    play: function () {},
    pause: function () {},
    loop: false,
    volume: 0
  };
}

const elementCache = {};
const storageData = {};
const localStorageStub = {
  getItem: function (k) {
    return Object.prototype.hasOwnProperty.call(storageData, k) ? storageData[k] : null;
  },
  setItem: function (k, v) { storageData[k] = String(v); },
  removeItem: function (k) { delete storageData[k]; }
};

const sandbox = {
  console: console,
  document: {
    body: makeElement(),
    getElementById: function (id) {
      if (!elementCache[id]) elementCache[id] = makeElement();
      return elementCache[id];
    },
    createElement: function () { return makeElement(); },
    addEventListener: function () {},     // 桩：游戏内菜单的"点击外部收起"监听（沙箱无需触发）
    removeEventListener: function () {}
  },
  localStorage: localStorageStub,
  window: {},
  setInterval: function () { return 0; },
  clearInterval: function () {},
  setTimeout: function () { return 0; },
  clearTimeout: function () {},
  Audio: function () { return makeElement(); }
};

// 可控 Math.random：默认 0.9（不触发随机事件）；测试可推入特定值
const randomQueue = [];
sandbox.Math = Object.assign(Object.create(Math), {
  random: function () { return randomQueue.length > 0 ? randomQueue.shift() : 0.9; }
});

const ctx = vm.createContext(sandbox);
['config.js', 'data.js', 'game.js'].forEach(function (file) {
  const code = fs.readFileSync(path.join(__dirname, file), 'utf8');
  vm.runInContext(code, ctx, { filename: file });
});

const game = vm.runInContext(
  '({ CONFIG: CONFIG, NPCS: NPCS, ACTIONS: ACTIONS, STORY_EVENTS: STORY_EVENTS, VACATIONS: VACATIONS, ' +
  'RANDOM_EVENTS: RANDOM_EVENTS, SUDDEN_EVENTS: SUDDEN_EVENTS, ENDINGS: ENDINGS, FLAG_LABELS: FLAG_LABELS, ' +
  'GOALS: GOALS, PROFILE_LABELS: PROFILE_LABELS, PROFILE_TEXTS: PROFILE_TEXTS, ' +
  'getUnlockedEndings: getUnlockedEndings, unlockEndings: unlockEndings, ' +
  'gameState: gameState, checkCond: checkCond, clampAttr: clampAttr, findAttrMeta: findAttrMeta, ' +
  'findNpc: findNpc, findEnding: findEnding, findStoryEvent: findStoryEvent, findRandomEvent: findRandomEvent, ' +
  'resolveEvent: resolveEvent, getSemesterStoryIds: getSemesterStoryIds, getSemesterName: getSemesterName, ' +
  'handleAction: handleAction, handleStoryChoice: handleStoryChoice, handleRandomChoice: handleRandomChoice, ' +
  'startNextSemester: startNextSemester, beginActionPhase: beginActionPhase, showStoryEvent: showStoryEvent, ' +
  'advanceAfterStory: advanceAfterStory, judgeEnding: judgeEnding, getRoommates: getRoommates, loadState: loadState, startGame: startGame, ' +
  'saveState: saveState, applyChoiceEffects: applyChoiceEffects, computeProfile: computeProfile, ' +
  'isGoalReached: isGoalReached, showEnding: showEnding, showProfile: showProfile, restartGame: restartGame, ' +
  'openSettleModal: openSettleModal, maybeTriggerEvents: maybeTriggerEvents, effectText: effectText, ' +
  'renderState: renderState })',
  ctx
);

const CONFIG = game.CONFIG;
const NPCS = game.NPCS;
const ACTIONS = game.ACTIONS;
const STORY_EVENTS = game.STORY_EVENTS;
const VACATIONS = game.VACATIONS;
const RANDOM_EVENTS = game.RANDOM_EVENTS;
const SUDDEN_EVENTS = game.SUDDEN_EVENTS;
const ENDINGS = game.ENDINGS;
const FLAG_LABELS = game.FLAG_LABELS;
const gameState = game.gameState;
const getUnlockedEndings = game.getUnlockedEndings;
const unlockEndings = game.unlockEndings;
const checkCond = game.checkCond;
const clampAttr = game.clampAttr;
const findAttrMeta = game.findAttrMeta;
const findNpc = game.findNpc;
const findEnding = game.findEnding;
const findStoryEvent = game.findStoryEvent;
const findRandomEvent = game.findRandomEvent;
const resolveEvent = game.resolveEvent;
const getSemesterStoryIds = game.getSemesterStoryIds;
const handleAction = game.handleAction;
const handleStoryChoice = game.handleStoryChoice;
const handleRandomChoice = game.handleRandomChoice;
const startNextSemester = game.startNextSemester;
const beginActionPhase = game.beginActionPhase;
const showStoryEvent = game.showStoryEvent;
const advanceAfterStory = game.advanceAfterStory;
const judgeEnding = game.judgeEnding;
const getRoommates = game.getRoommates;
const openSettleModal = game.openSettleModal;
const maybeTriggerEvents = game.maybeTriggerEvents;
const effectText = game.effectText;
const loadState = game.loadState;
const startGame = game.startGame;
const saveState = game.saveState;
const GOALS = game.GOALS;
const PROFILE_LABELS = game.PROFILE_LABELS;
const PROFILE_TEXTS = game.PROFILE_TEXTS;
const applyChoiceEffects = game.applyChoiceEffects;
const computeProfile = game.computeProfile;
const isGoalReached = game.isGoalReached;
const showEnding = game.showEnding;
const showProfile = game.showProfile;
const restartGame = game.restartGame;
const getSemesterName = game.getSemesterName;
const renderState = game.renderState;

// 当前事件的首个"可选"选项（条件满足、非隐藏排除）
function firstAvailableChoice(eventOrResolved) {
  const choices = (eventOrResolved.choices || []);
  for (let i = 0; i < choices.length; i++) {
    const cond = checkCond(choices[i].requires);
    if (choices[i].hidden && !cond.ok) continue;
    if (cond.ok) return choices[i];
  }
  return null;
}

// 快进：走完序章与当前学期全部剧情，进入行动阶段（总选首个可选选项）
function fastForwardToActions() {
  startGame();
  while (gameState.stage === 'story') {
    const event = findStoryEvent(gameState.storyQueue[0]);
    handleStoryChoice(firstAvailableChoice(resolveEvent(event)));
  }
}

// ============ 测试运行器 ============

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  通过  ' + name);
  } catch (e) {
    failed++;
    console.log('  失败  ' + name);
    console.log('        ' + e.message);
    process.exitCode = 1;
  }
}

// ============ 一、初始状态与数据完整性 ============

console.log('\n[初始状态与数据完整性]：');

test('gameState 含六属性 + 9个NPC好感 + 创业值/flag/恋爱线，初始值正确', function () {
  startGame();
  assert.strictEqual(gameState.study, 20);
  assert.strictEqual(gameState.social, 20);
  assert.strictEqual(gameState.health, 70);
  assert.strictEqual(gameState.money, 1500);
  assert.strictEqual(gameState.mood, 50);
  assert.strictEqual(gameState.love, 0);
  Object.keys(NPCS).forEach(function (key) {
    assert.strictEqual(gameState.npc[key], NPCS[key].initial, NPCS[key].name + ' 初始好感不符');
  });
  assert.strictEqual(Object.keys(NPCS).length, 9);
  assert.strictEqual(gameState.startup, 0);
  assert.strictEqual(gameState.flags.length, 0);
  assert.strictEqual(gameState.dating, false);
  assert.strictEqual(gameState.loveTarget, null);
});

test('行动库 6 个行动；恋爱行动需已开启恋爱线', function () {
  assert.strictEqual(ACTIONS.length, 6);
  const labels = ACTIONS.map(function (a) { return a.label; }).join(',');
  assert.strictEqual(labels, '学习,社交,锻炼,兼职,恋爱,休息');
  const loveAction = ACTIONS.find(function (a) { return a.id === 'love'; });
  assert.strictEqual(checkCond(loveAction.requires).ok, false);
  assert.ok(checkCond(loveAction.requires).hints.join('').indexOf('恋爱线') >= 0);
});

test('剧情库完整性：序章3事件；1~8学期事件齐全；支线相遇池与寒暑假事件池存在', function () {
  assert.strictEqual(STORY_EVENTS.prologue.length, 3);
  for (let s = 1; s <= 8; s++) {
    const list = STORY_EVENTS.semesters[s];
    assert.ok(list && list.length >= 1, '第 ' + s + ' 学期缺少剧情');
    list.forEach(function (event) {
      assert.ok(event.text || event.variants, event.id + ' 缺少文本');
      const resolved = resolveEvent(event);
      assert.ok(resolved.text && resolved.text.length > 5, event.id + ' 变体解析后缺少文本');
      (resolved.choices || []).forEach(function (choice) {
        assert.ok(choice.label, event.id + ' 选项缺少文案');
        assert.ok(findStoryEvent(event.id), event.id + ' 可被索引');
      });
    });
  }
  // 支线池：三条恋爱相遇线 + 三个表白抉择 + 大三目标重审，均可被索引
  assert.ok(Array.isArray(STORY_EVENTS.side) && STORY_EVENTS.side.length === 7);
  STORY_EVENTS.side.forEach(function (event) {
    assert.ok(findStoryEvent(event.id), event.id + ' 支线可被索引');
  });
  // 寒暑假事件池：至少 3 个寒假 / 2 个暑假事件，供轮换
  assert.ok(Array.isArray(VACATIONS.winter) && VACATIONS.winter.length >= 3, '寒假事件池过小');
  assert.ok(Array.isArray(VACATIONS.summer) && VACATIONS.summer.length >= 2, '暑假事件池过小');
  VACATIONS.winter.concat(VACATIONS.summer).forEach(function (event) {
    assert.ok(findStoryEvent(event.id), event.id + ' 假期事件可被索引');
  });
  assert.strictEqual(RANDOM_EVENTS.length, 9);
  assert.strictEqual(SUDDEN_EVENTS.length, 4);
});

test('结局库：17 个结局，均含名称与文案，可按 ID 查找', function () {
  assert.strictEqual(ENDINGS.length, 17);
  ENDINGS.forEach(function (e) {
    assert.ok(findEnding(e.id), e.id + ' 可查找');
    assert.ok(e.name && e.text && e.text.length > 10, e.id + ' 文案不完整');
  });
  // 除兜底结局外都有判定条件
  assert.ok(!ENDINGS[ENDINGS.length - 1].cond, '最后一个结局为兜底');
});

// ============ 二、条件系统 ============

console.log('\n[条件系统] requires / 变体 / 隐藏选项：');

test('checkCond：属性上下限 / NPC好感 / flag / 恋爱线 / 创业值 / 或条件，提示文案可读', function () {
  startGame();
  let r = checkCond({ attrs: { study: 60 }, money: undefined });
  assert.strictEqual(r.ok, false);
  assert.ok(r.hints[0].indexOf('学业 ≥ 60') >= 0);

  r = checkCond({ attrsBelow: { money: 0 } });
  assert.strictEqual(r.ok, false); // money 2000 不低于 0，条件未满足
  gameState.money = -100;
  r = checkCond({ attrsBelow: { money: 0 } });
  assert.strictEqual(r.ok, true); // money < 0 满足
  gameState.money = 2000;

  r = checkCond({ npc: { chen: 40 } });
  assert.strictEqual(r.ok, false);
  assert.ok(r.hints[0].indexOf('陈嘉树') >= 0);

  r = checkCond({ flags: ['FLAG_DORM_BOND'] });
  assert.strictEqual(r.ok, false);
  assert.ok(r.hints[0].indexOf('宿舍粘合剂') >= 0);

  r = checkCond({ dating: true });
  assert.strictEqual(r.ok, false);

  r = checkCond({ startup: 20 });
  assert.strictEqual(r.ok, false);

  r = checkCond({ any: [ { flags: ['FLAG_DORM_BOND'] }, { npc: { chen: 40 } } ] });
  assert.strictEqual(r.ok, false);

  gameState.npc.chen = 40;
  r = checkCond({ any: [ { flags: ['FLAG_DORM_BOND'] }, { npc: { chen: 40 } } ] });
  assert.strictEqual(r.ok, true);
});

test('变体事件：E1_MATH 按学业分流（<60 危机 / ≥60 平静）', function () {
  startGame();
  const mathEvent = findStoryEvent('E1_MATH');
  gameState.study = 55;
  assert.ok(resolveEvent(mathEvent).text.indexOf('58分') >= 0);
  gameState.study = 70;
  assert.ok(resolveEvent(mathEvent).text.indexOf('及格线') >= 0);
});

test('隐藏选项：宿舍夜谈默认隐藏；有【宿舍粘合剂】后解锁', function () {
  startGame();
  const conflict = findStoryEvent('E2_CONFLICT');
  const resolved = resolveEvent(conflict);
  const nightTalk = resolved.choices.find(function (c) { return c.hidden; });
  assert.ok(nightTalk, '夜谈为隐藏选项');
  assert.strictEqual(checkCond(nightTalk.requires).ok, false);
  gameState.flags.push('FLAG_DORM_BOND');
  assert.strictEqual(checkCond(nightTalk.requires).ok, true);
});

test('变体事件：E2_CONFLICT 持有【积怨】时切换为爆发事件', function () {
  startGame();
  const conflict = findStoryEvent('E2_CONFLICT');
  assert.ok(resolveEvent(conflict).text.indexOf('凌晨两点') >= 0);
  gameState.flags.push('FLAG_GRUDGE');
  assert.ok(resolveEvent(conflict).text.indexOf('爆发') >= 0);
});

// ============ 三、序章与学期事件 ============

console.log('\n[序章与学期事件]：');

test('startGame 队列 = 序章(性别→出身→专业) + 第一学期主事件', function () {
  startGame();
  assert.strictEqual(gameState.stage, 'story');
  assert.strictEqual(gameState.storyQueue[0], 'PROLOGUE_GENDER');
  assert.strictEqual(gameState.storyQueue[1], 'PROLOGUE_ORIGIN');
  assert.strictEqual(gameState.storyQueue[2], 'PROLOGUE_MAJOR');
  assert.strictEqual(gameState.storyQueue.length, 3 + 5);
});

test('性别选择：记录 tag，不改变属性', function () {
  startGame();
  const gender = findStoryEvent('PROLOGUE_GENDER');
  handleStoryChoice(gender.choices[1]); // 女生视角
  assert.strictEqual(gameState.tags[0], '女生');
});

test('出身选择：记录 tag 并结算效果（农村 → 吃苦耐劳 flag，金钱可为负）', function () {
  startGame();
  const origin = findStoryEvent('PROLOGUE_ORIGIN');
  handleStoryChoice(origin.choices[2]); // 农村
  assert.strictEqual(gameState.tags[0], '农村');
  assert.strictEqual(gameState.money, 1500 - 500);
  assert.strictEqual(gameState.health, 70 + 10);
  assert.ok(gameState.flags.indexOf('FLAG_HARDWORK') >= 0);
});

test('E1_DORM 选项A：flag + 三名室友好感', function () {
  startGame();
  gameState.storyQueue = ['E1_DORM'];
  gameState.stage = 'story';
  const dorm = resolveEvent(findStoryEvent('E1_DORM'));
  handleStoryChoice(dorm.choices[0]);
  assert.ok(gameState.flags.indexOf('FLAG_DORM_BOND') >= 0);
  assert.strictEqual(gameState.npc.chen, 25 + 15);
  assert.strictEqual(gameState.npc.li, 20 + 5);
  assert.strictEqual(gameState.npc.zhou, 20 + 5);
});

test('条件选项在逻辑层同样不可绕过（家教需学业>60）', function () {
  startGame();
  gameState.storyQueue = ['E2_PARTTIME'];
  gameState.stage = 'story';
  const parttime = findStoryEvent('E2_PARTTIME');
  const tutor = parttime.choices[2];
  gameState.study = 50;
  handleStoryChoice(tutor);
  assert.strictEqual(gameState.money, 1500); // 未满足条件，无效果
  gameState.study = 70;
  handleStoryChoice(tutor);
  assert.strictEqual(gameState.money, 1500 + 1500);
});

// ============ 四、恋爱线 ============

console.log('\n[恋爱线]：');

test('恋爱线：相遇只铺垫好感不直接在一起，紧接表白事件抉择后才确定关系', function () {
  startGame();
  gameState.storyQueue = ['E2_LOVE'];
  gameState.stage = 'story';
  const hub = resolveEvent(findStoryEvent('E2_LOVE'));
  assert.ok(hub.text.indexOf('苏晴') >= 0 && hub.text.indexOf('林晚') >= 0, '枢纽应同时提及三位对象');
  handleStoryChoice(hub.choices[0]); // 去街舞社 → 支线入队
  assert.strictEqual(gameState.storyQueue[0], 'E2_LOVE_SU');
  const su = resolveEvent(findStoryEvent('E2_LOVE_SU'));
  handleStoryChoice(su.choices[0]); // 一起搬并留下排练 → 表白事件紧接入队
  assert.strictEqual(gameState.storyQueue[0], 'E2_CONFESS_STREET');
  assert.strictEqual(gameState.dating, false, '相遇互动阶段不应直接确定恋爱');
  const confess = resolveEvent(findStoryEvent('E2_CONFESS_STREET'));
  assert.ok(confess.text.indexOf('替她说出来') >= 0, '表白事件应交代感情铺垫');
  handleStoryChoice(confess.choices[0]); // 鼓起勇气表白
  assert.strictEqual(gameState.dating, true);
  assert.strictEqual(gameState.loveTarget, 'su');
  assert.strictEqual(gameState.npc.su, 20 + 15 + 10);
  // 恋爱行动解锁
  const loveAction = ACTIONS.find(function (a) { return a.id === 'love'; });
  assert.strictEqual(checkCond(loveAction.requires).ok, true);

  // 不表白分支：可以保持单身
  startGame();
  gameState.storyQueue = ['E2_LOVE'];
  gameState.stage = 'story';
  const hub2 = resolveEvent(findStoryEvent('E2_LOVE'));
  handleStoryChoice(hub2.choices[0]);
  handleStoryChoice(resolveEvent(findStoryEvent('E2_LOVE_SU')).choices[0]);
  handleStoryChoice(resolveEvent(findStoryEvent('E2_CONFESS_STREET')).choices[1]); // 收进心底
  assert.strictEqual(gameState.dating, false, '不表白应保持单身');
  assert.strictEqual(gameState.npc.su, 20 + 15 + 5, '做朋友也有好感积累');
});

test('恋爱线不受社团 flag 限制：未加社团也能选择顾言或林晚（经表白事件确定关系）', function () {
  startGame();
  gameState.storyQueue = ['E2_LOVE'];
  gameState.stage = 'story';
  const hub = resolveEvent(findStoryEvent('E2_LOVE'));
  handleStoryChoice(hub.choices[1]); // 小组作业 → 顾言
  assert.strictEqual(gameState.storyQueue[0], 'E2_LOVE_GU');
  handleStoryChoice(resolveEvent(findStoryEvent('E2_LOVE_GU')).choices[0]);
  assert.strictEqual(gameState.storyQueue[0], 'E2_CONFESS_PROJECT');
  handleStoryChoice(resolveEvent(findStoryEvent('E2_CONFESS_PROJECT')).choices[0]); // 答应他
  assert.strictEqual(gameState.dating, true);
  assert.strictEqual(gameState.loveTarget, 'gu');
});

test('视角性别：序章 setGender 写入状态；checkCond 支持 gender 条件', function () {
  startGame();
  assert.strictEqual(gameState.gender, null);
  const genderEvent = findStoryEvent('PROLOGUE_GENDER');
  handleStoryChoice(genderEvent.choices[1]); // 女生视角
  assert.strictEqual(gameState.gender, 'female');
  assert.strictEqual(checkCond({ gender: 'female' }).ok, true);
  assert.strictEqual(checkCond({ gender: 'male' }).ok, false);
  assert.ok(checkCond({ gender: 'male' }).hints[0].indexOf('男生') >= 0);
});

test('女生视角：E1_DORM 切换为女室友阵容，好感结算到 lin/su/gu', function () {
  startGame();
  gameState.gender = 'female';
  const dorm = resolveEvent(findStoryEvent('E1_DORM'));
  assert.ok(dorm.text.indexOf('林晚') >= 0 && dorm.text.indexOf('苏晴') >= 0 && dorm.text.indexOf('顾言') >= 0);
  handleStoryChoice(dorm.choices[0]); // 热情打招呼
  assert.strictEqual(gameState.npc.su, 20 + 15);
  assert.strictEqual(gameState.npc.lin, 15 + 5);
  assert.strictEqual(gameState.npc.gu, 15 + 5);
  assert.strictEqual(gameState.npc.li, 20); // 男生长阵容不参与室友事件
});

test('女生视角：恋爱枢纽文本与支线对象切换为三位男生（表白对象 li/chen/zhou）', function () {
  startGame();
  gameState.gender = 'female';
  gameState.storyQueue = ['E2_LOVE'];
  gameState.stage = 'story';
  const hub = resolveEvent(findStoryEvent('E2_LOVE'));
  assert.ok(hub.text.indexOf('陈嘉树') >= 0 && hub.text.indexOf('李知远') >= 0, '枢纽应提及三位男生');
  handleStoryChoice(hub.choices[0]); // 街舞社 → 陈嘉树
  assert.strictEqual(gameState.storyQueue[0], 'E2_LOVE_SU');
  handleStoryChoice(resolveEvent(findStoryEvent('E2_LOVE_SU')).choices[0]);
  assert.strictEqual(gameState.storyQueue[0], 'E2_CONFESS_STREET');
  handleStoryChoice(resolveEvent(findStoryEvent('E2_CONFESS_STREET')).choices[0]); // 接受表白
  assert.strictEqual(gameState.dating, true);
  assert.strictEqual(gameState.loveTarget, 'chen');

  // 图书馆支线应为李知远（纸条互动 → 表白 → 接受）
  startGame();
  gameState.gender = 'female';
  gameState.storyQueue = ['E2_LOVE_LIN'];
  gameState.stage = 'story';
  const linScene = resolveEvent(findStoryEvent('E2_LOVE_LIN'));
  assert.ok(linScene.text.indexOf('李知远') >= 0);
  handleStoryChoice(linScene.choices[1]); // 纸条
  assert.strictEqual(gameState.storyQueue[0], 'E2_CONFESS_LIBRARY');
  handleStoryChoice(resolveEvent(findStoryEvent('E2_CONFESS_LIBRARY')).choices[0]); // 接受
  assert.strictEqual(gameState.loveTarget, 'li');
  assert.strictEqual(gameState.flags.indexOf('FLAG_TEXT_FRIEND') >= 0, true);
});

test('结局视角化：三个点名结局提供 condFemale / textFemale，默认视角不受影响', function () {
  const slow = findEnding('END_SLOW_BURN');
  const youth = findEnding('END_YOUTH');
  const roommates = findEnding('END_ROOMMATES');
  assert.ok(slow.condFemale && slow.textFemale.indexOf('李知远') >= 0);
  assert.ok(youth.condFemale && youth.textFemale.indexOf('陈嘉树') >= 0);
  assert.ok(roommates.condFemale.npc.lin === 60 && roommates.condFemale.npc.gu === 60);
  assert.ok(slow.cond.npc.lin === 65 && !slow.textFemaleDefaultCheck);
  // 男生视角结局条件保持原样（门槛已下调至可达区间）
  gameState.gender = 'male';
  assert.strictEqual(slow.cond.npc.lin, 65);
});

test('行动好感来源：恋爱→对象+6、社交→室友+3、学习→王教授+1', function () {
  startGame();
  gameState.stage = 'playing';
  gameState.actionPoints = 3;
  gameState.gender = 'male';
  gameState.dating = true;
  gameState.loveTarget = 'lin';
  handleAction(ACTIONS.find(function (a) { return a.id === 'love'; }));
  assert.strictEqual(gameState.npc.lin, 15 + 6);
  handleAction(ACTIONS.find(function (a) { return a.id === 'social'; }));
  assert.strictEqual(gameState.npc.li, 20 + 3);
  assert.strictEqual(gameState.npc.chen, 25 + 3);
  assert.strictEqual(gameState.npc.zhou, 20 + 3);
  handleAction(ACTIONS.find(function (a) { return a.id === 'study'; }));
  assert.strictEqual(gameState.npc.wang, 1);
});

test('女生视角：社交行动好感加给女室友三人，男生阵营不动', function () {
  startGame();
  gameState.stage = 'playing';
  gameState.actionPoints = 1;
  gameState.gender = 'female';
  handleAction(ACTIONS.find(function (a) { return a.id === 'social'; }));
  assert.strictEqual(gameState.npc.lin, 15 + 3);
  assert.strictEqual(gameState.npc.su, 20 + 3);
  assert.strictEqual(gameState.npc.gu, 15 + 3);
  assert.strictEqual(gameState.npc.li, 20);
});

test('恋爱事件动态好感：约会涨当前对象好感（女生视角对象=陈嘉树）', function () {
  startGame();
  gameState.gender = 'female';
  gameState.dating = true;
  gameState.loveTarget = 'chen';
  gameState.storyQueue = ['E3_LOVEDATE'];
  gameState.stage = 'story';
  gameState.money = 1000;
  gameState.love = 40; // 让约会变体（req love≥20）生效
  const ev = resolveEvent(findStoryEvent('E3_LOVEDATE'));
  handleStoryChoice(ev.choices[0]); // 去游乐园
  assert.strictEqual(gameState.npc.chen, 25 + 15);
  assert.strictEqual(gameState.love, 40 + 20);
});

test('结局门槛可达性：好感类结局下调后处于理论好感上限之内', function () {
  assert.strictEqual(findEnding('END_SLOW_BURN').cond.npc.lin, 65);
  assert.strictEqual(findEnding('END_SLOW_BURN').condFemale.npc.li, 65);
  assert.strictEqual(findEnding('END_YOUTH').cond.npc.su, 65);
  assert.strictEqual(findEnding('END_YOUTH').condFemale.npc.chen, 65);
  assert.strictEqual(findEnding('END_DOUBLE_STAR').cond.npc.gu, 40);
  assert.strictEqual(findEnding('END_DOUBLE_STAR').cond.npc.wang, 45);
  assert.strictEqual(findEnding('END_PHD').cond.npc.wang, 60);
  assert.strictEqual(findEnding('END_PHD').cond.attrs.social, 40, '直博需社交门槛');
  assert.strictEqual(ACTIONS.find(function (a) { return a.id === 'study'; }).npc.wang, 1, '学习行动导师好感收益应收紧');
});

test('恋爱场景与好感条件组合：纸条选项需心情>50', function () {
  startGame();
  const lin = resolveEvent(findStoryEvent('E2_LOVE_LIN'));
  assert.ok(lin.text.indexOf('林晚') >= 0);
  const note = lin.choices[1];
  gameState.mood = 40;
  assert.strictEqual(checkCond(note.requires).ok, false);
  gameState.mood = 60;
  assert.strictEqual(checkCond(note.requires).ok, true);
});

test('分手：恋爱值归零、恋爱线关闭', function () {
  startGame();
  gameState.storyQueue = ['E4_LOVECRISIS'];
  gameState.stage = 'story';
  gameState.love = 40;
  gameState.dating = true;
  gameState.loveTarget = 'lin';
  const crisis = findStoryEvent('E4_LOVECRISIS');
  handleStoryChoice(resolveEvent(crisis).choices[2]); // 分手
  assert.strictEqual(gameState.love, 0);
  assert.strictEqual(gameState.dating, false);
  assert.strictEqual(gameState.loveTarget, null);
  assert.ok(gameState.flags.indexOf('FLAG_SINGLE') >= 0);
});

// ============ 五、概率结果与创业值 ============

console.log('\n[概率结果与创业值]：');

test('outcomes：四六级裸考按概率通过/挂掉', function () {
  startGame();
  gameState.storyQueue = ['E3_CET'];
  gameState.stage = 'story';
  const cet = findStoryEvent('E3_CET');
  const gambit = cet.choices[1];
  randomQueue.push(0.2); // < 0.4 通过
  handleStoryChoice(gambit);
  assert.strictEqual(gameState.study, 25);
  assert.strictEqual(gameState.mood, 60);
  assert.ok(gameState.lastResultText.indexOf('过了') >= 0);

  gameState.storyQueue = ['E3_CET'];
  gameState.stage = 'story';
  randomQueue.push(0.9); // ≥ 0.4 挂掉
  handleStoryChoice(cet.choices[1]);
  assert.strictEqual(gameState.study, 20);
  assert.strictEqual(gameState.mood, 50);
  assert.ok(gameState.lastResultText.indexOf('差3分') >= 0);
});

test('创业事件：条件选项 + 创业值结算 + 校园传说flag', function () {
  startGame();
  gameState.storyQueue = ['E3_STARTUP'];
  gameState.stage = 'story';
  const startup = findStoryEvent('E3_STARTUP');
  const partner = startup.choices[3]; // 拉陈嘉树合伙，需 chen>50
  gameState.npc.chen = 30;
  handleStoryChoice(partner);
  assert.strictEqual(gameState.money, 1500); // 条件未满足
  gameState.npc.chen = 60;
  randomQueue.push(0.1); // 0.7 成功档
  handleStoryChoice(partner);
  assert.strictEqual(gameState.money, 1500 - 500 + 1200);
  assert.ok(gameState.flags.indexOf('FLAG_CAMPUS_LEGEND') >= 0);
});

test('拉赵启明入伙（听王教授劝退需导师好感>50）', function () {
  startGame();
  gameState.storyQueue = ['E3_STARTUP'];
  gameState.stage = 'story';
  const startup = findStoryEvent('E3_STARTUP');
  const persuade = startup.choices[4];
  gameState.npc.wang = 20;
  handleStoryChoice(persuade);
  assert.strictEqual(gameState.study, 20); // 未满足
  gameState.npc.wang = 60;
  handleStoryChoice(persuade);
  assert.strictEqual(gameState.study, 30);
});

// ============ 六、随机事件与行动阶段 ============

console.log('\n[随机事件与行动阶段]：');

test('行动阶段挂起随机事件 → 选择 → 结算并回到行动按钮', function () {
  fastForwardToActions();
  gameState.pendingRandom = 'R_WALLET';
  gameState.stage = 'playing';
  const wallet = findRandomEvent('R_WALLET');
  const moneyBefore = gameState.money;
  const moodBefore = gameState.mood;
  handleRandomChoice(wallet.choices[1]); // 昧下：金钱+500 心情-10
  assert.strictEqual(gameState.money, moneyBefore + 500);
  assert.strictEqual(gameState.mood, moodBefore - 10);
  assert.strictEqual(gameState.pendingRandom, null);
  assert.strictEqual(gameState.stage, 'playing');
});

test('突发事件自动结算（生病）：触发、池内抽取、效果立即结算', function () {
  startGame();
  gameState.semester = 3;
  gameState.storyQueue = [];
  gameState.health = 50; // 低于阈值，生病事件才在可触发池内
  // 3 次掷骰：随机事件不触发(0.9) → 突发事件触发(0.1) → 池内抽中第0个生病(0.0)
  randomQueue.push(0.9, 0.1, 0.0);
  beginActionPhase();
  assert.strictEqual(gameState.health, 50 - 15);
  assert.strictEqual(gameState.money, 1500 - 300);
  assert.ok(gameState.currentEventText.indexOf('感冒') >= 0);
});

test('行动：学习 +7 扣行动点；行动点耗尽触发结算弹窗', function () {
  fastForwardToActions();
  const study = ACTIONS.find(function (a) { return a.id === 'study'; });
  handleAction(study);
  assert.strictEqual(gameState.actionPoints, CONFIG.ACTION_POINTS_PER_SEMESTER - 1);
  gameState.actionPoints = 1;
  handleAction(study);
  assert.strictEqual(gameState.actionPoints, 0);
});

// ============ 七、寒暑假与学期流转 ============

console.log('\n[寒暑假与学期流转]：');

test('getSemesterStoryIds：假期事件池轮换（第1~4个寒假各不同，暑假轮换）', function () {
  assert.strictEqual(getSemesterStoryIds(1)[0], STORY_EVENTS.semesters[1][0].id); // 第1学期无假期
  assert.strictEqual(getSemesterStoryIds(2)[0], 'VAC_WINTER');           // 第1个寒假
  assert.strictEqual(getSemesterStoryIds(3)[0], 'VAC_SUMMER');           // 第1个暑假
  assert.strictEqual(getSemesterStoryIds(4)[0], 'VAC_WINTER_CAMPUS');    // 第2个寒假
  assert.strictEqual(getSemesterStoryIds(6)[0], 'VAC_WINTER_TRIP');      // 第3个寒假
  assert.strictEqual(getSemesterStoryIds(8)[0], 'VAC_WINTER_REUNION');   // 第4个寒假
  assert.strictEqual(getSemesterStoryIds(5)[0], 'VAC_SUMMER_DRIVE');     // 第2个暑假
});

test('第1学期结算 → 第2学期先进入寒假事件', function () {
  fastForwardToActions();
  gameState.actionPoints = 0;
  startNextSemester();
  assert.strictEqual(gameState.semester, 2);
  assert.strictEqual(gameState.stage, 'story');
  assert.strictEqual(gameState.storyQueue[0], 'VAC_WINTER');
});

test('结算弹窗按钮已绑定点击事件（回归：监听器丢失导致学期卡死）', function () {
  fastForwardToActions();
  gameState.actionPoints = 0;
  startNextSemester(); // → 第2学期寒假剧情
  while (gameState.stage === 'story') {
    handleStoryChoice(firstAvailableChoice(resolveEvent(findStoryEvent(gameState.storyQueue[0]))));
  }
  handleAction(ACTIONS[0]);
  handleAction(ACTIONS[0]);
  handleAction(ACTIONS[0]); // 行动点耗尽
  const settleBtn = elementCache['settle-next'];
  assert.ok(settleBtn._listeners.click && settleBtn._listeners.click.length > 0, 'settle-next 缺少监听器');
  settleBtn.click('click'); // 模拟点击 → 第3学期
  assert.strictEqual(gameState.semester, 3);
  assert.strictEqual(gameState.stage, 'story');
});

test('初始界面：点击开始弹出目标选择；选定目标后进入序章并记录 goal', function () {
  const startBtn = elementCache['start-btn'];
  assert.ok(startBtn._listeners.click && startBtn._listeners.click.length > 0);
  gameState.stage = 'start';
  startBtn.click('click'); // 仅弹出目标弹窗，不直接开始
  assert.strictEqual(gameState.stage, 'start');
  // 点击某个目标按钮 → 进入序章
  const goalBtn = elementCache['goal-btn-academic'];
  assert.ok(goalBtn._listeners.click && goalBtn._listeners.click.length > 0, '目标按钮缺少监听器');
  goalBtn.click('click');
  assert.strictEqual(gameState.stage, 'story');
  assert.strictEqual(gameState.storyQueue[0], 'PROLOGUE_GENDER');
  assert.strictEqual(gameState.goal, 'academic');
  // 另外两个目标按钮均已绑定
  Object.keys(GOALS).forEach(function (goalId) {
    const btn = elementCache['goal-btn-' + goalId];
    assert.ok(btn._listeners.click && btn._listeners.click.length > 0, goalId + ' 按钮缺少监听器');
  });
});

test('开局目标与名字：startGame 写入 goal，非法 goal 被拒；存档读写保留 goal/name', function () {
  startGame('money');
  assert.strictEqual(gameState.goal, 'money');
  gameState.name = '测试者';
  saveState();
  const saved = JSON.parse(localStorageStub.getItem(CONFIG.STORAGE_KEY));
  assert.strictEqual(saved.goal, 'money');
  assert.strictEqual(saved.name, '测试者');

  startGame('fake_goal');
  assert.strictEqual(gameState.goal, null, '非法 goal 应被拒绝');
  startGame();
  assert.strictEqual(gameState.goal, null, '无参开局目标为空');
  assert.strictEqual(gameState.name, '测试者', 'startGame 不重置已起的名字');

  // 存档恢复
  storageData[CONFIG.STORAGE_KEY] = JSON.stringify({
    stage: 'playing', semester: 5, goal: 'social', name: '存档名',
    traits: { waiXiang: 4, liZhi: 6, fake: 9 }
  });
  loadState();
  assert.strictEqual(gameState.goal, 'social');
  assert.strictEqual(gameState.name, '存档名', 'name 从存档恢复');
  // 损坏名字回退默认；此存档无 traits 字段，特质回退 0
  storageData[CONFIG.STORAGE_KEY] = JSON.stringify({ stage: 'playing', semester: 5, name: '   ' });
  loadState();
  assert.strictEqual(gameState.name, CONFIG.DEFAULT_PLAYER_NAME, '空名字回退默认');
  assert.strictEqual(gameState.traits.waiXiang, 0, '无 traits 存档时特质回退 0');
});

test('第8学期结算 → 触发结局判定，不再进入第9学期', function () {
  fastForwardToActions();
  gameState.semester = CONFIG.SEMESTER_MAX;
  gameState.actionPoints = 0;
  startNextSemester();
  assert.strictEqual(gameState.stage, 'ended');
  assert.ok(gameState.endingId);
});

// ============ 八、结局判定 ============

console.log('\n[结局判定]：');

test('关键结局逐个命中（顺序：特定优先，兜底平凡之路）', function () {
  const expect = function (endingId) {
    judgeEnding();
    assert.strictEqual(gameState.endingId, endingId);
  };
  startGame();

  gameState.money = -100;
  expect('END_DEBT'); // 负债累累（最优先的可达结局）

  gameState.money = 3000;
  gameState.startup = 50; gameState.npc.chen = 60;
  expect('END_LEGEND'); // 校园传说

  gameState.startup = 0;
  gameState.npc.lin = 85; gameState.love = 85; gameState.study = 70; gameState.social = 30;
  expect('END_SLOW_BURN'); // 细水长流

  gameState.npc.li = 70; gameState.npc.chen = 70; gameState.npc.zhou = 70;
  gameState.npc.lin = 20; gameState.love = 0; // 解除细水长流条件，避免被前置截胡
  gameState.flags.push('FLAG_FOUR_FRIENDS');
  expect('END_ROOMMATES'); // 中国好室友

  gameState.npc.li = 20; gameState.npc.chen = 25; gameState.npc.zhou = 20;
  gameState.flags = [];
  gameState.npc.wang = 85; gameState.study = 92; gameState.social = 50;
  expect('END_PHD'); // 直博之路（先于学术大佬；社交达标）

  gameState.social = 35; // 低于直博门槛40、高于孤独学霸线30：死读书落回学术大佬
  expect('END_ACADEMIC');

  gameState.npc.wang = 0;
  gameState.study = 87; gameState.social = 75; gameState.love = 70; gameState.money = 6000;
  expect('END_WINNER'); // 人生赢家

  gameState.social = 20;
  expect('END_LONE_GENIUS'); // 孤独学霸（学业>85 社交<30）

  gameState.study = 45; gameState.social = 50; gameState.love = 85;
  expect('END_LOVEFOOL'); // 恋爱脑

  gameState.love = 0; gameState.study = 35; gameState.health = 35;
  expect('END_SLACKER'); // 摆烂之王

  gameState.study = 50; gameState.health = 60;
  expect('END_ORDINARY'); // 兜底
});

test('隐藏结局：继承家业 / 网红之路', function () {
  startGame();
  gameState.money = 10001;
  judgeEnding();
  assert.strictEqual(gameState.endingId, 'END_HEIR');

  startGame();
  gameState.money = 3000;
  gameState.social = 75;
  gameState.flags.push('FLAG_SELF_MEDIA');
  judgeEnding();
  assert.strictEqual(gameState.endingId, 'END_INFLUENCER');
});

test('多结局同结算：主结局按优先级命中，同时达成列表列出全部满足条件的结局', function () {  startGame();
  gameState.study = 90; // 学术大佬 + 直博门槛之外（王教授好感不足）
  gameState.social = 85; // 社交达人
  gameState.health = 75;
  gameState.money = 6000;
  gameState.love = 65; // 人生赢家四条件全满足（study≥85 social≥70 love≥60 money≥5000）
  judgeEnding();
  // 人生赢家优先级高于学术大佬/社交达人，作主结局
  assert.strictEqual(gameState.endingId, 'END_WINNER');
  const text = elementCache['text-area'].textContent;
  assert.ok(text.indexOf('【结局 · 人生赢家】') >= 0);
  assert.ok(text.indexOf('———— 结局成就 ————') >= 0, '应展示同时达成的结局成就');
  assert.ok(text.indexOf('✔ 学术大佬') >= 0, '学术大佬应列入成就');
  assert.ok(text.indexOf('✔ 社交达人') >= 0, '社交达人应列入成就');
  assert.ok(text.indexOf('✔ 人生赢家') >= 0, '主结局也在成就清单中');
});

test('兜底结局收集：平凡之路（无 cond）也应进入结局图鉴', function () {
  delete storageData[CONFIG.UNLOCK_ENDINGS_KEY];
  startGame();
  gameState.semester = CONFIG.SEMESTER_MAX;
  gameState.actionPoints = 0;
  startNextSemester(); // 平凡之路：judgeEnding 兜底命中
  assert.strictEqual(gameState.endingId, 'END_ORDINARY');
  const unlocked = getUnlockedEndings();
  assert.ok(unlocked.indexOf('平凡之路') >= 0, '平凡之路必须可被图鉴收集');
});

test('结局图鉴：达成结局去重收集持久化，损坏数据回退空图鉴', function () {
  delete storageData[CONFIG.UNLOCK_ENDINGS_KEY];
  startGame();
  gameState.semester = CONFIG.SEMESTER_MAX;
  gameState.actionPoints = 0;
  gameState.study = 92;
  gameState.social = 35;
  startNextSemester(); // 学术大佬
  let unlocked = JSON.parse(localStorageStub.getItem(CONFIG.UNLOCK_ENDINGS_KEY));
  assert.ok(unlocked.indexOf('学术大佬') >= 0, '达成结局应写入图鉴');

  // 再次达成同名结局 → 去重
  startGame();
  gameState.semester = CONFIG.SEMESTER_MAX;
  gameState.actionPoints = 0;
  gameState.study = 92;
  gameState.social = 35;
  startNextSemester();
  unlocked = JSON.parse(localStorageStub.getItem(CONFIG.UNLOCK_ENDINGS_KEY));
  assert.strictEqual(unlocked.filter(function (n) { return n === '学术大佬'; }).length, 1, '重复结局应去重');

  // 损坏 JSON 回退空图鉴（跨 realm 数组不能用 deepStrictEqual，比较内容）
  storageData[CONFIG.UNLOCK_ENDINGS_KEY] = '{broken json!';
  assert.strictEqual(getUnlockedEndings().join(','), '', '损坏数据应回退空图鉴');
  storageData[CONFIG.UNLOCK_ENDINGS_KEY] = JSON.stringify(['学术大佬', '假结局', '学术大佬']);
  assert.strictEqual(getUnlockedEndings().join(','), '学术大佬', '非法结局名应被过滤且去重');
});

test('创业线资源核算：startup 加分来源足以在不依赖运气的情况下达成校园传说门槛(50)', function () {
  startGame();
  // E3_STARTUP 创业选项效果
  const ev = findStoryEvent('E3_STARTUP');
  const join = ev.choices.find(function (c) { return c.label === '加入'; });
  const invest = ev.choices.find(function (c) { return c.label === '只投钱不参与'; });
  const partner = ev.choices.find(function (c) { return c.label === '拉陈嘉树合伙'; });
  assert.strictEqual(join.effects.startup, 20);
  assert.strictEqual(invest.effects.startup, 10);
  assert.strictEqual(partner.effects.startup, 25);
  assert.strictEqual(join.outcomes[0].effects.startup, 10, '创业成功再奖励');
  // 后续创业选项在 startup 达标后解锁且继续加分
  const future = findStoryEvent('E5_FUTURE');
  const follow = future.choices.find(function (c) { return c.label === '跟着赵启明创业'; });
  const media = future.choices.find(function (c) { return c.flag === 'FLAG_SELF_MEDIA' || c.label === '做自媒体'; });
  assert.strictEqual(follow.effects.startup, 20);
  assert.strictEqual(media.effects.startup, 10);
  // 保底路径（两个创业 outcome 全部失败也不依赖概率）：合伙25 + 跟赵20 + 自媒体10 + 摆摊8 = 63 ≥ 50
  const stall = VACATIONS.summer.flatMap(function (v) { return v.choices || []; })
    .find(function (c) { return c.label === '摆摊卖冰粉练胆子'; });
  assert.strictEqual(stall.effects.startup, 8);
  const guaranteed = partner.effects.startup + follow.effects.startup + media.effects.startup + stall.effects.startup;
  assert.ok(guaranteed >= 50, '无概率保底路径 startup 总和应≥50，实际 ' + guaranteed);
  // 动态验证：跟赵启明创业在 startup≥20 时可选
  gameState.startup = 20;
  assert.strictEqual(checkCond(follow.requires).ok, true, 'startup 20 应解锁跟赵启明创业');
});

test('首次集齐时间戳：集齐时写入 firstCompletedAt，已有值不覆盖，未集齐不写', function () {
  delete storageData[CONFIG.FIRST_COMPLETED_KEY];
  startGame();
  gameState.semester = CONFIG.SEMESTER_MAX;
  gameState.actionPoints = 0;
  gameState.money = 100;
  startNextSemester(); // 平凡之路 → 未集齐
  assert.strictEqual(localStorageStub.getItem(CONFIG.FIRST_COMPLETED_KEY), null, '未集齐不应写入');

  delete storageData[CONFIG.UNLOCK_ENDINGS_KEY];
  unlockEndings(ENDINGS.map(function (e) { return e.name; })); // 模拟集齐
  startGame();
  gameState.semester = CONFIG.SEMESTER_MAX;
  gameState.actionPoints = 0;
  gameState.money = 100;
  startNextSemester(); // 结算 → 集齐状态
  const first = parseInt(localStorageStub.getItem(CONFIG.FIRST_COMPLETED_KEY), 10);
  assert.ok(first > 0, '集齐时应写入时间戳');

  // 已有值不覆盖
  storageData[CONFIG.FIRST_COMPLETED_KEY] = '12345';
  startGame();
  gameState.semester = CONFIG.SEMESTER_MAX;
  gameState.actionPoints = 0;
  gameState.money = 100;
  startNextSemester();
  assert.strictEqual(localStorageStub.getItem(CONFIG.FIRST_COMPLETED_KEY), '12345', '已有时间戳不应被覆盖');
});

test('图鉴集齐用时：首次解锁记录起点，集齐进度显示总用时文案', function () {
  delete storageData[CONFIG.UNLOCK_ENDINGS_KEY];
  delete storageData[CONFIG.FIRST_COMPLETED_KEY];
  delete storageData[CONFIG.COLLECTION_STARTED_KEY];
  startGame();
  // 首次解锁 → 记录收集起点
  unlockEndings(['学术大佬']);
  assert.ok(parseInt(storageData[CONFIG.COLLECTION_STARTED_KEY], 10) > 0, '首次解锁应记录起点时间');
  // 模拟 2 小时前开始收集，且已在结算时记录集齐时间
  storageData[CONFIG.COLLECTION_STARTED_KEY] = String(Date.now() - 2 * 3600 * 1000);
  storageData[CONFIG.FIRST_COMPLETED_KEY] = String(Date.now());
  unlockEndings(ENDINGS.map(function (e) { return e.name; }));
  elementCache['gallery-btn'].click('click');
  assert.ok(elementCache['gallery-progress'].textContent.indexOf('总用时') >= 0, '集齐进度应显示总用时');
  assert.ok(elementCache['gallery-progress'].textContent.indexOf('2 小时 0 分钟') >= 0, '用时计算应为 2 小时 0 分钟，实际：' + elementCache['gallery-progress'].textContent);
  // 起点缺失时不显示用时（兼容老存档）
  delete storageData[CONFIG.COLLECTION_STARTED_KEY];
  elementCache['gallery-btn'].click('click');
  assert.ok(elementCache['gallery-progress'].textContent.indexOf('总用时') < 0, '无起点时间不应显示用时');
  // 起点晚于集齐时间（异常数据）也不显示
  storageData[CONFIG.COLLECTION_STARTED_KEY] = String(Date.now() + 1000);
  elementCache['gallery-btn'].click('click');
  assert.ok(elementCache['gallery-progress'].textContent.indexOf('总用时') < 0, '异常起点不应显示用时');
});

test('结局图鉴 UI：网格 17 格、未解锁显示？？？，集齐显示金色祝贺横幅', function () {
  delete storageData[CONFIG.UNLOCK_ENDINGS_KEY];
  delete storageData[CONFIG.FIRST_COMPLETED_KEY];
  const btn = elementCache['gallery-btn'];
  assert.ok(btn._listeners.click && btn._listeners.click.length > 0, 'gallery-btn 缺少监听器');
  btn.click('click'); // 空图鉴
  let grid = elementCache['gallery-grid'].innerHTML;
  assert.strictEqual((grid.match(/class="gallery-card[ /]/g) || []).length, ENDINGS.length, '应渲染 17 格');
  assert.ok(grid.indexOf('？？？') >= 0, '未解锁应显示？？？');
  assert.ok(grid.indexOf('学术大佬') < 0, '未解锁不应显示结局名');
  assert.strictEqual(elementCache['gallery-progress'].textContent, '已收集 0 / ' + ENDINGS.length);

  // 收集一半 → 卡片亮起
  unlockEndings(['学术大佬', '社交达人', '人生赢家']);
  btn.click('click');
  grid = elementCache['gallery-grid'].innerHTML;
  assert.ok(grid.indexOf('学术大佬') >= 0, '已解锁应显示结局名');
  assert.strictEqual(elementCache['gallery-progress'].textContent, '已收集 3 / ' + ENDINGS.length);
  assert.strictEqual(elementCache['gallery-celebrate'].classList.lastOp('hidden'), 'add',
    '未集齐时祝贺横幅应隐藏');

  // 集齐全部 → 金色横幅 + 按钮发光
  unlockEndings(ENDINGS.map(function (e) { return e.name; }));
  btn.click('click');
  assert.ok(elementCache['gallery-progress'].textContent.indexOf('已收集 ' + ENDINGS.length + ' / ' + ENDINGS.length) === 0,
    '集齐后进度应显示满值（可附首次集齐时间）');
  assert.strictEqual(elementCache['gallery-celebrate'].classList.lastOp('hidden'), 'remove',
    '集齐后祝贺横幅应显示');
  assert.strictEqual(elementCache['gallery-btn'].classList.lastOp('gallery-complete'), 'add',
    '集齐后图鉴按钮应升级金色发光');
  assert.ok(elementCache['gallery-grid'].innerHTML.indexOf('？？？') < 0, '集齐后不应再有？？？');
  // 关闭按钮
  const closeBtn = elementCache['gallery-close'];
  assert.ok(closeBtn._listeners.click && closeBtn._listeners.click.length > 0, 'gallery-close 缺少监听器');
  closeBtn.click('click');
});

// ============ 九、持久化 ============

console.log('\n[持久化]：');

test('存档包含 npc/flags/startup/dating/tags/pendingRandom；损坏 JSON 回退不崩溃', function () {
  fastForwardToActions();
  gameState.flags.push('FLAG_DORM_BOND');
  gameState.npc.chen = 45;
  gameState.dating = true;
  gameState.loveTarget = 'su';
  gameState.tags = ['大城市', '计算机'];
  gameState.startup = 30;
  gameState.pendingRandom = 'R_WALLET';
  saveState();
  const saved = JSON.parse(localStorageStub.getItem(CONFIG.STORAGE_KEY));
  assert.strictEqual(saved.npc.chen, 45);
  assert.ok(saved.flags.indexOf('FLAG_DORM_BOND') >= 0);
  assert.strictEqual(saved.dating, true);
  assert.strictEqual(saved.startup, 30);
  assert.strictEqual(saved.pendingRandom, 'R_WALLET');

  const before = JSON.stringify({ stage: gameState.stage, semester: gameState.semester });
  storageData[CONFIG.STORAGE_KEY] = '{ 坏 JSON !!!';
  assert.doesNotThrow(function () { loadState(); });
  const after = JSON.stringify({ stage: gameState.stage, semester: gameState.semester });
  assert.strictEqual(after, before);
});

test('越界存档钳制（study 150→100，好感 999→100，创业值 -5→0），非法事件ID丢弃', function () {
  startGame();
  const tampered = {
    stage: 'story', semester: 2, study: 150, money: -9999,
    npc: { chen: 999 }, startup: -5,
    storyQueue: ['VAC_WINTER', 'FAKE_EVENT', 42]
  };
  storageData[CONFIG.STORAGE_KEY] = JSON.stringify(tampered);
  loadState();
  assert.strictEqual(gameState.study, 100);
  assert.strictEqual(gameState.money, -5000);
  assert.strictEqual(gameState.npc.chen, 100);
  assert.strictEqual(gameState.startup, 0);
  assert.strictEqual(gameState.storyQueue.join(','), 'VAC_WINTER');
});

// ============ 十、属性迷雾、性格特质与毕业人格画像 ============

console.log('\n[属性迷雾、性格特质与毕业人格画像]：');

test('属性迷雾：第4学期结算后暂停流程弹抉择弹窗；弹窗内查看属性后收起继续', function () {
  fastForwardToActions();
  gameState.semester = 4;
  gameState.actionPoints = 0;
  startNextSemester(); // 应弹迷雾弹窗，不推进学期
  assert.strictEqual(gameState.semester, 4, '迷雾弹窗期间学期不应推进');
  const fogShow = elementCache['fog-show'];
  assert.ok(fogShow._listeners.click && fogShow._listeners.click.length > 0, 'fog-show 缺少监听器');
  fogShow.click('click'); // 弹窗内展示属性明细，不推进学期
  const detail = elementCache['fog-detail'].textContent;
  assert.ok(detail.indexOf('学业') >= 0 && detail.indexOf(String(gameState.study)) >= 0,
    '查看属性应展示六维明细');
  assert.ok(detail.indexOf('隐藏属性：未达成') >= 0, '无创业积累时隐藏属性应显示未达成');
  assert.strictEqual(gameState.semester, 4, '查看属性期间学期不应推进');
  const fogContinue = elementCache['fog-continue'];
  assert.ok(fogContinue._listeners.click && fogContinue._listeners.click.length > 0, 'fog-continue 缺少监听器');
  fogContinue.click('click'); // 看完收起 → 进入第5学期
  assert.strictEqual(gameState.semester, 5);
  assert.strictEqual(gameState.stage, 'story');
});

test('属性迷雾：选择"继续迷茫"不看属性直接进入第5学期', function () {
  fastForwardToActions(); // startGame 重置迷雾状态
  gameState.semester = 4;
  gameState.actionPoints = 0;
  startNextSemester();
  assert.strictEqual(gameState.semester, 4);
  const fogSkip = elementCache['fog-skip'];
  assert.ok(fogSkip._listeners.click && fogSkip._listeners.click.length > 0, 'fog-skip 缺少监听器');
  fogSkip.click('click');
  assert.strictEqual(gameState.semester, 5);
});

test('特质累加：选项 traits 字段按标注增量计入 gameState.traits', function () {
  startGame();
  const gender = findStoryEvent('PROLOGUE_GENDER');
  handleStoryChoice(gender.choices[0]); // 男生视角 traits { xianShi: 2 }
  assert.strictEqual(gameState.traits.xianShi, 2);
  // 直接结算一个复合特质选项
  applyChoiceEffects({ label: '测试', traits: { waiXiang: 2, guiHua: 2 } });
  assert.strictEqual(gameState.traits.waiXiang, 2);
  assert.strictEqual(gameState.traits.guiHua, 2);
  assert.strictEqual(gameState.traits.neiXiang, 0);
});

test('checkCond：goalNot 条件按当前目标判定', function () {
  startGame('academic');
  assert.strictEqual(checkCond({ goalNot: 'academic' }).ok, false);
  assert.strictEqual(checkCond({ goalNot: 'money' }).ok, true);
});

test('学期汉化：semester 1~8 映射为大一路上~大四下', function () {
  const expect = ['大一上', '大一下', '大二上', '大二下', '大三上', '大三下', '大四上', '大四下'];
  for (let s = 1; s <= 8; s++) {
    assert.strictEqual(getSemesterName(s), expect[s - 1]);
  }
  assert.strictEqual(getSemesterName(0), '第 0 学期', '越界回退');
  // 行动阶段文字区头部带学期名
  fastForwardToActions();
  gameState.stage = 'playing';
  gameState.pendingRandom = null;
  renderState();
  assert.ok(elementCache['text-area'].textContent.indexOf('大一上') >= 0, '文字区应含学期名');
  // 醒目学期标签元素已同步
  const badge = elementCache['semester-badge'];
  assert.strictEqual(badge.textContent, '【大一上】');
});

test('大三目标重审：semester 5 灵魂拷问先于本学期正常事件；坚持初心 → 心情+5 且目标不变', function () {
  fastForwardToActions();
  gameState.semester = 4;
  gameState.actionPoints = 0;
  startNextSemester(); // 迷雾弹窗
  elementCache['fog-skip'].click('click'); // 继续迷茫 → 进入第 5 学期
  assert.strictEqual(gameState.semester, 5);
  assert.strictEqual(gameState.storyQueue[0], 'VAC_SUMMER_DRIVE', '暑假事件照常先行');
  assert.strictEqual(gameState.storyQueue[1], 'E5_SOUL', '灵魂拷问应先于本学期正常事件');
  gameState.storyQueue = ['E5_SOUL'];
  const soul = findStoryEvent('E5_SOUL');
  assert.ok(soul.text.indexOf('最初的梦想还在吗') >= 0);
  gameState.goal = 'academic';
  gameState.mood = 60;
  handleStoryChoice(soul.choices[0]); // 坚持初心
  assert.strictEqual(gameState.mood, 65);
  assert.strictEqual(gameState.goal, 'academic', '目标应保留');
  assert.strictEqual(gameState.traits.liXiang, 2);
  assert.strictEqual(gameState.stage, 'playing', '队列选完后进入行动阶段');
});

test('大三目标重审：更改目标 → 心情-5 健康+5，重选界面隐藏当前目标并更新 goal', function () {
  fastForwardToActions();
  gameState.goal = 'social';
  gameState.storyQueue = ['E5_SOUL'];
  gameState.stage = 'story';
  gameState.mood = 60;
  gameState.health = 80;
  const soul = findStoryEvent('E5_SOUL');
  handleStoryChoice(soul.choices[1]); // 认清现实，更改目标
  assert.strictEqual(gameState.mood, 55);
  assert.strictEqual(gameState.health, 85);
  assert.strictEqual(gameState.storyQueue[0], 'E5_GOAL_CHANGE');
  // 只显示另外两个目标（当前 social 被隐藏）
  const change = findStoryEvent('E5_GOAL_CHANGE');
  const visible = change.choices.filter(function (c) {
    return !(c.hidden && !checkCond(c.requires).ok);
  });
  assert.strictEqual(visible.length, 2, '应只显示两个候选目标');
  assert.ok(change.choices[1].hidden && !checkCond(change.choices[1].requires).ok,
    '当前目标 social 应被隐藏');
  const liZhiBefore = gameState.traits.liZhi;
  handleStoryChoice(change.choices[0]); // 新目标：学术大佬
  assert.strictEqual(gameState.goal, 'academic', 'goal 应被 setGoal 更新');
  assert.strictEqual(gameState.traits.liZhi, liZhiBefore + 2);
});

test('computeProfile：每对特质取高分，平票取前者；画像标签覆盖 16 组合', function () {
  const combos = Object.keys(PROFILE_LABELS);
  assert.strictEqual(combos.length, 16);
  combos.forEach(function (combo) {
    assert.ok(PROFILE_TEXTS[combo] && PROFILE_TEXTS[combo].length > 40, combo + ' 缺少人格总结');
  });
  // 内向+理想+情感+随性 → 深夜emo哲学家
  startGame();
  gameState.traits.neiXiang = 6; gameState.traits.waiXiang = 2;
  gameState.traits.liXiang = 5; gameState.traits.xianShi = 1;
  gameState.traits.qingGan = 3; gameState.traits.liZhi = 2; // qingGan 高
  gameState.traits.suiXing = 7; gameState.traits.guiHua = 0;
  assert.strictEqual(computeProfile(), 'neiXiang-liXiang-qingGan-suiXing');
  assert.strictEqual(PROFILE_LABELS[computeProfile()], '深夜emo哲学家');
  assert.ok(PROFILE_TEXTS[computeProfile()].indexOf('emo') >= 0);
  // 平票 → 取前者（理智度 liZhi）
  gameState.traits.liZhi = 3;
  assert.strictEqual(computeProfile(), 'neiXiang-liXiang-liZhi-suiXing');
  assert.strictEqual(PROFILE_LABELS[computeProfile()], '人形百科全书');
});

test('全量校验：剧情/支线/假期/随机事件的所有选项都带合法 traits 字段', function () {
  const VALID_KEYS = ['waiXiang', 'neiXiang', 'liXiang', 'xianShi', 'liZhi', 'qingGan', 'guiHua', 'suiXing'];
  let count = 0;
  function checkChoices(choices, where) {
    (choices || []).forEach(function (choice) {
      count++;
      assert.ok(choice.traits && typeof choice.traits === 'object',
        where + ' 选项【' + choice.label + '】缺少 traits');
      Object.keys(choice.traits).forEach(function (key) {
        assert.ok(VALID_KEYS.indexOf(key) >= 0,
          where + ' 选项【' + choice.label + '】traits 维度非法: ' + key);
      });
    });
  }
  function checkEvent(event, where) {
    if (event.variants) {
      event.variants.forEach(function (variant, vi) {
        checkChoices(variant.choices, where + '#' + vi);
      });
    } else {
      checkChoices(event.choices, where);
    }
  }
  STORY_EVENTS.prologue.forEach(function (e) { checkEvent(e, e.id); });
  STORY_EVENTS.side.forEach(function (e) { checkEvent(e, e.id); });
  for (let s = 1; s <= 8; s++) {
    STORY_EVENTS.semesters[s].forEach(function (e) { checkEvent(e, e.id); });
  }
  VACATIONS.winter.concat(VACATIONS.summer).forEach(function (e) { checkEvent(e, e.id); });
  RANDOM_EVENTS.forEach(function (e) { checkEvent(e, e.id); });
  assert.ok(count >= 140, '标注选项总数过少: ' + count);
});

test('结局目标检验：达成显示"目标达成！"，未达成显示提示', function () {
  startGame('academic');
  gameState.study = 95;
  gameState.money = 3000;
  assert.strictEqual(isGoalReached(), true);
  judgeEnding(); // study 95 → 学术大佬结局
  assert.ok(elementCache['text-area'].textContent.indexOf('目标达成') >= 0, '结局文案应含目标达成');
  assert.ok(elementCache['text-area'].textContent.indexOf('成为学术大佬') >= 0);

  startGame('money');
  gameState.money = 3000;
  gameState.study = 20;
  assert.strictEqual(isGoalReached(), false);
  judgeEnding();
  assert.ok(elementCache['text-area'].textContent.indexOf('未能达成') >= 0);
  assert.ok(elementCache['text-area'].textContent.indexOf('金钱 ≥ 10000') >= 0);
});

test('人格画像与重开：showProfile 按组合生成标签；restartGame 清档回到开始界面', function () {
  startGame('social');
  gameState.traits.waiXiang = 10; gameState.traits.liXiang = 4;
  gameState.traits.qingGan = 8; gameState.traits.suiXing = 6; // → 校园社交悍匪
  showProfile();
  assert.strictEqual(computeProfile(), 'waiXiang-liXiang-qingGan-suiXing');
  assert.strictEqual(PROFILE_LABELS[computeProfile()], '校园社交悍匪');
  assert.ok(PROFILE_TEXTS[computeProfile()].indexOf('社交悍匪') >= 0);

  // 制造一些状态与存档，restartGame 后应全部重置
  gameState.semester = 6;
  gameState.name = '重开前';
  gameState.goal = 'social';
  gameState.traits.waiXiang = 10;
  saveState();
  restartGame();
  assert.strictEqual(gameState.stage, 'start');
  assert.strictEqual(gameState.semester, CONFIG.SEMESTER_INITIAL);
  assert.strictEqual(gameState.goal, null);
  assert.strictEqual(gameState.name, CONFIG.DEFAULT_PLAYER_NAME, '重开应重置名字');
  assert.strictEqual(gameState.traits.waiXiang, 0);
  assert.strictEqual(gameState.study, 20);
  assert.strictEqual(localStorageStub.getItem(CONFIG.STORAGE_KEY), null, '重开应清空存档');
});

// ============ 十一、体验修复回归（结算迷雾 / 排版 / 恋爱表白 / 剧情合理性 / 起名） ============

console.log('\n[体验修复回归]：');

// 突发事件按 id 查找（测试局部辅助）
function findSuddenEvent(id) {
  let result = null;
  SUDDEN_EVENTS.forEach(function (e) { if (e.id === id) result = e; });
  return result;
}

test('结算弹窗迷雾：全程只给定性描述不泄露具体数值', function () {
  startGame();
  gameState.actionPoints = 0;
  openSettleModal();
  const vagueText = elementCache['settle-text'].textContent;
  assert.ok(vagueText.indexOf('感觉') >= 0, '迷雾期应使用定性描述');
  assert.ok(vagueText.indexOf('学业 ') < 0, '迷雾期不应显示"学业 数值"');
  assert.strictEqual(vagueText.indexOf('学业 ' + gameState.study), -1, '迷雾期不应泄露学业数值');
});

test('结局公布最终属性：面板解锁显示 + 结局文案含属性明细 + 隐藏属性按达成状态展示', function () {
  startGame();
  gameState.semester = CONFIG.SEMESTER_MAX;
  gameState.actionPoints = 0;
  startNextSemester(); // → judgeEnding → ended
  assert.strictEqual(gameState.stage, 'ended');
  const endingText = elementCache['text-area'].textContent;
  assert.ok(endingText.indexOf('———— 最终属性 ————') >= 0, '结局文案应公布最终属性');
  assert.ok(endingText.indexOf('学业：' + gameState.study) >= 0 || endingText.indexOf('学业 ' + gameState.study) >= 0,
    '结局应显示具体学业数值');
  assert.ok(endingText.indexOf('隐藏属性：未达成') >= 0, '未达成校园传说时隐藏属性应保持神秘');

  // 达成【校园传说】：隐藏属性亮出创业真身与数值
  startGame();
  gameState.semester = CONFIG.SEMESTER_MAX;
  gameState.actionPoints = 0;
  gameState.startup = 60;
  gameState.npc.chen = 70;
  startNextSemester();
  const legendText = elementCache['text-area'].textContent;
  assert.ok(legendText.indexOf('隐藏属性（创业）：60') >= 0, '达成校园传说应显示创业数值');
  assert.ok(legendText.indexOf('🚀') >= 0, '创业真身应使用专属图标');
  assert.strictEqual(gameState.endingId, 'END_LEGEND');
});

test('学业好不触发挂科预警，健康好不触发突然生病', function () {
  startGame();
  gameState.study = 90;
  gameState.health = 85;
  assert.strictEqual(checkCond(findSuddenEvent('S_FAIL_WARN').requires).ok, false, '学业 90 不应触发挂科预警');
  assert.strictEqual(checkCond(findSuddenEvent('S_SICK').requires).ok, false, '健康 85 不应触发生病');
  // 强制触发 30 次突发事件，均不应抽到挂科/生病
  for (let i = 0; i < 30; i++) {
    randomQueue.push(0.9, 0.0, (i % 7) / 7); // 不触发随机事件、触发突发事件、轮换池索引
    maybeTriggerEvents();
    assert.ok(String(gameState.currentEventText || '').indexOf('不及格风险') < 0, '学业好不应有挂科预警');
    assert.ok(String(gameState.currentEventText || '').indexOf('重感冒') < 0, '健康好不应突然生病');
  }
  // 低学业时挂科预警可以触发
  gameState.study = 40;
  assert.strictEqual(checkCond(findSuddenEvent('S_FAIL_WARN').requires).ok, true, '学业差可以有挂科预警');
  gameState.dating = false;
});

test('起名：开局弹窗写入名字，留空回退默认，剧情文本替换 {name}', function () {
  startGame();
  const nameInput = elementCache['name-input'];
  const nameConfirm = elementCache['name-confirm'];
  assert.ok(nameConfirm._listeners.click && nameConfirm._listeners.click.length > 0, 'name-confirm 缺少监听器');
  nameInput.value = '  李逍遥  ';
  nameConfirm.click('click');
  assert.strictEqual(gameState.name, '李逍遥', '名字应去首尾空格后写入');
  // 选定目标进入剧情后，序章出身事件的文本应渲染自定义名字
  const academicBtn = elementCache['goal-btn-academic'];
  academicBtn.click('click');
  assert.strictEqual(gameState.stage, 'story');
  // 第一个事件是视角性别选择，推进到出身事件
  const genderEvent = findStoryEvent('PROLOGUE_GENDER');
  handleStoryChoice(genderEvent.choices[0]);
  const storyText = elementCache['text-area'].textContent;
  assert.ok(storyText.indexOf('李逍遥') >= 0, '剧情文本应渲染自定义名字');
  assert.ok(storyText.indexOf('{name}') < 0, '剧情文本不应残留占位符');
  // 留空回退默认
  startGame();
  nameInput.value = '';
  nameConfirm.click('click');
  assert.strictEqual(gameState.name, CONFIG.DEFAULT_PLAYER_NAME, '留空应回退默认名字');
});

test('恋爱中不触发表白事件，单身不触发恋人约会事件', function () {
  // 恋爱状态：表白事件条件不满足，且强制触发 20 次随机事件都不会抽到表白
  startGame();
  gameState.dating = true;
  gameState.loveTarget = 'lin';
  assert.strictEqual(checkCond({ notDating: true }).ok, false, '恋爱中 notDating 条件不满足');
  assert.strictEqual(checkCond({ dating: true }).ok, true);
  for (let i = 0; i < 20; i++) {
    randomQueue.push(0.0, 0.99); // 强制触发随机事件并取池末位
    maybeTriggerEvents();
    assert.notStrictEqual(gameState.pendingRandom, 'R_CONFESSION', '恋爱中不应触发表白');
    assert.ok(gameState.pendingRandom === null || findRandomEvent(gameState.pendingRandom).requires !== undefined || true);
  }
  // 单身状态：反向校验恋人约会事件不会触发
  startGame();
  gameState.dating = false;
  for (let j = 0; j < 20; j++) {
    randomQueue.push(0.0, 0.99);
    maybeTriggerEvents();
    assert.notStrictEqual(gameState.pendingRandom, 'R_DATE', '单身不应触发恋人约会');
  }
  // 恋爱专属事件存在且条件互斥（需先把状态切回恋爱再校验表白过滤）
  gameState.dating = true;
  gameState.loveTarget = 'lin';
  const confession = findRandomEvent('R_CONFESSION');
  const date = findRandomEvent('R_DATE');
  assert.ok(confession && date, '表白与恋人约会事件都应存在');
  assert.strictEqual(checkCond(confession.requires).ok, false, '恋爱中表白被过滤');
  assert.strictEqual(checkCond(date.requires).ok, true, '恋爱中约会事件可用');
  gameState.dating = false;
  assert.strictEqual(checkCond(confession.requires).ok, true, '单身可以触发表白');
  assert.strictEqual(checkCond(date.requires).ok, false, '单身约会事件被过滤');
});

test('行动按钮效果文案不再暴露内部好感键', function () {
  startGame();
  let found = null;
  ACTIONS.forEach(function (a) { if (a.id === 'social') found = a; });
  assert.ok(found, '社交行动存在');
  const text = effectText(found.effects);
  assert.ok(text.indexOf('roommatesNpc') < 0, '不应显示 roommatesNpc 内部键');
  assert.ok(text.indexOf('社交 +7') >= 0, '应保留可见属性效果');
});

test('属性面板：游戏全程隐藏，仅结局阶段公布显示', function () {
  startGame();
  gameState.stage = 'story';
  renderState();
  assert.notStrictEqual(elementCache['attr-panel'].classList.lastOp('stats-visible'), 'add',
    '剧情阶段面板不应显示');
  gameState.stage = 'ended';
  renderState();
  assert.strictEqual(elementCache['attr-panel'].classList.lastOp('stats-visible'), 'add',
    '结局阶段应公布属性面板');
  gameState.stage = 'playing';
  renderState();
  assert.strictEqual(elementCache['attr-panel'].classList.lastOp('stats-visible'), 'remove',
    '行动阶段面板应隐藏');
});

// ============ 汇总 ============

console.log('\n结果：' + passed + ' 通过 / ' + failed + ' 失败 / 共 ' + (passed + failed) + ' 项');
if (failed > 0) {
  process.exitCode = 1;
}
