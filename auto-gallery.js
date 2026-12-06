// 《大学人生模拟器》全图鉴自动通关演示脚本
// ============================================================
// 运行方式：node auto-gallery.js（需要 Node.js，无需浏览器）
//
// 这个脚本做什么：
//   以"真实游玩"的方式自动打完 10 局策略局，集齐全部 17 个结局图鉴。
//   脚本只做"选择"（剧情选项 / 行动分配 / 随机事件抉择），
//   不直接修改任何属性数值——所有数值都由游戏引擎正常结算产生，
//   因此它能证明：17 个结局全部可以通过正常游玩达成。
//
// 分享说明：
//   - 使用内存桩模拟浏览器环境，不会读写你浏览器里的真实存档
//   - 每局打法都写在 RUNS 配置里，想改策略直接改对应局的
//     picks（剧情选项）和 actions（每学期 3 个行动点）即可
// ============================================================

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ============ 浏览器环境桩（与 test.js 同思路） ============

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
const storageData = {}; // 内存版 localStorage：不碰真实存档
const localStorageStub = {
  getItem: function (k) {
    return Object.prototype.hasOwnProperty.call(storageData, k) ? storageData[k] : null;
  },
  setItem: function (k, v) { storageData[k] = String(v); },
  removeItem: function (k) { delete storageData[k]; }
};

// 可控随机：默认 0.9（跳过随机/突发事件、概率选项走兜底结果）；
// 需要触发时由驱动程序向 rollQueue 精确注入骰子值
const rollQueue = [];

const sandbox = {
  console: console,
  document: {
    body: makeElement(),
    getElementById: function (id) {
      if (!elementCache[id]) elementCache[id] = makeElement();
      return elementCache[id];
    },
    createElement: function () { return makeElement(); }
  },
  localStorage: localStorageStub,
  window: {},
  setInterval: function () { return 0; },
  clearInterval: function () {},
  setTimeout: function () { return 0; },
  clearTimeout: function () {},
  Audio: function () { return makeElement(); }
};
sandbox.Math = Object.assign(Object.create(Math), {
  random: function () { return rollQueue.length > 0 ? rollQueue.shift() : 0.9; }
});

const ctx = vm.createContext(sandbox);
['config.js', 'data.js', 'game.js'].forEach(function (file) {
  const code = fs.readFileSync(path.join(__dirname, file), 'utf8');
  vm.runInContext(code, ctx, { filename: file });
});

const game = vm.runInContext(
  '({ CONFIG: CONFIG, NPCS: NPCS, ACTIONS: ACTIONS, ENDINGS: ENDINGS, ' +
  'gameState: gameState, checkCond: checkCond, findEnding: findEnding, ' +
  'findStoryEvent: findStoryEvent, findRandomEvent: findRandomEvent, resolveEvent: resolveEvent, ' +
  'getSemesterName: getSemesterName, handleAction: handleAction, ' +
  'handleStoryChoice: handleStoryChoice, handleRandomChoice: handleRandomChoice, ' +
  'advanceAfterStory: advanceAfterStory, startGame: startGame, ' +
  'getUnlockedEndings: getUnlockedEndings })',
  ctx
);

const CONFIG = game.CONFIG;
const gameState = game.gameState;

// ============ 十局打法配置 ============
// picks：事件ID → 选项文案关键词（未配置的事件自动选第一个可选选项）
// actions：8 个学期，每学期 3 个行动点（study/social/health/money/love/mood）
// semRolls：某学期行动阶段开始时的骰子 [随机事件掷骰, 突发事件掷骰, 池内挑选]
// choiceRolls：'事件ID:选项文案' → 概率结果掷骰（<chance 即成功）

const RUNS = [
  {
    key: 'A', title: '人生赢家局',
    desc: '德智体美劳全面发展：学业+社交+恋爱+搞钱四线开花，顺路把「继承家业」「社交达人」「学术大佬」一起收了',
    goal: 'money',
    picks: {
      'PROLOGUE_ORIGIN': '大城市', 'PROLOGUE_MAJOR': '计算机',
      'E1_DORM': '热情打招呼', 'E1_CLASS': '竞选学习委员', 'E1_CLUB': '编程协会',
      'E1_MATH': '找学霸请教', 'E1_DOUBLE11': '只买必需品',
      'E2_LOVE': '去街舞社看排练', 'E2_LOVE_SU': '一起搬并留下排练',
      'E2_CONFESS_STREET': '鼓起勇气，先表白',
      'E2_PARTTIME': '发传单', 'E2_CONFLICT': '委婉提醒', 'E2_TRANSFER': '忍着继续学',
      'E3_CET': '认真备考', 'E3_LOVEDATE': '去游乐园', 'E3_STARTUP': '只投钱不参与',
      'E4_MAJOR': '选热门方向', 'E4_LOVECRISIS': '主动道歉', 'E4_LAB': '加入实验室',
      'E5_SOUL': '坚持初心', 'E5_FUTURE': '直通就业', 'E5_JOBFAIR': '投大厂',
      'E5_MEETPARENTS': '去', 'E6_THESIS': '认真准备开题',
      'E6_INTERN': '去大城市实习', 'E6_TRIP': '算了，穷',
      'VAC_WINTER': '转移话题', 'VAC_SUMMER': '找份实习',
      'VAC_WINTER_CAMPUS': '接一份寒假勤工俭学', 'VAC_SUMMER_DRIVE': '摆摊卖冰粉练胆子',
      'VAC_WINTER_TRIP': '和老友去邻市看雪', 'VAC_WINTER_REUNION': '大方聊聊近况'
    },
    choiceRolls: { 'E5_JOBFAIR:投大厂': 0.1 }, // 大厂 offer 必中（+2000，凑够 10000 继承家业）
    actions: [
      ['study', 'social', 'money'], ['study', 'social', 'money'],
      ['money', 'love', 'money'], ['study', 'social', 'money'],
      ['money', 'love', 'money'], ['study', 'social', 'money'],
      ['money', 'love', 'money'], ['study', 'money', 'money']
    ],
    expect: ['人生赢家', '继承家业', '社交达人', '学术大佬']
  },
  {
    key: 'B', title: '细水长流局',
    desc: '图书馆同桌线：和林晚从借笔到告白，恋爱值拉满、学业不掉队，稳稳 hit「细水长流」',
    goal: 'social',
    picks: {
      'PROLOGUE_ORIGIN': '小县城', 'PROLOGUE_MAJOR': '汉语言文学',
      'E1_DORM': '热情打招呼', 'E1_CLASS': '竞选学习委员', 'E1_CLUB': '编程协会',
      'E1_MATH': '找学霸请教', 'E1_DOUBLE11': '只买必需品',
      'E2_LOVE': '照常去图书馆自习', 'E2_LOVE_LIN': '留纸条',
      'E2_CONFESS_LIBRARY': '主动告白',
      'E2_PARTTIME': '不去，学业要紧', 'E2_CONFLICT': '委婉提醒', 'E2_TRANSFER': '忍着继续学',
      'E3_CET': '认真备考', 'E3_LOVEDATE': '图书馆学习', 'E3_STARTUP': '拒绝',
      'E4_MAJOR': '选自己感兴趣的方向', 'E4_LOVECRISIS': '主动道歉', 'E4_LAB': '婉拒',
      'E5_SOUL': '坚持初心', 'E5_FUTURE': '听TA的建议', 'E5_MEETPARENTS': '去',
      'E6_THESIS': '认真准备开题', 'E6_INTERN': '本地实习', 'E6_TRIP': '算了，穷',
      'VAC_WINTER': '实话实说', 'VAC_SUMMER': '找份实习',
      'VAC_WINTER_CAMPUS': '约同样留校的同学跨年', 'VAC_SUMMER_DRIVE': '报驾校，冲刺科目二',
      'VAC_WINTER_TRIP': '在家陪爸妈置办年货', 'VAC_WINTER_REUNION': '大方聊聊近况'
    },
    actions: [
      ['study', 'health', 'mood'], ['study', 'love', 'health'],
      ['love', 'study', 'health'], ['love', 'study', 'health'],
      ['love', 'study', 'health'], ['study', 'love', 'health'],
      ['love', 'study', 'health'], ['study', 'love', 'health']
    ],
    expect: ['细水长流']
  },
  {
    key: 'C', title: '恋爱脑局',
    desc: '为爱痴狂：学业摆烂、恋爱拉满，「恋爱脑」专属剧本（注意别触发毕业旅行）',
    goal: 'social',
    picks: {
      'PROLOGUE_ORIGIN': '大城市', 'PROLOGUE_MAJOR': '工商管理',
      'E1_DORM': '拿出零食分给大家', 'E1_CLASS': '不参与，低头记笔记', 'E1_CLUB': '街舞社',
      'E1_MATH': '摆烂', 'E1_DOUBLE11': '跟着买',
      'E2_LOVE': '去街舞社看排练', 'E2_LOVE_SU': '一起搬并留下排练',
      'E2_CONFESS_STREET': '鼓起勇气，先表白',
      'E2_PARTTIME': '不去，学业要紧', 'E2_CONFLICT': '委婉提醒', 'E2_TRANSFER': '忍着继续学',
      'E3_CET': '不考了', 'E3_LOVEDATE': '去游乐园', 'E3_STARTUP': '拒绝',
      'E4_MAJOR': '选自己感兴趣的方向', 'E4_LOVECRISIS': '主动道歉', 'E4_LAB': '婉拒',
      'E5_SOUL': '坚持初心', 'E5_FUTURE': '听TA的建议', 'E5_MEETPARENTS': '去',
      'E6_THESIS': '糊弄过去', 'E6_INTERN': '不实习', 'E6_TRIP': '算了，穷',
      'E7_DEFENSE': '摆烂',
      'VAC_WINTER': '实话实说', 'VAC_SUMMER': '宅家躺平',
      'VAC_WINTER_CAMPUS': '约同样留校的同学跨年', 'VAC_SUMMER_DRIVE': '报驾校，冲刺科目二',
      'VAC_WINTER_TRIP': '在家陪爸妈置办年货', 'VAC_WINTER_REUNION': '低调喝酒，听大家说'
    },
    actions: [
      ['social', 'health', 'mood'], ['love', 'social', 'health'],
      ['love', 'social', 'health'], ['love', 'social', 'health'],
      ['love', 'health', 'mood'], ['love', 'health', 'mood'],
      ['love', 'health', 'mood'], ['love', 'health', 'mood']
    ],
    expect: ['恋爱脑']
  },
  {
    key: 'D', title: '摆烂负债局',
    desc: '一局三吃：钱包干穿地心（负债累累）+ 学业健康双低（延毕五年）+ 心态超好（摆烂之王）',
    goal: 'money',
    picks: {
      'PROLOGUE_ORIGIN': '农村', 'PROLOGUE_MAJOR': '土木工程',
      'E1_DORM': '默默收拾自己的床铺', 'E1_CLASS': '不参与，低头记笔记', 'E1_CLUB': '学生会',
      'E1_MATH': '摆烂', 'E1_DOUBLE11': '跟着买',
      'E2_LOVE': '去街舞社看排练', 'E2_LOVE_SU': '找借口离开',
      'E2_PARTTIME': '发传单', 'E2_CONFLICT': '戴耳塞忍了', 'E2_TRANSFER': '忍着继续学',
      'E3_CET': '不考了', 'E3_STARTUP': '只投钱不参与',
      'E4_MAJOR': '随大流', 'E4_LAB': '婉拒',
      'E5_SOUL': '坚持初心', 'E5_FUTURE': '先躺平再说',
      'E6_THESIS': '糊弄过去', 'E6_INTERN': '不实习', 'E6_TRIP': '算了，穷',
      'E7_DEFENSE': '摆烂',
      'VAC_WINTER': '转移话题', 'VAC_SUMMER': '宅家躺平',
      'VAC_WINTER_CAMPUS': '约同样留校的同学跨年', 'VAC_SUMMER_DRIVE': '报驾校，冲刺科目二',
      'VAC_WINTER_TRIP': '和老友去邻市看雪', 'VAC_WINTER_REUNION': '低调喝酒，听大家说'
    },
    // 第 7、8 学期行动阶段：跳过随机事件 → 触发突发事件 → 挑中「生病」（砸健康凑延毕）
    semRolls: { 7: [0.9, 0.1, 0.0], 8: [0.9, 0.1, 0.0] },
    actions: [
      ['mood', 'mood', 'mood'], ['mood', 'mood', 'mood'],
      ['mood', 'mood', 'mood'], ['mood', 'mood', 'mood'],
      ['mood', 'mood', 'mood'], ['mood', 'mood', 'mood'],
      ['mood', 'mood', 'mood'], ['mood', 'mood', 'mood']
    ],
    expect: ['负债累累', '延毕五年', '摆烂之王']
  },
  {
    key: 'E', title: '平凡之路局',
    desc: '什么都不突出：所有结局条件都差一口气，触发兜底结局「平凡之路」',
    goal: 'social',
    picks: {
      'PROLOGUE_ORIGIN': '大城市', 'PROLOGUE_MAJOR': '计算机',
      'E1_DORM': '默默收拾自己的床铺', 'E1_CLASS': '不参与，低头记笔记', 'E1_CLUB': '街舞社',
      'E1_MATH': '自己死磕', 'E1_DOUBLE11': '只买必需品',
      'E2_LOVE': '照常去图书馆自习', 'E2_LOVE_LIN': '主动借笔搭话',
      'E2_CONFESS_LIBRARY': '把话咽回去',
      'E2_PARTTIME': '不去，学业要紧', 'E2_CONFLICT': '委婉提醒', 'E2_TRANSFER': '忍着继续学',
      'E3_CET': '不考了', 'E3_STARTUP': '拒绝',
      'E4_MAJOR': '选热门方向', 'E4_LAB': '婉拒',
      'E5_SOUL': '坚持初心', 'E5_FUTURE': '先躺平再说',
      'E6_THESIS': '认真准备开题', 'E6_INTERN': '不实习', 'E6_TRIP': '算了，穷',
      'VAC_WINTER': '转移话题', 'VAC_SUMMER': '宅家躺平',
      'VAC_WINTER_CAMPUS': '约同样留校的同学跨年', 'VAC_SUMMER_DRIVE': '报驾校，冲刺科目二',
      'VAC_WINTER_TRIP': '在家陪爸妈置办年货', 'VAC_WINTER_REUNION': '低调喝酒，听大家说'
    },
    actions: [
      ['study', 'social', 'mood'], ['study', 'social', 'mood'],
      ['health', 'mood', 'mood'], ['study', 'social', 'mood'],
      ['health', 'mood', 'mood'], ['health', 'mood', 'mood'],
      ['health', 'mood', 'mood'], ['mood', 'mood', 'mood']
    ],
    expect: ['平凡之路']
  },
  {
    key: 'F', title: '校园传说局',
    desc: '创业线：拉陈嘉树合伙 → 摆摊练胆 → 跟赵启明创业，创业值 53 过门槛，「校园传说」+「中国好室友」双收',
    goal: 'money',
    picks: {
      'PROLOGUE_ORIGIN': '大城市', 'PROLOGUE_MAJOR': '计算机',
      'E1_DORM': '热情打招呼', 'E1_CLASS': '竞选班长', 'E1_CLUB': '学生会',
      'E1_MATH': '找学霸请教', 'E1_DOUBLE11': '倒卖赚差价',
      'E2_LOVE': '去街舞社看排练', 'E2_LOVE_SU': '一起搬并留下排练',
      'E2_CONFESS_STREET': '把心动收进心底',
      'E2_PARTTIME': '发传单', 'E2_CONFLICT': '干脆开个宿舍夜谈', 'E2_TRANSFER': '忍着继续学',
      'E3_CET': '认真备考', 'E3_STARTUP': '拉陈嘉树合伙',
      'E4_MAJOR': '选热门方向', 'E4_LAB': '婉拒',
      'E5_SOUL': '坚持初心', 'E5_FUTURE': '跟着赵启明创业',
      'E6_THESIS': '认真准备开题', 'E6_INTERN': '本地实习', 'E6_TRIP': '算了，穷',
      'VAC_WINTER': '转移话题', 'VAC_SUMMER': '找份实习',
      'VAC_WINTER_CAMPUS': '接一份寒假勤工俭学', 'VAC_SUMMER_DRIVE': '摆摊卖冰粉练胆子',
      'VAC_WINTER_TRIP': '和老友去邻市看雪', 'VAC_WINTER_REUNION': '大方聊聊近况'
    },
    actions: [
      ['social', 'social', 'money'], ['social', 'social', 'money'],
      ['money', 'social', 'study'], ['social', 'money', 'study'],
      ['money', 'social', 'study'], ['social', 'money', 'study'],
      ['money', 'social', 'study'], ['money', 'social', 'study']
    ],
    expect: ['校园传说', '中国好室友', '社交达人', '学术大佬']
  },
  {
    key: 'G', title: '双星直博局',
    desc: '学术巅峰：和顾言组队恋爱、进王教授实验室、狂刷学习行动 —— 「双星学术」+「直博之路」一次拿下',
    goal: 'academic',
    picks: {
      'PROLOGUE_ORIGIN': '大城市', 'PROLOGUE_MAJOR': '计算机',
      'E1_DORM': '拿出零食分给大家', 'E1_CLASS': '竞选学习委员', 'E1_CLUB': '编程协会',
      'E1_MATH': '找学霸请教', 'E1_DOUBLE11': '只买必需品',
      'E2_LOVE': '参加跨专业小组作业', 'E2_LOVE_GU': '主动承担并按时交付',
      'E2_CONFESS_PROJECT': '答应他',
      'E2_PARTTIME': '不去，学业要紧', 'E2_CONFLICT': '委婉提醒', 'E2_TRANSFER': '忍着继续学',
      'E3_CET': '认真备考', 'E3_LOVEDATE': '图书馆学习', 'E3_STARTUP': '拒绝',
      'E4_MAJOR': '选热门方向', 'E4_LOVECRISIS': '主动道歉', 'E4_LAB': '加入实验室',
      'E5_SOUL': '坚持初心', 'E5_FUTURE': '全力考研', 'E5_MEETPARENTS': '去',
      'E6_THESIS': '认真准备开题', 'E6_INTERN': '本地实习', 'E6_TRIP': '算了，穷',
      'VAC_WINTER': '实话实说', 'VAC_SUMMER': '找份实习',
      'VAC_WINTER_CAMPUS': '泡图书馆预习下学期', 'VAC_SUMMER_DRIVE': '跟老师做暑期项目',
      'VAC_WINTER_TRIP': '在家陪爸妈置办年货', 'VAC_WINTER_REUNION': '低调喝酒，听大家说'
    },
    actions: [
      ['study', 'study', 'study'], ['study', 'study', 'study'],
      ['study', 'study', 'study'], ['study', 'study', 'study'],
      ['study', 'study', 'study'], ['study', 'study', 'health'],
      ['study', 'study', 'health'], ['study', 'mood', 'mood']
    ],
    expect: ['双星学术', '直博之路']
  },
  {
    key: 'H', title: '中国好室友局',
    desc: '社交机器：24 点行动全点社交 + 宿舍夜谈解锁「四人帮」，三位室友好感全破 60',
    goal: 'social',
    picks: {
      'PROLOGUE_ORIGIN': '大城市', 'PROLOGUE_MAJOR': '计算机',
      'E1_DORM': '热情打招呼', 'E1_CLASS': '竞选班长', 'E1_CLUB': '学生会',
      'E1_MATH': '找学霸请教', 'E1_DOUBLE11': '只买必需品',
      'E2_LOVE': '去街舞社看排练', 'E2_LOVE_SU': '一起搬并留下排练',
      'E2_CONFESS_STREET': '把心动收进心底',
      'E2_PARTTIME': '不去，学业要紧', 'E2_CONFLICT': '干脆开个宿舍夜谈', 'E2_TRANSFER': '忍着继续学',
      'E3_CET': '认真备考', 'E3_STARTUP': '拒绝',
      'E4_MAJOR': '选热门方向', 'E4_LAB': '婉拒',
      'E5_SOUL': '坚持初心', 'E5_FUTURE': '直通就业', 'E5_JOBFAIR': '投中小企业',
      'E6_THESIS': '认真准备开题', 'E6_INTERN': '本地实习', 'E6_TRIP': '算了，穷',
      'VAC_WINTER': '实话实说', 'VAC_SUMMER': '找份实习',
      'VAC_WINTER_CAMPUS': '接一份寒假勤工俭学', 'VAC_SUMMER_DRIVE': '摆摊卖冰粉练胆子',
      'VAC_WINTER_TRIP': '和老友去邻市看雪', 'VAC_WINTER_REUNION': '大方聊聊近况'
    },
    actions: [
      ['social', 'social', 'social'], ['social', 'social', 'social'],
      ['social', 'social', 'social'], ['social', 'social', 'social'],
      ['social', 'social', 'social'], ['social', 'social', 'social'],
      ['social', 'social', 'social'], ['social', 'social', 'social']
    ],
    expect: ['中国好室友', '社交达人']
  },
  {
    key: 'I', title: '孤独学霸局',
    desc: '社交归零学业拉满：「孤独学霸」—— 优秀毕业生名单第一个，毕业照站最边上',
    goal: 'academic',
    picks: {
      'PROLOGUE_ORIGIN': '小县城', 'PROLOGUE_MAJOR': '计算机',
      'E1_DORM': '默默收拾自己的床铺', 'E1_CLASS': '不参与，低头记笔记', 'E1_CLUB': '编程协会',
      'E1_MATH': '自己死磕', 'E1_DOUBLE11': '只买必需品',
      'E2_LOVE': '照常去图书馆自习', 'E2_LOVE_LIN': '主动借笔搭话',
      'E2_CONFESS_LIBRARY': '把话咽回去',
      'E2_PARTTIME': '不去，学业要紧', 'E2_CONFLICT': '戴耳塞忍了', 'E2_TRANSFER': '忍着继续学',
      'E3_CET': '认真备考', 'E3_STARTUP': '拒绝',
      'E4_MAJOR': '选热门方向', 'E4_LAB': '加入实验室',
      'E5_SOUL': '坚持初心', 'E5_FUTURE': '全力考研',
      'E6_THESIS': '认真准备开题', 'E6_INTERN': '本地实习', 'E6_TRIP': '算了，穷',
      'VAC_WINTER': '实话实说', 'VAC_SUMMER': '宅家躺平',
      'VAC_WINTER_CAMPUS': '泡图书馆预习下学期', 'VAC_SUMMER_DRIVE': '跟老师做暑期项目',
      'VAC_WINTER_TRIP': '在家陪爸妈置办年货', 'VAC_WINTER_REUNION': '低调喝酒，听大家说'
    },
    // 大一~大三上每学期 3 点全点学习：保证大三暑假前王教授好感 ≥30（解锁暑期项目）
    actions: [
      ['study', 'study', 'study'], ['study', 'study', 'study'],
      ['study', 'study', 'study'], ['study', 'study', 'study'],
      ['study', 'study', 'study'], ['study', 'mood', 'mood'],
      ['study', 'health', 'mood'], ['health', 'mood', 'mood']
    ],
    expect: ['孤独学霸']
  },
  {
    key: 'Y', title: '热烈青春局',
    desc: '街舞社阳光线：和苏晴一起疯、毕业旅行海边跳舞，顺手开个账号 —— 「热烈青春」+「网红之路」双收',
    goal: 'social',
    picks: {
      'PROLOGUE_ORIGIN': '大城市', 'PROLOGUE_MAJOR': '计算机',
      'E1_DORM': '拿出零食分给大家', 'E1_CLASS': '竞选班长', 'E1_CLUB': '街舞社',
      'E1_MATH': '找学霸请教', 'E1_DOUBLE11': '只买必需品',
      'E2_LOVE': '去街舞社看排练', 'E2_LOVE_SU': '一起搬并留下排练',
      'E2_CONFESS_STREET': '鼓起勇气，先表白',
      'E2_PARTTIME': '发传单', 'E2_CONFLICT': '委婉提醒', 'E2_TRANSFER': '忍着继续学',
      'E3_CET': '不考了', 'E3_LOVEDATE': '去游乐园', 'E3_STARTUP': '拒绝',
      'E4_MAJOR': '选自己感兴趣的方向', 'E4_LOVECRISIS': '主动道歉', 'E4_LAB': '婉拒',
      'E5_SOUL': '坚持初心', 'E5_FUTURE': '做自媒体', 'E5_MEETPARENTS': '去',
      'E6_THESIS': '认真准备开题', 'E6_INTERN': '本地实习', 'E6_TRIP': '去！',
      'E7_DEFENSE': '摆烂',
      'VAC_WINTER': '实话实说', 'VAC_SUMMER': '找份实习',
      'VAC_WINTER_CAMPUS': '接一份寒假勤工俭学', 'VAC_SUMMER_DRIVE': '报驾校，冲刺科目二',
      'VAC_WINTER_TRIP': '在家陪爸妈置办年货', 'VAC_WINTER_REUNION': '大方聊聊近况'
    },
    actions: [
      ['social', 'health', 'mood'], ['love', 'social', 'health'],
      ['love', 'social', 'health'], ['social', 'health', 'mood'],
      ['love', 'health', 'mood'], ['social', 'health', 'mood'],
      ['mood', 'mood', 'mood'], ['mood', 'mood', 'mood']
    ],
    expect: ['热烈青春', '网红之路', '社交达人']
  }
];

// ============ 自动游玩驱动 ============

// 取"当前可选"的选项（隐藏且条件不满足的剔除，与 UI 渲染一致）
function availableChoices(resolved) {
  const out = [];
  (resolved.choices || []).forEach(function (choice) {
    const cond = game.checkCond(choice.requires);
    if (choice.hidden && !cond.ok) return;
    out.push({ choice: choice, ok: cond.ok });
  });
  return out;
}

// 按 run.picks 的文案关键词选选项；没配置或匹配不到时选第一个可选选项
function pickChoice(run, eventId, resolved) {
  const avail = availableChoices(resolved);
  if (avail.length === 0) return null;
  const want = run.picks && run.picks[eventId];
  if (want) {
    for (let i = 0; i < avail.length; i++) {
      if (avail[i].ok && avail[i].choice.label.indexOf(want) >= 0) {
        return avail[i].choice;
      }
    }
    console.log('    ⚠ 事件 ' + eventId + ' 找不到选项「' + want + '」，回退首个可选项');
  }
  for (let j = 0; j < avail.length; j++) {
    if (avail[j].ok) return avail[j].choice;
  }
  return null;
}

// 单局自动游玩，返回本局新收集的结局名数组
function playRun(run) {
  delete storageData[CONFIG.STORAGE_KEY]; // 清掉上一局的人生存档（图鉴保留，跨局收集）
  const before = game.getUnlockedEndings().slice();
  const actionUsed = {}; // 学期 → 已用行动点数

  game.startGame(run.goal);

  let guard = 0;
  while (gameState.stage !== 'ended' && guard++ < 5000) {
    if (gameState.stage === 'story') {
      const eventId = gameState.storyQueue[0];
      const event = game.findStoryEvent(eventId);
      const resolved = game.resolveEvent(event);
      const choice = pickChoice(run, eventId, resolved);
      const isLastStory = gameState.storyQueue.length === 1;
      // 本学期最后一个剧情选择前：注入行动阶段的骰子（随机/突发事件控制）
      if (isLastStory && run.semRolls && run.semRolls[gameState.semester]) {
        rollQueue.push.apply(rollQueue, run.semRolls[gameState.semester]);
      }
      if (!choice) {
        // 纯叙事事件（无选项）：模拟"继续"按钮 → 推进队列
        gameState.storyQueue.shift();
        game.advanceAfterStory();
      } else {
        // 概率选项：按配置注入骰子（未配置走兜底 0.9）
        if (choice.outcomes && choice.outcomes.length > 0 &&
            run.choiceRolls && run.choiceRolls[eventId + ':' + choice.label] !== undefined) {
          rollQueue.push(run.choiceRolls[eventId + ':' + choice.label]);
        }
        game.handleStoryChoice(choice);
      }
    } else if (gameState.stage === 'playing') {
      if (gameState.pendingRandom) {
        // 行动阶段挂起的随机事件（捡钱包/被表白/恋人约会等）
        const ev = game.findRandomEvent(gameState.pendingRandom);
        const choice = pickChoice(run, ev.id, ev);
        if (choice) game.handleRandomChoice(choice);
        else gameState.pendingRandom = null;
      } else if (gameState.actionPoints > 0) {
        // 按打法配置分配行动点
        const sem = gameState.semester;
        if (actionUsed[sem] === undefined) actionUsed[sem] = 0;
        const plan = (run.actions && run.actions[sem - 1]) || [];
        let actionId = plan[actionUsed[sem]] || run.fill || 'mood';
        let action = game.ACTIONS.filter(function (a) { return a.id === actionId; })[0];
        // 条件不满足（如恋爱行动需先脱单）时回退"休息"
        if (!action || !game.checkCond(action.requires).ok) {
          action = game.ACTIONS.filter(function (a) { return a.id === 'mood'; })[0];
        }
        actionUsed[sem] += 1;
        game.handleAction(action);
      } else {
        // 行动点耗尽 → 结算弹窗（第 4 学期末可能先弹属性迷雾）
        const fogShown = elementCache['fog-modal'].classList.lastOp('hidden') === 'remove';
        if (fogShown) {
          elementCache['fog-skip'].click('click'); // "继续迷茫"直接进入下学期
        } else {
          elementCache['settle-next'].click('click'); // "进入下一学期"
        }
      }
    } else {
      break; // 异常状态兜底
    }
  }

  if (gameState.stage !== 'ended') {
    throw new Error('[' + run.title + '] 未能在预期步数内到达结局');
  }

  const after = game.getUnlockedEndings();
  const fresh = after.filter(function (n) { return before.indexOf(n) < 0; });
  return { fresh: fresh, total: after.length };
}

// ============ 导出（供 auto-cloud-gallery.js 等云端脚本复用驱动逻辑） ============

module.exports = {
  RUNS: RUNS,
  playRun: playRun,
  game: game,
  gameState: gameState,
  storageData: storageData
};

// ============ 主流程：十局连打 → 全图鉴（直接运行本文件时执行） ============

if (require.main === module) {

console.log('《大学人生模拟器》全图鉴自动通关演示');
console.log('（真实游玩模拟：只做选择、不改数值，共 ' + RUNS.length + ' 局策略局）\n');

const results = [];
RUNS.forEach(function (run) {
  const r = playRun(run);
  results.push({ run: run, r: r });
  const mainName = game.findEnding(gameState.endingId).name;
  const mainEnding = r.fresh.indexOf(mainName) >= 0
    ? '【' + mainName + '】'
    : '【' + mainName + '】（此前已收集）';
  console.log('第 ' + results.length + ' 局 · ' + run.title);
  console.log('  打法：' + run.desc);
  console.log('  结局：' + mainEnding);
  if (r.fresh.length > 0) {
    console.log('  本局新收集 ' + r.fresh.length + ' 个：' + r.fresh.join('、'));
  }
  console.log('  图鉴进度：' + r.total + ' / ' + game.ENDINGS.length + '\n');
});

// 最终图鉴核对
const unlocked = game.getUnlockedEndings();
const missing = game.ENDINGS.filter(function (e) { return unlocked.indexOf(e.name) < 0; });

console.log('============ 最终结算 ============');
game.ENDINGS.forEach(function (e) {
  console.log((unlocked.indexOf(e.name) >= 0 ? '  ✔ ' : '  ✘ ') + e.name);
});
console.log('');

if (missing.length === 0) {
  console.log('🎉 全图鉴达成！17 / 17 个结局全部通过真实游玩收集完毕。');
  const started = parseInt(storageData[CONFIG.COLLECTION_STARTED_KEY] || '0', 10);
  const completed = parseInt(storageData[CONFIG.FIRST_COMPLETED_KEY] || '0', 10);
  if (completed > 0) {
    console.log('（模拟存档内 firstCompletedAt = ' + completed +
      '，collectionStartedAt = ' + started + '，与游戏内排行榜字段一致）');
  }
} else {
  console.log('✘ 还差 ' + missing.length + ' 个：' + missing.map(function (e) { return e.name; }).join('、'));
  process.exitCode = 1;
}

} // end require.main === module
