// 《大学人生模拟器》核心引擎 v2：剧情事件 + NPC好感 + flag连锁 + 行动点 + 结局判定
// 流程：序章（出身/专业）→ 学期剧情事件（含变体/条件选项）→ 行动点分配（含随机事件）→ 学期结算 → 寒暑假 → 下一学期 → 结局
// 遵循 .trae/rules/project_rules.md：常量取自 config.js，状态为全局对象并即时持久化，读取 localStorage 用 try-catch

// ============ 核心状态（全局对象） ============

const gameState = {
  stage: 'start',               // start：初始界面 | story：剧情事件 | playing：行动点分配 | ended：结局
  semester: CONFIG.SEMESTER_INITIAL,
  actionPoints: CONFIG.ACTION_POINTS_PER_SEMESTER,
  storyQueue: [],               // 待触发的事件 ID 队列（含寒暑假事件）
  pendingRandom: null,          // 行动阶段挂起的随机事件 ID（需玩家选择）
  currentEventText: null,       // 突发事件文本（自动结算型）
  lastResultText: null,         // 上一次选项的概率结果文本
  endingId: null,
  npc: {},                      // NPC 好感（键来自 NPCS）
  flags: [],                    // 已获得的连锁标记
  startup: CONFIG.STARTUP_INITIAL, // 创业值（隐藏资源）
  dating: false,                // 恋爱线是否已开启
  loveTarget: null,             // 恋爱对象 NPC id
  gender: null,                 // 视角性别（'male'/'female'），由序章选择；决定室友与恋爱线阵容
  tags: [],                     // 开局关键选择（出身、专业等，用于结局回顾）
  goal: null,                   // 开局目标（'academic'/'social'/'money'），开局弹窗选择
  name: CONFIG.DEFAULT_PLAYER_NAME // 玩家名字（开局起名弹窗设置，剧情文本用 {name} 占位）
};

// 性格特质隐藏分（外向/内向、理想/现实、理智/情感、规划/随性），初始 0；维度对与步长取自 CONFIG
gameState.traits = {};
CONFIG.TRAIT_DIMS.forEach(function (pair) {
  gameState.traits[pair.first.key] = 0;
  gameState.traits[pair.second.key] = 0;
});

// 六维属性初始值全部来自 CONFIG.ATTRS
CONFIG.ATTRS.forEach(function (attr) {
  gameState[attr.key] = attr.initial;
});
// NPC 好感初始值全部来自 NPCS
Object.keys(NPCS).forEach(function (key) {
  gameState.npc[key] = NPCS[key].initial;
});

// ============ 基础查询与钳制 ============

function clampAttr(value, attr) {
  return Math.max(attr.min, Math.min(attr.max, value));
}

function findAttrMeta(key) {
  for (let i = 0; i < CONFIG.ATTRS.length; i++) {
    if (CONFIG.ATTRS[i].key === key) return CONFIG.ATTRS[i];
  }
  return null;
}

function findNpc(id) {
  return Object.prototype.hasOwnProperty.call(NPCS, id) ? NPCS[id] : null;
}

function findEnding(endingId) {
  for (let i = 0; i < ENDINGS.length; i++) {
    if (ENDINGS[i].id === endingId) return ENDINGS[i];
  }
  return null;
}

function findStoryEvent(id) {
  // 搜索组：序章 + 支线（恋爱相遇等 goto 事件）+ 各学期 + 寒暑假事件池
  const groups = [STORY_EVENTS.prologue, STORY_EVENTS.side];
  const semesters = STORY_EVENTS.semesters;
  for (const key in semesters) groups.push(semesters[key]);
  groups.push(VACATIONS.winter, VACATIONS.summer);
  for (let g = 0; g < groups.length; g++) {
    const list = Array.isArray(groups[g]) ? groups[g] : [groups[g]];
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
  }
  return null;
}

function findRandomEvent(id) {
  for (let i = 0; i < RANDOM_EVENTS.length; i++) {
    if (RANDOM_EVENTS[i].id === id) return RANDOM_EVENTS[i];
  }
  return null;
}

// 学期汉化名称：semester 1~8 → 大一上 ~ 大四下
function getSemesterName(semester) {
  return CONFIG.SEMESTER_NAMES[semester - 1] || ('第 ' + semester + ' 学期');
}

// 某学期开场的剧情队列：寒暑假事件（第 2 学期起，池内按出现序号轮换） + 该学期主事件
function getSemesterStoryIds(semester) {
  const ids = [];
  if (semester > CONFIG.SEMESTER_INITIAL) {
    const isWinter = (semester - 1) % 2 === 1;
    const pool = isWinter ? VACATIONS.winter : VACATIONS.summer;
    // 第几个寒假/暑假：寒假在第2/4/6/8学期前（第1~4个），暑假在第3/5/7学期前（第1~3个）
    const vacIndex = isWinter ? Math.floor(semester / 2) - 1 : Math.floor((semester - 1) / 2) - 1;
    const vac = pool[vacIndex % pool.length];
    if (vac) ids.push(vac.id);
  }
  const list = STORY_EVENTS.semesters[semester];
  if (list) {
    for (let i = 0; i < list.length; i++) ids.push(list[i].id);
  }
  return ids;
}

// ============ 条件判定（选项 requires / 变体 req / 结局 cond 共用） ============
// 返回 { ok, hints }；hints 为未满足条件的可读文案数组

function checkCond(cond) {
  const hints = [];
  if (!cond) return { ok: true, hints: hints };
  let ok = true;
  let i, key;

  if (cond.any) {
    let anyOk = false;
    const anyHints = [];
    for (i = 0; i < cond.any.length; i++) {
      const sub = checkCond(cond.any[i]);
      if (sub.ok) { anyOk = true; break; }
      if (sub.hints.length > 0) anyHints.push(sub.hints.join('，'));
    }
    if (!anyOk) { ok = false; hints.push(anyHints.join(' 或 ')); }
  }
  if (cond.attrs) {
    for (key in cond.attrs) {
      const attr = findAttrMeta(key);
      if (gameState[key] < cond.attrs[key]) {
        ok = false;
        hints.push((attr ? attr.label : key) + ' ≥ ' + cond.attrs[key]);
      }
    }
  }
  if (cond.attrsBelow) {
    for (key in cond.attrsBelow) {
      const attr2 = findAttrMeta(key);
      if (gameState[key] >= cond.attrsBelow[key]) {
        ok = false;
        hints.push((attr2 ? attr2.label : key) + ' < ' + cond.attrsBelow[key]);
      }
    }
  }
  if (cond.npc) {
    for (key in cond.npc) {
      const npc = findNpc(key);
      if (!npc || gameState.npc[key] < cond.npc[key]) {
        ok = false;
        hints.push((npc ? npc.name : key) + '好感 ≥ ' + cond.npc[key]);
      }
    }
  }
  if (cond.npcAny) {
    let met = false;
    const names = [];
    for (key in cond.npcAny) {
      const npc2 = findNpc(key);
      names.push(npc2 ? npc2.name : key);
      if (npc2 && gameState.npc[key] >= cond.npcAny[key]) { met = true; }
    }
    if (!met) { ok = false; hints.push(names.join(' 或 ') + '好感达标'); }
  }
  if (cond.flags) {
    for (i = 0; i < cond.flags.length; i++) {
      if (gameState.flags.indexOf(cond.flags[i]) < 0) {
        ok = false;
        hints.push('标记【' + (FLAG_LABELS[cond.flags[i]] || cond.flags[i]) + '】');
      }
    }
  }
  if (cond.dating && !gameState.dating) {
    ok = false;
    hints.push('已开启恋爱线');
  }
  if (cond.notDating && gameState.dating) {
    ok = false;
    hints.push('单身状态');
  }
  if (typeof cond.startup === 'number' && gameState.startup < cond.startup) {
    ok = false;
    hints.push('创业值 ≥ ' + cond.startup);
  }
  if (cond.goalNot && gameState.goal === cond.goalNot) {
    ok = false;
    hints.push('目标已为该方向');
  }
  if (cond.gender && gameState.gender !== cond.gender) {
    ok = false;
    hints.push(cond.gender === 'female' ? '需女生视角' : '需男生视角');
  }
  return { ok: ok, hints: hints };
}

// ============ 持久化 ============

function saveState() {
  try {
    localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(gameState));
  } catch (e) { /* 写入失败不影响游戏进行 */ }
  syncCloudSave(); // 已进入云端存档时，静默把最新状态同步到服务器
}

function loadState() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;

    if (parsed.stage === 'start' || parsed.stage === 'playing' ||
        parsed.stage === 'story' || parsed.stage === 'ended') {
      gameState.stage = parsed.stage;
    }
    if (typeof parsed.semester === 'number' && parsed.semester >= CONFIG.SEMESTER_INITIAL) {
      gameState.semester = parsed.semester;
    }
    if (typeof parsed.actionPoints === 'number' &&
        parsed.actionPoints >= 0 && parsed.actionPoints <= CONFIG.ACTION_POINTS_PER_SEMESTER) {
      gameState.actionPoints = parsed.actionPoints;
    }
    gameState.storyQueue = [];
    if (Array.isArray(parsed.storyQueue)) {
      for (let i = 0; i < parsed.storyQueue.length; i++) {
        if (typeof parsed.storyQueue[i] === 'string' && findStoryEvent(parsed.storyQueue[i])) {
          gameState.storyQueue.push(parsed.storyQueue[i]);
        }
      }
    }
    if (typeof parsed.pendingRandom === 'string' && findRandomEvent(parsed.pendingRandom)) {
      gameState.pendingRandom = parsed.pendingRandom;
    } else {
      gameState.pendingRandom = null;
    }
    gameState.currentEventText = typeof parsed.currentEventText === 'string' ? parsed.currentEventText : null;
    gameState.lastResultText = typeof parsed.lastResultText === 'string' ? parsed.lastResultText : null;
    if (typeof parsed.endingId === 'string' && findEnding(parsed.endingId)) {
      gameState.endingId = parsed.endingId;
    } else {
      gameState.endingId = null;
    }
    gameState.npc = {};
    Object.keys(NPCS).forEach(function (key) {
      gameState.npc[key] = NPCS[key].initial;
      if (typeof parsed.npc === 'object' && parsed.npc && typeof parsed.npc[key] === 'number') {
        gameState.npc[key] = Math.max(0, Math.min(100, parsed.npc[key]));
      }
    });
    gameState.flags = [];
    if (Array.isArray(parsed.flags)) {
      for (let j = 0; j < parsed.flags.length; j++) {
        if (typeof parsed.flags[j] === 'string' && gameState.flags.indexOf(parsed.flags[j]) < 0) {
          gameState.flags.push(parsed.flags[j]);
        }
      }
    }
    gameState.startup = CONFIG.STARTUP_INITIAL;
    if (typeof parsed.startup === 'number') {
      gameState.startup = Math.max(0, Math.min(CONFIG.STARTUP_MAX, parsed.startup));
    }
    gameState.tags = [];
    if (Array.isArray(parsed.tags)) {
      for (let k = 0; k < parsed.tags.length; k++) {
        if (typeof parsed.tags[k] === 'string') gameState.tags.push(parsed.tags[k]);
      }
    }
    gameState.dating = parsed.dating === true;
    gameState.loveTarget = (typeof parsed.loveTarget === 'string' && findNpc(parsed.loveTarget)) ? parsed.loveTarget : null;
    gameState.gender = (parsed.gender === 'male' || parsed.gender === 'female') ? parsed.gender : null;
    gameState.goal = (parsed.goal && GOALS[parsed.goal]) ? parsed.goal : null;
    gameState.name = (typeof parsed.name === 'string' && parsed.name.trim())
      ? parsed.name.trim() : CONFIG.DEFAULT_PLAYER_NAME;
    CONFIG.TRAIT_DIMS.forEach(function (pair) {
      [pair.first.key, pair.second.key].forEach(function (key) {
        gameState.traits[key] = (parsed.traits && typeof parsed.traits[key] === 'number')
          ? parsed.traits[key] : 0;
      });
    });
    CONFIG.ATTRS.forEach(function (attr) {
      if (typeof parsed[attr.key] === 'number') {
        gameState[attr.key] = clampAttr(parsed[attr.key], attr);
      }
    });
  } catch (e) { /* JSON 解析失败，按无存档处理 */ }
}

// ============ 渲染 ============

const textAreaEl = document.getElementById('text-area');
const choicesAreaEl = document.getElementById('choices-area');
const startScreenEl = document.getElementById('start-screen');
const attrPanelEl = document.getElementById('attr-panel');
const semesterBadgeEl = document.getElementById('semester-badge');

// 文字展示区上方的醒目学期标签：【大一上】~【大四下】
function syncSemesterBadge() {
  if (!semesterBadgeEl) return;
  if (gameState.stage === 'start') {
    semesterBadgeEl.classList.add('hidden');
  } else {
    semesterBadgeEl.classList.remove('hidden');
    semesterBadgeEl.textContent = '【' + getSemesterName(gameState.semester) + '】';
  }
}

// 隐藏属性（创业值）展示条目：
//   未达成隐藏结局【校园传说】→ "❓ 隐藏属性：未达成/已达成"（是否已有创业积累，不泄露数值）
//   达成后 → "🚀 隐藏属性（创业）：具体数值"
function isLegendReached() {
  for (let i = 0; i < ENDINGS.length; i++) {
    if (ENDINGS[i].id === 'END_LEGEND') return checkCond(ENDINGS[i].cond).ok;
  }
  return false;
}

function buildHiddenAttrLine(reveal) {
  if (reveal) {
    return CONFIG.HIDDEN_ATTR.ICON_STARTUP + ' ' + CONFIG.HIDDEN_ATTR.NAME +
      '（创业）：' + gameState.startup;
  }
  const started = gameState.startup > 0 ? '已达成' : '未达成';
  return CONFIG.HIDDEN_ATTR.ICON_SECRET + ' ' + CONFIG.HIDDEN_ATTR.NAME + '：' + started;
}

// 属性迷雾：游戏全程隐藏属性面板，仅大四结局结算时公布最终属性
function syncStatsPanel() {
  if (!attrPanelEl) return;
  if (gameState.stage === 'ended') {
    attrPanelEl.classList.add('stats-visible');
  } else {
    attrPanelEl.classList.remove('stats-visible');
  }
}

const attrFillEls = {};
const attrValueEls = {};
CONFIG.ATTRS.forEach(function (attr) {
  attrFillEls[attr.key] = document.getElementById('attr-fill-' + attr.key);
  attrValueEls[attr.key] = document.getElementById('attr-value-' + attr.key);
  if (attrFillEls[attr.key]) {
    attrFillEls[attr.key].classList.add('attr-fill-' + attr.key); // 每个属性挂载专属配色类
  }
});

// 行动阶段文字区：学期/行动点 + 突发事件 + 低健康/低心情警告
function buildPlayingText() {
  let header = '【' + getSemesterName(gameState.semester) + '】 · 剩余行动点 ' +
    gameState.actionPoints + ' / ' + CONFIG.ACTION_POINTS_PER_SEMESTER;
  if (gameState.currentEventText) {
    header += '\n\n【突发事件】' + gameState.currentEventText;
  }
  if (gameState.lastResultText) {
    header += '\n\n【结果】' + gameState.lastResultText;
  }
  if (gameState.health < CONFIG.HEALTH_WARN_BELOW) {
    header += '\n\n【警告】你的健康已经亮起红灯，再这样下去身体会垮掉的。';
  }
  if (gameState.mood < CONFIG.MOOD_WARN_BELOW) {
    header += '\n\n【提示】最近的心情低到了谷底，也许该让自己喘口气。';
  }
  return header;
}

function renderState() {
  syncStatsPanel();
  syncSemesterBadge();
  if (gameState.stage === 'ended') {
    // 结局阶段：文字区保持结局文案，仅刷新属性面板
  } else if (gameState.stage === 'story') {
    textAreaEl.textContent = buildStoryText();
  } else if (gameState.stage === 'playing' && gameState.pendingRandom) {
    // 行动阶段挂起随机事件：文字区优先展示事件文本
    const ev = findRandomEvent(gameState.pendingRandom);
    let t = ev ? ev.text : '';
    if (gameState.currentEventText) {
      t = '【突发事件】' + gameState.currentEventText + '\n\n' + t;
    }
    textAreaEl.textContent = t;
  } else {
    textAreaEl.textContent = buildPlayingText();
  }
  CONFIG.ATTRS.forEach(function (attr) {
    const value = gameState[attr.key];
    if (attrValueEls[attr.key]) {
      // 芯片类属性（金钱/恋爱值）以 图标+数字 展示，其余仅展示数字
      attrValueEls[attr.key].textContent = attr.display === 'chip' ? attr.icon + ' ' + value : value;
    }
    // 芯片类属性无进度条；进度条属性按 min/max 计算百分比并做低值警示
    if (attr.display === 'chip' || !attrFillEls[attr.key]) return;
    const p = ((value - attr.min) / (attr.max - attr.min)) * 100;
    attrFillEls[attr.key].style.width = p + '%';
    attrFillEls[attr.key].classList.toggle('attr-danger', p < CONFIG.ATTR_LOW_THRESHOLD);
  });
}

// 剧情文本（变体已解析；上一选项的概率结果文本作为前缀展示一次）
function fillName(text) {
  return String(text).replace(/\{name\}/g, gameState.name);
}

function buildStoryText() {
  const event = findStoryEvent(gameState.storyQueue[0]);
  if (!event) return '';
  const resolved = resolveEvent(event);
  let text = fillName(resolved.text);
  if (gameState.lastResultText) {
    text = '【结果】' + gameState.lastResultText + '\n\n' + text;
  }
  return text;
}

function effectText(effects) {
  const parts = [];
  Object.keys(effects).forEach(function (key) {
    // 动态聚合好感键（加给恋人/全体室友）不对外展示，属于隐藏数值
    if (key === 'loveNpc' || key === 'roommatesNpc') return;
    const attr = findAttrMeta(key);
    const label = attr ? attr.label : (key === 'startup' ? '创业值' : key);
    const v = effects[key];
    parts.push(label + ' ' + (v >= 0 ? '+' : '') + v);
  });
  return parts.join('，');
}

// ============ 效果结算（属性 / 创业值 / 好感 / 标记 / 恋爱线） ============

// 当前视角下的三位室友 id（角色阵容随视角性别互换）
function getRoommates() {
  return gameState.gender === 'female' ? ['lin', 'su', 'gu'] : ['li', 'chen', 'zhou'];
}

function applyEffects(effects) {
  Object.keys(effects || {}).forEach(function (key) {
    const attr = findAttrMeta(key);
    if (attr) {
      gameState[key] = clampAttr(gameState[key] + effects[key], attr);
    } else if (key === 'startup') {
      gameState.startup = Math.max(0, Math.min(CONFIG.STARTUP_MAX, gameState.startup + effects[key]));
    } else if (key === 'loveNpc') {
      // 动态好感：加给当前恋爱对象（恋爱行动 / 恋爱事件通用）
      if (gameState.loveTarget && findNpc(gameState.loveTarget)) {
        gameState.npc[gameState.loveTarget] = Math.max(0, Math.min(100, gameState.npc[gameState.loveTarget] + effects[key]));
      }
    } else if (key === 'roommatesNpc') {
      // 动态好感：加给当前视角下的全体室友
      getRoommates().forEach(function (id) {
        gameState.npc[id] = Math.max(0, Math.min(100, gameState.npc[id] + effects[key]));
      });
    }
  });
}

function applyNpcEffects(npcEffects) {
  Object.keys(npcEffects || {}).forEach(function (key) {
    if (findNpc(key)) {
      gameState.npc[key] = Math.max(0, Math.min(100, gameState.npc[key] + npcEffects[key]));
    }
  });
}

function applyFlags(flag) {
  if (!flag) return;
  const list = Array.isArray(flag) ? flag : [flag];
  list.forEach(function (f) {
    if (gameState.flags.indexOf(f) < 0) gameState.flags.push(f);
  });
}

// 性格特质加分：choice.traits 为 { 特质key: 增量 }，累进 gameState.traits
function applyTraitsGain(traitsGain) {
  Object.keys(traitsGain || {}).forEach(function (key) {
    if (typeof gameState.traits[key] === 'number') gameState.traits[key] += traitsGain[key];
  });
}

// 应用一次选项 / 变体的完整效果，返回结果文本（可能来自概率分组）
function applyChoiceEffects(choice) {
  applyEffects(choice.effects);
  applyNpcEffects(choice.npc);
  applyFlags(choice.flag);
  applyTraitsGain(choice.traits);
  if (choice.tag) gameState.tags.push(choice.tag);
  if (choice.setGender) gameState.gender = choice.setGender; // 视角性别（序章选择）
  if (choice.setGoal && GOALS[choice.setGoal]) gameState.goal = choice.setGoal; // 大三目标重审
  if (choice.setDating) {
    gameState.dating = true;
    gameState.loveTarget = choice.setDating;
  }
  if (choice.closeDating) {
    gameState.dating = false;
    gameState.loveTarget = null;
    gameState.love = 0; // 分手：恋爱值归零
  }
  let resultText = choice.resultText || null;
  // 概率结果组：按 chance 累积掷骰，最后一项为兜底
  if (choice.outcomes && choice.outcomes.length > 0) {
    const roll = Math.random();
    let acc = 0;
    let picked = choice.outcomes[choice.outcomes.length - 1];
    for (let i = 0; i < choice.outcomes.length; i++) {
      acc += choice.outcomes[i].chance || 0;
      if (roll < acc) { picked = choice.outcomes[i]; break; }
    }
    applyEffects(picked.effects);
    applyNpcEffects(picked.npc);
    applyFlags(picked.flag);
    if (picked.resultText) resultText = picked.resultText;
  }
  gameState.lastResultText = resultText;
  return resultText;
}

// ============ 行动点分配阶段 ============

function renderChoices() {
  choicesAreaEl.textContent = '';
  if (gameState.stage !== 'playing') return;
  // 挂起的随机事件优先渲染，选择完毕后才回到行动按钮
  if (gameState.pendingRandom) {
    const event = findRandomEvent(gameState.pendingRandom);
    if (event) {
      renderEventOptions(event.choices);
      return;
    }
  }
  if (gameState.actionPoints <= 0) return;
  ACTIONS.forEach(function (action) {
    const cond = checkCond(action.requires);
    const btn = document.createElement('button');
    btn.textContent = action.label + '（' + effectText(action.effects) + '）' +
      (cond.ok ? '' : '（需要 ' + cond.hints.join('，') + '）');
    if (!cond.ok) {
      btn.disabled = true;
      btn.classList.add('choice-locked');
    }
    btn.addEventListener('click', function () { handleAction(action); });
    choicesAreaEl.appendChild(btn);
  });
}

function handleAction(action) {
  if (gameState.stage !== 'playing') return;
  if (gameState.actionPoints <= 0) return;
  if (!checkCond(action.requires).ok) return;

  applyEffects(action.effects);
  applyNpcEffects(action.npc);
  playClickSound();
  gameState.actionPoints -= 1;
  saveState();
  renderState();
  if (gameState.actionPoints <= 0) {
    openSettleModal();
  } else {
    renderChoices();
  }
}

// ============ 剧情事件阶段 ============

// 解析事件变体：返回 { text, choices, effects, npc }
function resolveEvent(event) {
  if (event.variants) {
    for (let i = 0; i < event.variants.length; i++) {
      const variant = event.variants[i];
      if (checkCond(variant.req).ok) return variant;
    }
    return event.variants[event.variants.length - 1];
  }
  return event;
}

function showStoryEvent() {
  if (gameState.storyQueue.length === 0 || !findStoryEvent(gameState.storyQueue[0])) {
    beginActionPhase();
    return;
  }
  gameState.stage = 'story';
  const resolved = resolveEvent(findStoryEvent(gameState.storyQueue[0]));
  // 变体自带的自动效果（如体测、答辩结果）随展示立即结算
  if (resolved.effects || resolved.npc) {
    applyEffects(resolved.effects);
    applyNpcEffects(resolved.npc);
  }
  saveState();
  renderState();
  renderStoryChoices(resolved);
  // 上一选项的概率结果文本已作为前缀展示，用后即清
  gameState.lastResultText = null;
  saveState();
}

// 渲染一组事件选项（条件未满足灰显；隐藏选项不显示；无选项时给"继续"）
function renderEventOptions(choices) {
  choicesAreaEl.textContent = '';
  const valid = [];
  (choices || []).forEach(function (choice) {
    const cond = checkCond(choice.requires);
    if (choice.hidden && !cond.ok) return; // 隐藏选项：条件未满足直接隐藏
    valid.push({ choice: choice, cond: cond });
  });
  valid.forEach(function (item) {
    const btn = document.createElement('button');
    btn.textContent = item.choice.label +
      (item.cond.ok ? '' : '（需要 ' + item.cond.hints.join('，') + '）');
    if (!item.cond.ok) {
      btn.disabled = true;
      btn.classList.add('choice-locked');
    }
    btn.addEventListener('click', function () {
      // 剧情阶段走剧情处理；行动阶段挂起的随机事件走随机事件处理
      if (gameState.stage === 'story') {
        handleStoryChoice(item.choice);
      } else {
        handleRandomChoice(item.choice);
      }
    });
    choicesAreaEl.appendChild(btn);
  });
  // 无可选项（纯叙事事件）：给"继续"按钮推进队列
  if (valid.length === 0) {
    const cont = document.createElement('button');
    cont.textContent = '继续';
    cont.addEventListener('click', function () {
      if (gameState.stage !== 'story') return;
      gameState.storyQueue.shift();
      saveState();
      advanceAfterStory();
    });
    choicesAreaEl.appendChild(cont);
  }
}

function renderStoryChoices(resolved) {
  choicesAreaEl.textContent = '';
  if (gameState.stage !== 'story') return;
  renderEventOptions(resolved.choices);
}

function advanceAfterStory() {
  if (gameState.storyQueue.length > 0) {
    showStoryEvent();
  } else {
    beginActionPhase();
  }
}

// 剧情选择：结算效果 → 队列推进；全部选完进入行动点分配阶段
function handleStoryChoice(choice) {
  if (gameState.stage !== 'story') return;
  if (!checkCond(choice.requires).ok) return; // 与 UI 灰显一致，逻辑层同样不可绕过条件
  playClickSound();
  applyChoiceEffects(choice);
  gameState.storyQueue.shift();
  // goto 选项：把支线事件插入队列头部，紧随当前事件播放
  if (choice.goto && findStoryEvent(choice.goto)) {
    gameState.storyQueue.unshift(choice.goto);
  }
  saveState();
  advanceAfterStory();
}

// 进入行动点分配阶段：重置行动点，掷随机事件
function beginActionPhase() {
  gameState.stage = 'playing';
  gameState.actionPoints = CONFIG.ACTION_POINTS_PER_SEMESTER;
  maybeTriggerEvents();
  saveState();
  renderState();
  renderChoices();
}

// ============ 随机事件（带选项）与突发事件（自动结算） ============

function maybeTriggerEvents() {
  gameState.pendingRandom = null;
  // 1) 带选项的随机事件：挂起，由玩家在行动阶段先作选择；事件自身 requires 不满足的（如恋爱中不触发表白）不入池
  if (RANDOM_EVENTS.length > 0 && Math.random() < CONFIG.RANDOM_STORY_CHANCE) {
    const pool = [];
    for (let i = 0; i < RANDOM_EVENTS.length; i++) {
      if (checkCond(RANDOM_EVENTS[i].requires).ok) pool.push(RANDOM_EVENTS[i]);
    }
    if (pool.length > 0) {
      gameState.pendingRandom = pool[Math.floor(Math.random() * pool.length)].id;
    }
  }
  // 2) 突发事件：自动结算，文案显示在文字区；事件自身 requires 不满足的不入池（如学业好不触发挂科预警）
  gameState.currentEventText = null;
  if (SUDDEN_EVENTS.length > 0 && Math.random() < CONFIG.RANDOM_EVENT_CHANCE) {
    const suddenPool = [];
    for (let i = 0; i < SUDDEN_EVENTS.length; i++) {
      if (checkCond(SUDDEN_EVENTS[i].requires).ok) suddenPool.push(SUDDEN_EVENTS[i]);
    }
    if (suddenPool.length > 0) {
      const event = suddenPool[Math.floor(Math.random() * suddenPool.length)];
      applyEffects(event.effects);
      applyNpcEffects(event.npc);
      gameState.currentEventText = event.text;
    }
  }
  saveState();
}

// 行动阶段选择随机事件选项
function handleRandomChoice(choice) {
  if (gameState.stage !== 'playing' || !gameState.pendingRandom) return;
  if (!checkCond(choice.requires).ok) return;
  playClickSound();
  applyChoiceEffects(choice);
  gameState.pendingRandom = null;
  saveState();
  renderState();
  renderChoices();
}

// ============ 学期末结算 ============

const settleModalEl = document.getElementById('settle-modal');
const settleTextEl = document.getElementById('settle-text');
const settleNextEl = document.getElementById('settle-next');

// 结算弹窗"进入下一学期"按钮（绑定必须存在，否则学期无法流转）
settleNextEl.addEventListener('click', startNextSemester);

// ============ 属性迷雾（大二结束抉择） ============

const fogModalEl = document.getElementById('fog-modal');
const fogShowEl = document.getElementById('fog-show');
const fogSkipEl = document.getElementById('fog-skip');
const fogDetailEl = document.getElementById('fog-detail');
const fogActionsEl = document.getElementById('fog-actions');
const fogAfterEl = document.getElementById('fog-after');
const fogContinueEl = document.getElementById('fog-continue');

let fogHandled = false; // 本次人生是否已处理过迷雾抉择（跳过或查看后不再弹出）

function showFogModal() {
  // 每次弹出都重置为初始抉择状态
  fogDetailEl.classList.add('hidden');
  fogActionsEl.classList.remove('hidden');
  fogAfterEl.classList.add('hidden');
  fogModalEl.classList.remove('hidden');
}

// "查看当前属性"：在弹窗内展示六维明细（非常驻面板），看完点"继续走下去"即收起
fogShowEl.addEventListener('click', function () {
  fogDetailEl.textContent = CONFIG.ATTRS.map(function (attr) {
    const value = gameState[attr.key];
    const detail = attr.display === 'chip' ? '' : '（进度 ' +
      Math.round(((value - attr.min) / (attr.max - attr.min)) * 100) + '%）';
    return attr.icon + ' ' + attr.label + '：' + value + detail;
  }).join('\n') + '\n' + buildHiddenAttrLine(false); // 迷雾阶段：隐藏属性只显示达成状态
  fogDetailEl.classList.remove('hidden');
  fogActionsEl.classList.add('hidden');
  fogAfterEl.classList.remove('hidden');
});

// "看完继续走下去"：属性面板继续隐藏（仅结局时公布最终属性）
fogContinueEl.addEventListener('click', function () {
  playClickSound();
  fogHandled = true;
  fogModalEl.classList.add('hidden');
  saveState();
  startNextSemester();
});

// "继续迷茫"：不看属性，直接进入下一学期
fogSkipEl.addEventListener('click', function () {
  fogHandled = true;
  fogModalEl.classList.add('hidden');
  startNextSemester();
});

function openSettleModal() {
  choicesAreaEl.textContent = '';
  // 属性迷雾：结算弹窗全程只给定性描述，具体数值留到结局公布
  const summary = CONFIG.ATTRS.map(function (attr) {
    const p = Math.round(((gameState[attr.key] - attr.min) / (attr.max - attr.min)) * 100);
    let desc = CONFIG.SETTLE_VAGUE_LEVELS[CONFIG.SETTLE_VAGUE_LEVELS.length - 1].desc;
    for (let i = 0; i < CONFIG.SETTLE_VAGUE_LEVELS.length; i++) {
      if (p >= CONFIG.SETTLE_VAGUE_LEVELS[i].above) { desc = CONFIG.SETTLE_VAGUE_LEVELS[i].desc; break; }
    }
    return attr.label + '：感觉' + desc;
  }).join('　');
  const summaryText = '半年时光一晃而过。雾还没散，你只能凭感觉掂量自己的状态：\n' + summary;
  const titles = [];
  if (gameState.study > CONFIG.TITLE_STUDY_ABOVE) titles.push('【学霸】');
  if (gameState.social > CONFIG.TITLE_SOCIAL_ABOVE) titles.push('【社交达人】');
  const titleText = titles.length > 0 ? '\n本学期获得称号：' + titles.join('、') : '';
  settleTextEl.textContent = '【' + getSemesterName(gameState.semester) + '】结束。\n' +
    summaryText + titleText;
  settleModalEl.classList.remove('hidden');
}

// 结算确认：进入下一学期（寒暑假 → 剧情事件 → 行动阶段）或触发结局判定
function startNextSemester() {
  settleModalEl.classList.add('hidden');
  if (gameState.semester >= CONFIG.SEMESTER_MAX) {
    judgeEnding();
    return;
  }
  // 属性迷雾：第 4 学期结束（进入第 5 学期前）暂停流程，弹出抉择弹窗（每次人生仅一次）
  if (gameState.semester === CONFIG.SEMESTER_FOG_SEMESTER && !fogHandled) {
    showFogModal();
    return;
  }
  gameState.semester += 1;
  gameState.currentEventText = null;
  gameState.storyQueue = getSemesterStoryIds(gameState.semester);
  if (gameState.storyQueue.length > 0) {
    showStoryEvent();
  } else {
    beginActionPhase();
  }
}

// ============ 结局图鉴（跨局收集，localStorage 持久化） ============

// 读取已收集结局名数组（损坏数据按空图鉴处理）
function getUnlockedEndings() {
  try {
    const raw = localStorage.getItem(CONFIG.UNLOCK_ENDINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const names = [];
    for (let i = 0; i < parsed.length; i++) {
      if (typeof parsed[i] === 'string' && findEndingByName(parsed[i]) &&
          names.indexOf(parsed[i]) < 0) {
        names.push(parsed[i]);
      }
    }
    return names;
  } catch (e) {
    return []; // JSON 解析失败，按空图鉴处理
  }
}

// 把本局达成的结局并入图鉴（去重），返回去重后的完整数组
function unlockEndings(names) {
  const unlocked = getUnlockedEndings();
  for (let i = 0; i < names.length; i++) {
    if (typeof names[i] === 'string' && unlocked.indexOf(names[i]) < 0) {
      unlocked.push(names[i]);
    }
  }
  try {
    localStorage.setItem(CONFIG.UNLOCK_ENDINGS_KEY, JSON.stringify(unlocked));
    // 首次解锁任意结局时记录收集起点（集齐用时 = 首次集齐 - 此值）
    if (unlocked.length > 0 && !localStorage.getItem(CONFIG.COLLECTION_STARTED_KEY)) {
      localStorage.setItem(CONFIG.COLLECTION_STARTED_KEY, String(Date.now()));
    }
  } catch (e) { /* 写入失败不影响本局结算 */ }
  return unlocked;
}

// 毫秒时长转可读文案：天/小时/分钟
function formatDuration(ms) {
  if (ms < 1000) return ms + ' 毫秒'; // 不足 1 秒直接显示毫秒（如脚本竞速 159ms，避免显示成"0分钟 0秒"）
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return days + ' 天 ' + hours + ' 小时 ' + mins + ' 分钟';
  if (hours > 0) return hours + ' 小时 ' + mins + ' 分钟';
  if (mins > 0) return mins + ' 分钟 ' + (totalSec % 60) + ' 秒';
  return (ms / 1000).toFixed(1) + ' 秒'; // 不足 1 分钟保留一位小数（如 12.3 秒）
}

function findEndingByName(name) {
  for (let i = 0; i < ENDINGS.length; i++) {
    if (ENDINGS[i].name === name) return ENDINGS[i];
  }
  return null;
}

// ============ 结局图鉴 UI ============

const galleryBtn = document.getElementById('gallery-btn');
const galleryModalEl = document.getElementById('gallery-modal');
const galleryGridEl = document.getElementById('gallery-grid');
const galleryProgressEl = document.getElementById('gallery-progress');
const galleryCelebrateEl = document.getElementById('gallery-celebrate');
const galleryCloseEl = document.getElementById('gallery-close');

function renderGallery() {
  const unlocked = getUnlockedEndings();
  const all = unlocked.length >= ENDINGS.length;
  let progressText = '已收集 ' + unlocked.length + ' / ' + ENDINGS.length;
  // 首次集齐时间与总用时（排行榜/纪念展示）
  if (all) {
    let startedMs = NaN;
    try {
      startedMs = parseInt(localStorage.getItem(CONFIG.COLLECTION_STARTED_KEY) || '', 10);
    } catch (e) { /* 读取失败忽略 */ }
    try {
      const ms = parseInt(localStorage.getItem(CONFIG.FIRST_COMPLETED_KEY) || '', 10);
      if (!isNaN(ms) && ms > 0) {
        const d = new Date(ms);
        const pad = function (n) { return n < 10 ? '0' + n : '' + n; };
        progressText += '　·　🏆 首次集齐于 ' + d.getFullYear() + '-' + pad(d.getMonth() + 1) +
          '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
        if (!isNaN(startedMs) && startedMs > 0 && startedMs <= ms) {
          progressText += '　·　⏱ 总用时 ' + formatDuration(ms - startedMs);
        }
      }
    } catch (e) { /* 读取失败忽略 */ }
  }
  galleryProgressEl.textContent = progressText;
  // 全收集彩蛋：金色发光祝贺横幅
  if (all) {
    galleryCelebrateEl.classList.remove('hidden');
    galleryBtn.classList.add('gallery-complete');
  } else {
    galleryCelebrateEl.classList.add('hidden');
    galleryBtn.classList.remove('gallery-complete');
  }
  let html = '';
  for (let i = 0; i < ENDINGS.length; i++) {
    const e = ENDINGS[i];
    const isUnlocked = unlocked.indexOf(e.name) >= 0;
    if (isUnlocked) {
      html += '<div class="gallery-card unlocked" title="' + e.text.replace(/"/g, '') + '">' +
        '<div class="gallery-card-name">' + e.name + '</div>' +
        '<div class="gallery-card-hint">已解锁 · 点击重玩解锁剧情</div></div>';
    } else {
      html += '<div class="gallery-card locked"><div class="gallery-card-name">？？？</div>' +
        '<div class="gallery-card-hint">尚未解锁</div></div>';
    }
  }
  galleryGridEl.innerHTML = html;
}

galleryBtn.addEventListener('click', function () {
  playClickSound();
  renderGallery();
  galleryModalEl.classList.remove('hidden');
});

galleryCloseEl.addEventListener('click', function () {
  playClickSound();
  galleryModalEl.classList.add('hidden');
});

// ============ 结局判定与展示 ============

// 结局视角化：女生视角优先使用 condFemale / textFemale（角色阵容互换）
function endingForView(ending) {
  if (gameState.gender === 'female' && ending.condFemale) return ending.condFemale;
  return ending.cond;
}

function judgeEnding() {
  let picked = ENDINGS[ENDINGS.length - 1];
  for (let i = 0; i < ENDINGS.length; i++) {
    const cond = endingForView(ENDINGS[i]);
    if (!cond || checkCond(cond).ok) {
      picked = ENDINGS[i];
      break;
    }
  }
  showEnding(picked.id);
}

// 四年回顾：开局选择 + 获得的标记
function buildRecap() {
  const lines = [];
  if (gameState.tags.length > 0) {
    lines.push('出身/经历：' + gameState.tags.join('、'));
  }
  const flagNames = gameState.flags.map(function (f) {
    return FLAG_LABELS[f] || f;
  });
  if (flagNames.length > 0) {
    lines.push('获得标记：' + flagNames.join('、'));
  }
  const npcLines = Object.keys(NPCS).filter(function (key) {
    return gameState.npc[key] > NPCS[key].initial;
  }).map(function (key) {
    return NPCS[key].name + ' ' + gameState.npc[key];
  });
  if (npcLines.length > 0) {
    lines.push('结识的人：' + npcLines.join('、'));
  }
  return lines.length > 0 ? lines.join('\n') : '';
}

// 毕业人格画像组合键：每对特质取高分 key，平票取前者，按对序以 '-' 连接
function computeProfile() {
  const keys = [];
  CONFIG.TRAIT_DIMS.forEach(function (pair) {
    const a = gameState.traits[pair.first.key] || 0;
    const b = gameState.traits[pair.second.key] || 0;
    keys.push(a >= b ? pair.first.key : pair.second.key);
  });
  return keys.join('-');
}

// 开局目标达成检验：目标存在且条件满足 → true
function isGoalReached() {
  return !!(gameState.goal && GOALS[gameState.goal] && checkCond(GOALS[gameState.goal].cond).ok);
}

function showEnding(endingId) {
  gameState.stage = 'ended';
  gameState.endingId = endingId;
  gameState.currentEventText = null;
  gameState.lastResultText = null;
  gameState.storyQueue = [];
  gameState.pendingRandom = null;
  saveState();

  const ending = findEnding(endingId);
  const endingText = (gameState.gender === 'female' && ending.textFemale) ? ending.textFemale : ending.text;
  const recap = buildRecap();
  // 最终属性公布（迷雾散去）；隐藏属性仅在该局达成【校园传说】时亮出创业真身与数值
  const finalAttrs = CONFIG.ATTRS.map(function (attr) {
    return attr.icon + ' ' + attr.label + '：' + gameState[attr.key];
  }).join('\n') + '\n' + buildHiddenAttrLine(isLegendReached());
  // 同时达成的结局成就：遍历结局库收集所有满足条件的结局（视角性别适配）
  const achieved = [];
  ENDINGS.forEach(function (e) {
    const c = (gameState.gender === 'female' && e.condFemale) ? e.condFemale : e.cond;
    if (c && checkCond(c).ok) achieved.push(e.name);
  });
  // 兜底结局（平凡之路）无 cond：没有任何条件结局满足时，主结局本身计入收集
  if (achieved.length === 0) achieved.push(ending.name);
  const achievementLine = (achieved.length > 1)
    ? '\n\n———— 结局成就 ————\n这一局你还同时达成了：\n' + achieved.map(function (n) { return '✔ ' + n; }).join('\n')
    : '';
  // 收集进结局图鉴（跨局持久，去重）
  const unlocked = unlockEndings(achieved);
  const allCollected = unlocked.length >= ENDINGS.length;
  // 开局目标检验
  let goalLine = '';
  if (gameState.goal && GOALS[gameState.goal]) {
    const goalLabel = GOALS[gameState.goal].label;
    goalLine = '\n\n———— 目标检验 ————\n开局目标：' + goalLabel +
      (isGoalReached() ? ' → 目标达成！' : ' → 未能达成（' + GOALS[gameState.goal].hint + '）');
  }
  const collectedLine = '\n\n———— 结局图鉴 ————\n已收集 ' + unlocked.length + ' / ' + ENDINGS.length +
    ' 个结局' + (allCollected ? '　🏆 全结局收集达成！' : '（开始界面可查看【结局图鉴】）');
  // 首次集齐时间戳（后端排行榜用）：只在第一次集齐时记录，之后不覆盖
  let firstCompletedMs = null;
  if (allCollected) {
    try {
      const raw = localStorage.getItem(CONFIG.FIRST_COMPLETED_KEY);
      const existing = raw ? parseInt(raw, 10) : NaN;
      if (!isNaN(existing) && existing > 0) {
        firstCompletedMs = existing;
      } else {
        firstCompletedMs = Date.now();
        localStorage.setItem(CONFIG.FIRST_COMPLETED_KEY, String(firstCompletedMs));
      }
    } catch (e) { /* 读写失败不影响结算 */ }
  }
  textAreaEl.textContent = '【结局 · ' + ending.name + '】\n\n' + endingText +
    (recap ? '\n\n———— 四年回顾 ————\n' + recap : '') +
    '\n\n———— 最终属性 ————\n' + finalAttrs + achievementLine + collectedLine + goalLine;
  renderState();

  choicesAreaEl.textContent = '';
  const banner = document.createElement('div');
  banner.className = 'ending-banner';
  banner.textContent = '—— ' + ending.name + ' ——';
  choicesAreaEl.appendChild(banner);
  const profileBtn = document.createElement('button');
  profileBtn.textContent = '查看你的大学人格画像';
  profileBtn.addEventListener('click', showProfile);
  choicesAreaEl.appendChild(profileBtn);
  const restartBtn = document.createElement('button');
  restartBtn.textContent = '重新开始人生';
  restartBtn.addEventListener('click', restartGame);
  choicesAreaEl.appendChild(restartBtn);
}

// 毕业人格画像：按四对特质高分组合生成专属标签与人格总结，随后可重新开始
function showProfile() {
  const combo = computeProfile();
  const label = PROFILE_LABELS[combo] || '无法被定义的人';
  const text = PROFILE_TEXTS[combo] || '你的人格画像超越了 16 种组合的边界——独一无二，无需定义。';
  choicesAreaEl.textContent = '';
  const box = document.createElement('div');
  box.className = 'profile-box';
  box.textContent = '毕业人格标签：【' + label + '】\n\n———— 大学四年人格总结 ————\n' + text;
  choicesAreaEl.appendChild(box);
  const restartBtn = document.createElement('button');
  restartBtn.textContent = '重新开始人生';
  restartBtn.addEventListener('click', restartGame);
  choicesAreaEl.appendChild(restartBtn);
}

// 重新开始人生：清空存档与全部状态，回到初始界面（重新选目标开局）
function restartGame() {
  try {
    localStorage.removeItem(CONFIG.STORAGE_KEY);
  } catch (e) { /* 清档失败不影响回到开始界面 */ }
  gameState.stage = 'start';
  gameState.semester = CONFIG.SEMESTER_INITIAL;
  gameState.actionPoints = CONFIG.ACTION_POINTS_PER_SEMESTER;
  gameState.currentEventText = null;
  gameState.lastResultText = null;
  gameState.pendingRandom = null;
  gameState.endingId = null;
  gameState.storyQueue = [];
  gameState.startup = CONFIG.STARTUP_INITIAL;
  gameState.dating = false;
  gameState.loveTarget = null;
  gameState.gender = null;
  gameState.tags = [];
  gameState.flags = [];
  gameState.goal = null;
  gameState.name = CONFIG.DEFAULT_PLAYER_NAME;
  CONFIG.ATTRS.forEach(function (attr) {
    gameState[attr.key] = attr.initial;
  });
  Object.keys(NPCS).forEach(function (key) {
    gameState.npc[key] = NPCS[key].initial;
  });
  CONFIG.TRAIT_DIMS.forEach(function (pair) {
    gameState.traits[pair.first.key] = 0;
    gameState.traits[pair.second.key] = 0;
  });
  choicesAreaEl.textContent = '';
  renderState();
  startScreenEl.classList.remove('hidden');
}

// ============ 点击音效 ============
// 轻快的"滴"声：优先播放 CONFIG.AUDIO.SRC 指定的音频文件；
// 其次播放 index.html 中 #click-audio 元素（音效文件接口）；
// 均未配置时用 Web Audio API 合成。右上角按钮可开关。

const soundBtnEl = document.getElementById('sound-btn');
const clickAudioEl = document.getElementById('click-audio');

let audioEl = null;
let audioCtx = null;
let soundOn = true; // 点击音效默认开启

function syncSoundBtn() {
  soundBtnEl.textContent = soundOn ? '音效：开' : '音效：关';
  if (soundOn) {
    soundBtnEl.classList.add('active');
  } else {
    soundBtnEl.classList.remove('active');
  }
}

function getAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null; // 无 AudioContext 的环境（如自动化测试桩）静默跳过
  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

// 播放一段短促的合成"滴"声
function playSynthClick() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const durationSec = CONFIG.AUDIO.CLICK_DURATION_MS / 1000;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(CONFIG.AUDIO.CLICK_FREQ, t);
  osc.frequency.exponentialRampToValueAtTime(CONFIG.AUDIO.CLICK_FREQ * 1.5, t + durationSec);
  gain.gain.setValueAtTime(CONFIG.AUDIO.VOLUME, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + durationSec + 0.02);
}

function playClickSound() {
  if (!soundOn) return;
  try {
    if (CONFIG.AUDIO.SRC) {
      if (!audioEl) audioEl = new Audio(CONFIG.AUDIO.SRC);
      audioEl.volume = CONFIG.AUDIO.VOLUME;
      audioEl.currentTime = 0;
      audioEl.play();
      return;
    }
    if (clickAudioEl && clickAudioEl.src) { // index.html 预留的音效文件接口
      clickAudioEl.volume = CONFIG.AUDIO.VOLUME;
      clickAudioEl.currentTime = 0;
      clickAudioEl.play();
      return;
    }
    playSynthClick();
  } catch (e) { /* 音效播放失败不影响游戏进行 */ }
}

soundBtnEl.addEventListener('click', function () {
  soundOn = !soundOn;
  syncSoundBtn();
});
syncSoundBtn();

// ============ 启动流程 ============

function startGame(goal) {
  gameState.stage = 'story';
  gameState.semester = CONFIG.SEMESTER_INITIAL;
  gameState.actionPoints = CONFIG.ACTION_POINTS_PER_SEMESTER;
  gameState.currentEventText = null;
  gameState.lastResultText = null;
  gameState.pendingRandom = null;
  gameState.endingId = null;
  gameState.startup = CONFIG.STARTUP_INITIAL;
  gameState.dating = false;
  gameState.loveTarget = null;
  gameState.gender = null; // 视角性别由序章选择决定
  gameState.tags = [];
  gameState.flags = [];
  gameState.goal = (goal && GOALS[goal]) ? goal : null; // 开局目标由弹窗选择
  fogHandled = false;
  CONFIG.ATTRS.forEach(function (attr) {
    gameState[attr.key] = attr.initial;
  });
  Object.keys(NPCS).forEach(function (key) {
    gameState.npc[key] = NPCS[key].initial;
  });
  CONFIG.TRAIT_DIMS.forEach(function (pair) {
    gameState.traits[pair.first.key] = 0;
    gameState.traits[pair.second.key] = 0;
  });
  // 序章（出身 → 专业）→ 第一学期主事件
  gameState.storyQueue = STORY_EVENTS.prologue.map(function (e) { return e.id; })
    .concat(getSemesterStoryIds(CONFIG.SEMESTER_INITIAL));
  showStoryEvent();
}

// ============ 开始界面：点击开始 → 选择目标 → 进入序章 ============

const startBtnEl = document.getElementById('start-btn');
const goalModalEl = document.getElementById('goal-modal');
const nameModalEl = document.getElementById('name-modal');
const nameInputEl = document.getElementById('name-input');
const nameConfirmEl = document.getElementById('name-confirm');

startBtnEl.addEventListener('click', function () {
  playClickSound();
  // 先起名字，再选目标
  nameInputEl.value = '';
  nameModalEl.classList.remove('hidden');
});

nameConfirmEl.addEventListener('click', function () {
  playClickSound();
  const input = nameInputEl.value.trim();
  gameState.name = input || CONFIG.DEFAULT_PLAYER_NAME;
  saveState();
  nameModalEl.classList.add('hidden');
  goalModalEl.classList.remove('hidden'); // 起名完成后进入目标选择
});

Object.keys(GOALS).forEach(function (goalId) {
  const goalBtnEl = document.getElementById('goal-btn-' + goalId);
  goalBtnEl.addEventListener('click', function () {
    playClickSound();
    goalModalEl.classList.add('hidden');
    startScreenEl.classList.add('hidden');
    startGame(goalId);
  });
});

// 恢复游戏画面：本地启动续玩与云端存档进入共用（stage 决定恢复到剧情/行动/结局/开始）
function resumeGameUI() {
  if (gameState.stage === 'story' && findStoryEvent(gameState.storyQueue[0])) {
    // 续玩：恢复到中断的剧情事件
    startScreenEl.classList.add('hidden');
    showStoryEvent();
  } else if (gameState.stage === 'playing') {
    // 续玩：行动点分配阶段（含挂起的随机事件）；行动点耗尽则回到结算弹窗
    startScreenEl.classList.add('hidden');
    renderState();
    if (gameState.actionPoints <= 0) {
      openSettleModal();
    } else {
      renderChoices();
    }
  } else if (gameState.stage === 'ended' && findEnding(gameState.endingId)) {
    // 续玩：恢复结局画面
    startScreenEl.classList.add('hidden');
    showEnding(gameState.endingId);
  } else {
    gameState.stage = 'start';
    renderState();
    startScreenEl.classList.remove('hidden');
  }
}

// ============ 云端账号 & 存档大厅（对接 server/index.js） ============
// 模块1：登录/注册全屏遮罩；模块2：存档大厅。
// 约定：未登录绝不显示游戏主界面（登录遮罩 z-index 最高且不透明）。

const loginScreenEl = document.getElementById('login-screen');
const lobbyScreenEl = document.getElementById('lobby-screen');
const loginUsernameEl = document.getElementById('login-username');
const loginPasswordEl = document.getElementById('login-password');
const loginErrorEl = document.getElementById('login-error');
const loginBtnEl = document.getElementById('login-btn');
const registerBtnEl = document.getElementById('register-btn');
const lobbyUsernameEl = document.getElementById('lobby-username');
const lobbyTipEl = document.getElementById('lobby-tip');
const lobbyGridEl = document.getElementById('lobby-grid');
const lobbyLeaderboardBtnEl = document.getElementById('lobby-leaderboard-btn');
const lobbyLogoutBtnEl = document.getElementById('lobby-logout-btn');
const createSaveModalEl = document.getElementById('create-save-modal');
const createSaveInputEl = document.getElementById('create-save-input');
const createSaveErrorEl = document.getElementById('create-save-error');
const createSaveConfirmEl = document.getElementById('create-save-confirm');
const createSaveCancelEl = document.getElementById('create-save-cancel');
const leaderboardModalEl = document.getElementById('leaderboard-modal');
const leaderboardListEl = document.getElementById('leaderboard-list');
const leaderboardRefreshEl = document.getElementById('leaderboard-refresh');
const leaderboardCloseEl = document.getElementById('leaderboard-close');
const backLobbyBtnEl = document.getElementById('back-lobby-btn');   // 💾 保存并返回大厅（折叠菜单内）
const menuBtnEl = document.getElementById('menu-btn');              // ☰ 折叠菜单按钮
const gameMenuEl = document.getElementById('game-menu');            // 下拉菜单容器
const continueModalEl = document.getElementById('continue-modal');  // 继续/重新开始弹窗
const continueTextEl = document.getElementById('continue-modal-text');
const continueYesEl = document.getElementById('continue-yes');
const continueRestartEl = document.getElementById('continue-restart');
const menuGalleryBtnEl = document.getElementById('menu-gallery-btn');   // 📖 查看结局图鉴（折叠菜单内）
const deleteSaveModalEl = document.getElementById('delete-save-modal'); // 删除存档确认弹窗
const deleteSaveTextEl = document.getElementById('delete-save-text');
const deleteSaveConfirmEl = document.getElementById('delete-save-confirm');
const deleteSaveCancelEl = document.getElementById('delete-save-cancel');

let cloudUser = null;   // 已登录用户 { userId, username }
let currentSave = null; // 当前进入的云端存档 { id, character_name }

function showLoginError(message) {
  loginErrorEl.textContent = message || '';
  loginErrorEl.classList.toggle('hidden', !message);
}

// 统一的后端请求封装：返回 { ok, data }
function apiFetch(path, options) {
  return fetch(CONFIG.API_BASE + path, Object.assign({
    headers: { 'Content-Type': 'application/json' }
  }, options)).then(function (res) {
    return res.json().then(function (data) {
      return { ok: res.ok, data: data };
    });
  });
}

// ---------- 模块1：登录 / 注册 ----------

function login() {
  const username = loginUsernameEl.value.trim();
  const password = loginPasswordEl.value;
  if (!username || !password) {
    showLoginError('请输入账号和密码');
    return;
  }
  showLoginError('');
  apiFetch('/api/login', {
    method: 'POST',
    body: JSON.stringify({ username: username, password: password })
  }).then(function (res) {
    if (res.ok && res.data.success) {
      afterLoginSuccess(res.data.userId, res.data.username);
    } else {
      showLoginError((res.data && res.data.message) || '登录失败');
    }
  }).catch(function () {
    showLoginError('无法连接服务器，请先启动后端：cd server 后执行 node index.js');
  });
}

function register() {
  const username = loginUsernameEl.value.trim();
  const password = loginPasswordEl.value;
  if (!username || !password) {
    showLoginError('注册也需要填写账号和密码');
    return;
  }
  // 密码规则校验（规则常量在 config.js PASSWORD_RULE；后端 /api/register 有同样的拦截）
  const rule = CONFIG.PASSWORD_RULE;
  if (password.length < rule.MIN || password.length > rule.MAX || !rule.PATTERN.test(password)) {
    showLoginError('密码须为 ' + rule.MIN + '~' + rule.MAX + ' 位、只含数字和字母');
    return;
  }
  showLoginError('');
  apiFetch('/api/register', {
    method: 'POST',
    body: JSON.stringify({ username: username, password: password })
  }).then(function (res) {
    if (res.ok && res.data.success) {
      // 注册成功即自动登录
      afterLoginSuccess(res.data.userId, res.data.username);
    } else {
      showLoginError((res.data && res.data.message) || '注册失败');
    }
  }).catch(function () {
    showLoginError('无法连接服务器，请先启动后端：cd server 后执行 node index.js');
  });
}

function afterLoginSuccess(userId, username) {
  cloudUser = { userId: userId, username: username };
  try {
    localStorage.setItem(CONFIG.CLOUD_USER_KEY, JSON.stringify(cloudUser));
  } catch (e) { /* 本地记录失败不影响登录态 */ }
  loginScreenEl.classList.add('hidden');
  updateHeaderAuthButtons();
  openLobby();
}

function logout() {
  cloudUser = null;
  currentSave = null;
  try {
    localStorage.removeItem(CONFIG.CLOUD_USER_KEY);
    localStorage.removeItem(CONFIG.CLOUD_SAVE_KEY);
  } catch (e) { /* 忽略 */ }
  lobbyScreenEl.classList.add('hidden');
  leaderboardModalEl.classList.add('hidden');
  updateHeaderAuthButtons();
  loginPasswordEl.value = ''; // 保留账号方便下次登录，只清空密码
  loginScreenEl.classList.remove('hidden'); // 退出后回到登录遮罩，绝不露出游戏主界面
}

// 头部 ☰ 菜单按钮：登录后显示，未登录隐藏（退出登录只在存档大厅，游戏内菜单不含）
function updateHeaderAuthButtons() {
  const loggedIn = !!cloudUser;
  menuBtnEl.classList.toggle('hidden', !loggedIn);
  gameMenuEl.classList.add('hidden');
}

// ---------- 游戏内退出入口：强制保存 + 返回大厅 / 退出登录 ----------

// 强制把当前 gameState 保存到云端（等待服务器响应）；未进入云端存档时直接跳过。
// 与 syncCloudSave 的区别：本函数返回 Promise，可确保保存成功后再切换界面。
function forceSyncCloudSave() {
  if (!currentSave) return Promise.resolve(false);
  try {
    if (cloudSyncTimer) { clearTimeout(cloudSyncTimer); cloudSyncTimer = null; } // 取消挂起的防抖，避免重复上报
  } catch (e) { /* 忽略 */ }
  return apiFetch('/api/saves/update', {
    method: 'POST',
    body: JSON.stringify({
      saveId: currentSave.id,
      game_state: JSON.stringify(gameState),
      is_all_endings_unlocked: getUnlockedEndings().length >= ENDINGS.length
    })
  }).then(function () { return true; }).catch(function () { return false; });
}

// 💾 保存并返回大厅：先强制保存 → 再切到大厅并刷新卡片列表（折叠菜单内触发）
function backToLobby() {
  gameMenuEl.classList.add('hidden');
  playClickSound();
  saveState(); // 本地持久化（内部也会触发一次静默云同步）
  forceSyncCloudSave().then(function (saved) {
    currentSave = null;
    try { localStorage.removeItem(CONFIG.CLOUD_SAVE_KEY); } catch (e) { /* 忽略 */ }
    openLobby(saved
      ? '进度已保存到云端，选择一个人生继续，或创建新的角色。'
      : '已返回大厅（云端保存失败，下次进入该存档会读取服务器最近一次的进度）。');
  });
}

// 🚪 游戏内退出登录：先强制保存 → 清登录态 → 回登录界面
function logoutFromGame() {
  playClickSound();
  saveState();
  forceSyncCloudSave().then(function () {
    logout();
  });
}

// ---------- 模块2：存档大厅 ----------

function openLobby(doneTip) {
  lobbyUsernameEl.textContent = cloudUser ? cloudUser.username : '';
  lobbyScreenEl.classList.remove('hidden');
  refreshLobby(doneTip);
}

// doneTip：可选。刷新成功后优先显示的提示（如"进度已保存到云端"），避免被默认文案覆盖
function refreshLobby(doneTip) {
  lobbyTipEl.textContent = '正在读取云端存档…';
  lobbyGridEl.innerHTML = '';
  apiFetch('/api/saves/' + cloudUser.userId).then(function (res) {
    if (!res.ok || !res.data.success) {
      lobbyTipEl.textContent = (res.data && res.data.message) || '读取存档失败';
      return;
    }
    const saves = res.data.saves || [];
    lobbyTipEl.textContent = doneTip || (saves.length > 0
      ? '选择一个人生继续，或创建新的角色。'
      : '还没有存档，创建你的第一个角色吧。');
    saves.forEach(function (save) {
      lobbyGridEl.appendChild(buildSaveCard(save));
    });
    if (saves.length < 10) {
      lobbyGridEl.appendChild(buildNewSaveCard());
    }
  }).catch(function () {
    lobbyTipEl.textContent = '无法连接服务器，请确认后端已启动（node server/index.js）。';
  });
}

// 存档卡片：角色名 + 进度标签 + 进入/删除按钮（DOM 构建防注入）
function buildSaveCard(save) {
  const card = document.createElement('div');
  card.className = 'save-card';

  const name = document.createElement('h3');
  name.className = 'save-card-name';
  name.textContent = save.character_name;
  card.appendChild(name);

  const meta = document.createElement('div');
  meta.className = 'save-card-meta';
  const tag = document.createElement('span');
  tag.className = 'save-tag ' + (save.is_completed ? 'done' : 'progress');
  tag.textContent = save.is_completed ? '🏆 已集齐全图鉴' : '⏳ 人生进行中';
  meta.appendChild(tag);
  card.appendChild(meta);

  const actions = document.createElement('div');
  actions.className = 'save-card-actions';

  const btn = document.createElement('button');
  btn.className = 'save-card-btn';
  btn.textContent = '进 入';
  btn.addEventListener('click', function () {
    playClickSound();
    enterSave(save);
  });
  actions.appendChild(btn);

  const del = document.createElement('button');
  del.className = 'save-card-delete';
  del.textContent = '🗑';
  del.title = '删除存档「' + save.character_name + '」';
  del.addEventListener('click', function () {
    playClickSound();
    requestDeleteSave(save);
  });
  actions.appendChild(del);

  card.appendChild(actions);
  return card;
}

// "新建角色"虚线卡片
function buildNewSaveCard() {
  const card = document.createElement('div');
  card.className = 'save-card save-card-new';
  const icon = document.createElement('div');
  icon.className = 'save-card-new-icon';
  icon.textContent = '＋';
  card.appendChild(icon);
  const text = document.createElement('p');
  text.className = 'save-card-new-text';
  text.textContent = '新建角色';
  card.appendChild(text);
  card.addEventListener('click', function () {
    playClickSound();
    createSaveInputEl.value = '';
    createSaveErrorEl.classList.add('hidden');
    createSaveModalEl.classList.remove('hidden');
    createSaveInputEl.focus();
  });
  return card;
}

function createSave() {
  const name = createSaveInputEl.value.trim();
  if (!name) {
    createSaveErrorEl.classList.remove('hidden');
    createSaveInputEl.focus();
    return;
  }
  createSaveConfirmEl.disabled = true;
  apiFetch('/api/saves', {
    method: 'POST',
    body: JSON.stringify({ userId: cloudUser.userId, character_name: name })
  }).then(function (res) {
    createSaveConfirmEl.disabled = false;
    if (res.ok && res.data.success) {
      createSaveModalEl.classList.add('hidden');
      refreshLobby();
    } else {
      lobbyTipEl.textContent = (res.data && res.data.message) || '创建失败';
      createSaveModalEl.classList.add('hidden');
    }
  }).catch(function () {
    createSaveConfirmEl.disabled = false;
    createSaveModalEl.classList.add('hidden');
    lobbyTipEl.textContent = '无法连接服务器，创建失败。';
  });
}

// 进入存档：先拉取 game_state 判断有无进度——
// 有进度 → 弹出"继续进度 / 重新开始"询问；无进度 → 直接以全新状态进入
let pendingEnterSave = null; // 已拉取、待玩家选择"继续/重新开始"的存档 { save, rawState }

function enterSave(save) {
  lobbyTipEl.textContent = '正在进入「' + save.character_name + '」…';
  apiFetch('/api/saves/' + cloudUser.userId + '/' + save.id).then(function (res) {
    if (!res.ok || !res.data.success) {
      lobbyTipEl.textContent = (res.data && res.data.message) || '进入存档失败';
      return;
    }
    const rawState = res.data.save.game_state;
    let savedState = null;
    if (rawState && rawState !== '{}') {
      try {
        const parsed = JSON.parse(rawState);
        if (parsed && (parsed.stage === 'story' || parsed.stage === 'playing' ||
            parsed.stage === 'ended' || parsed.stage === 'start')) {
          savedState = parsed;
        }
      } catch (e) { /* 解析失败按新档处理 */ }
    }
    const hasProgress = savedState && savedState.stage !== 'start';

    if (hasProgress) {
      // 有进度：先询问，再决定继续还是覆盖
      pendingEnterSave = { save: save, rawState: rawState };
      continueTextEl.textContent = '「' + save.character_name + '」已推进到 ' +
        getSemesterName(savedState.semester) +
        (savedState.stage === 'ended' ? '（已结局）' : '') +
        '。要继续上次的进度，还是重新开始（覆盖原档）？';
      continueModalEl.classList.remove('hidden');
      return;
    }
    applySaveEntry(save, rawState);
  }).catch(function () {
    lobbyTipEl.textContent = '无法连接服务器，进入存档失败。';
  });
}

// 真正进入存档：写入本地 → 隐藏大厅 → 按恢复逻辑显示游戏画面
function applySaveEntry(save, rawState) {
  currentSave = { id: save.id, character_name: save.character_name };
  try {
    localStorage.setItem(CONFIG.CLOUD_SAVE_KEY, String(save.id));
  } catch (e) { /* 忽略 */ }

  let restored = false;
  if (rawState && rawState !== '{}') {
    try {
      const parsed = JSON.parse(rawState);
      if (parsed && (parsed.stage === 'story' || parsed.stage === 'playing' ||
          parsed.stage === 'ended' || parsed.stage === 'start')) {
        localStorage.setItem(CONFIG.STORAGE_KEY, rawState);
        loadState();
        restored = true;
      }
    } catch (e) { /* 解析失败按新档处理 */ }
  }
  if (!restored) {
    // 全新存档：清掉本地旧状态，回到开始界面
    localStorage.removeItem(CONFIG.STORAGE_KEY);
    gameState.stage = 'start';
    renderState();
  }
  lobbyScreenEl.classList.add('hidden');
  resumeGameUI();
}

// 【继续进度】：加载服务器上的 game_state 正常进入
function continueSavedGame() {
  continueModalEl.classList.add('hidden');
  if (!pendingEnterSave) return;
  const entry = pendingEnterSave;
  pendingEnterSave = null;
  applySaveEntry(entry.save, entry.rawState);
}

// 【重新开始】：重置为全新状态并立即云同步覆盖原档，再进入开始界面
function restartSavedGame() {
  continueModalEl.classList.add('hidden');
  if (!pendingEnterSave) return;
  const save = pendingEnterSave.save;
  pendingEnterSave = null;
  resetGameStateToNew();
  try {
    localStorage.removeItem(CONFIG.STORAGE_KEY);
    localStorage.setItem(CONFIG.CLOUD_SAVE_KEY, String(save.id));
  } catch (e) { /* 忽略 */ }
  currentSave = { id: save.id, character_name: save.character_name };
  saveState(); // 本地持久化 + 云同步：全新的空档立即覆盖服务器上的旧进度
  lobbyScreenEl.classList.add('hidden');
  resumeGameUI();
}

// 把 gameState 恢复为初始值（与脚本加载时的声明初始化保持一致）
function resetGameStateToNew() {
  gameState.stage = 'start';
  gameState.semester = CONFIG.SEMESTER_INITIAL;
  gameState.actionPoints = CONFIG.ACTION_POINTS_PER_SEMESTER;
  gameState.storyQueue = [];
  gameState.pendingRandom = null;
  gameState.currentEventText = null;
  gameState.lastResultText = null;
  gameState.endingId = null;
  gameState.startup = CONFIG.STARTUP_INITIAL;
  gameState.dating = false;
  gameState.loveTarget = null;
  gameState.gender = null;
  gameState.tags = [];
  gameState.goal = null;
  gameState.name = CONFIG.DEFAULT_PLAYER_NAME;
  CONFIG.ATTRS.forEach(function (attr) {
    gameState[attr.key] = attr.initial;
  });
  Object.keys(NPCS).forEach(function (key) {
    gameState.npc[key] = NPCS[key].initial;
  });
  CONFIG.TRAIT_DIMS.forEach(function (pair) {
    gameState.traits[pair.first.key] = 0;
    gameState.traits[pair.second.key] = 0;
  });
}

// ---------- 云端同步：每次本地存档时静默上报（含集齐判定，供排行榜计使用） ----------

// 云同步防抖：连续的状态变化只合并为最后一次上报（CONFIG.CLOUD_SYNC_DEBOUNCE_MS 延迟），
// 返回大厅/退出登录等关键节点由 forceSyncCloudSave 立即 flush，玩家完全无感知
let cloudSyncTimer = null;

function syncCloudSave() {
  if (!currentSave) return;
  try {
    if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(flushCloudSave, CONFIG.CLOUD_SYNC_DEBOUNCE_MS);
  } catch (e) { /* 忽略 */ }
}

// 立即上传当前状态（取消挂起的防抖定时器，发射后不管）
function flushCloudSave() {
  try {
    if (cloudSyncTimer) { clearTimeout(cloudSyncTimer); cloudSyncTimer = null; }
  } catch (e) { /* 忽略 */ }
  if (!currentSave) return;
  try {
    fetch(CONFIG.API_BASE + '/api/saves/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        saveId: currentSave.id,
        userId: cloudUser ? cloudUser.userId : null, // 归属校验：后端按 id + user_id 双条件防越权
        game_state: JSON.stringify(gameState),
        is_all_endings_unlocked: getUnlockedEndings().length >= ENDINGS.length
      })
    }).catch(function () { /* 同步失败不打断游戏 */ });
  } catch (e) { /* 忽略 */ }
}

// ---------- 全服排行榜 ----------

function renderLeaderboard() {
  leaderboardListEl.innerHTML = '';
  const loading = document.createElement('p');
  loading.className = 'lb-empty';
  loading.textContent = '正在读取排行榜…';
  leaderboardListEl.appendChild(loading);

  apiFetch('/api/leaderboard').then(function (res) {
    leaderboardListEl.innerHTML = '';
    if (!res.ok || !res.data.success) {
      const fail = document.createElement('p');
      fail.className = 'lb-empty';
      fail.textContent = (res.data && res.data.message) || '读取排行榜失败';
      leaderboardListEl.appendChild(fail);
      return;
    }
    const rows = res.data.leaderboard || [];
    if (rows.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'lb-empty';
      empty.textContent = '还没有人集齐全图鉴，第一个竞速者就是你！';
      leaderboardListEl.appendChild(empty);
      return;
    }
    rows.forEach(function (row, index) {
      const item = document.createElement('div');
      item.className = 'lb-row' + (index < 3 ? ' top' + (index + 1) : '');

      const rank = document.createElement('span');
      rank.className = 'lb-rank';
      rank.textContent = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : (index + 1);
      item.appendChild(rank);

      const name = document.createElement('span');
      name.className = 'lb-name';
      name.textContent = row.username;
      item.appendChild(name);

      const char = document.createElement('span');
      char.className = 'lb-char';
      char.textContent = '角色：' + row.character_name;
      item.appendChild(char);

      const time = document.createElement('span');
      time.className = 'lb-time';
      time.textContent = formatDuration(row.best_time);
      item.appendChild(time);

      leaderboardListEl.appendChild(item);
    });
  }).catch(function () {
    leaderboardListEl.innerHTML = '';
    const fail = document.createElement('p');
    fail.className = 'lb-empty';
    fail.textContent = '无法连接服务器。';
    leaderboardListEl.appendChild(fail);
  });
}

function showLeaderboard() {
  leaderboardModalEl.classList.remove('hidden');
  renderLeaderboard();
}

// ---------- 事件绑定与启动门禁 ----------

loginBtnEl.addEventListener('click', function () { playClickSound(); login(); });
registerBtnEl.addEventListener('click', function () { playClickSound(); register(); });
loginPasswordEl.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') login();
});
lobbyLeaderboardBtnEl.addEventListener('click', function () { playClickSound(); showLeaderboard(); });
backLobbyBtnEl.addEventListener('click', backToLobby);
lobbyLogoutBtnEl.addEventListener('click', logoutFromGame); // 退出登录只在存档大厅：先保存再退出（无云端存档时保存自动跳过）

// ☰ 折叠菜单：点击切换展开/收起；点击菜单外区域自动收起
menuBtnEl.addEventListener('click', function (e) {
  playClickSound();
  e.stopPropagation();
  gameMenuEl.classList.toggle('hidden');
});
document.addEventListener('click', function (e) {
  if (gameMenuEl.classList.contains('hidden')) return;
  if (gameMenuEl.contains(e.target) || menuBtnEl.contains(e.target)) return;
  gameMenuEl.classList.add('hidden');
});
// 菜单内点击音效开关后自动收起（音效本身的切换逻辑由引擎模块的监听处理）
soundBtnEl.addEventListener('click', function () {
  gameMenuEl.classList.add('hidden');
});
continueYesEl.addEventListener('click', function () { playClickSound(); continueSavedGame(); });
continueRestartEl.addEventListener('click', function () { playClickSound(); restartSavedGame(); });

// 📖 游戏内查看结局图鉴（折叠菜单内）：打开图鉴弹窗，不离开当前对局
menuGalleryBtnEl.addEventListener('click', function () {
  playClickSound();
  gameMenuEl.classList.add('hidden');
  renderGallery();
  galleryModalEl.classList.remove('hidden');
});

// ---------- 删除存档（大厅） ----------
let pendingDeleteSave = null; // 待确认删除的存档 { id, name }

function requestDeleteSave(save) {
  pendingDeleteSave = { id: save.id, name: save.character_name };
  deleteSaveTextEl.textContent = '确定要删除角色「' + save.character_name + '」吗？该进度将无法恢复。';
  deleteSaveModalEl.classList.remove('hidden');
}

deleteSaveCancelEl.addEventListener('click', function () {
  playClickSound();
  deleteSaveModalEl.classList.add('hidden');
  pendingDeleteSave = null;
});

deleteSaveConfirmEl.addEventListener('click', function () {
  playClickSound();
  if (!pendingDeleteSave) { deleteSaveModalEl.classList.add('hidden'); return; }
  const target = pendingDeleteSave;
  pendingDeleteSave = null;
  apiFetch('/api/saves/delete', {
    method: 'POST',
    body: JSON.stringify({ userId: cloudUser.userId, saveId: target.id })
  }).then(function (res) {
    deleteSaveModalEl.classList.add('hidden');
    if (!res.ok || !res.data.success) {
      lobbyTipEl.textContent = (res.data && res.data.message) || '删除存档失败';
      return;
    }
    // 若删除的正是当前挂载的存档，清掉本地挂载与恢复键
    if (currentSave && currentSave.id === target.id) {
      currentSave = null;
      try { localStorage.removeItem(CONFIG.CLOUD_SAVE_KEY); } catch (e) { /* 忽略 */ }
    }
    refreshLobby('已删除存档「' + target.name + '」。');
  }).catch(function () {
    deleteSaveModalEl.classList.add('hidden');
    lobbyTipEl.textContent = '无法连接服务器，删除存档失败。';
  });
});
createSaveConfirmEl.addEventListener('click', function () { playClickSound(); createSave(); });
createSaveCancelEl.addEventListener('click', function () { createSaveModalEl.classList.add('hidden'); });
createSaveInputEl.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') { playClickSound(); createSave(); }
});
leaderboardRefreshEl.addEventListener('click', function () { playClickSound(); renderLeaderboard(); });
leaderboardCloseEl.addEventListener('click', function () { leaderboardModalEl.classList.add('hidden'); });

// 启动：恢复本地状态并渲染游戏画面。
// 注意：必须放在云端模块（loginScreenEl/currentSave 等 const/let 声明）之后——
// loadState 内部会调用 saveState → syncCloudSave 访问 currentSave，提前执行会触发 TDZ 报错导致整个脚本崩溃
loadState();
resumeGameUI();

// 启动门禁：有登录态 → 直接进大厅；没有 → 显示登录遮罩（盖住游戏主界面）
(function initCloudGate() {
  try {
    cloudUser = JSON.parse(localStorage.getItem(CONFIG.CLOUD_USER_KEY) || 'null');
  } catch (e) {
    cloudUser = null;
  }
  if (!cloudUser || !cloudUser.userId) cloudUser = null;
  updateHeaderAuthButtons(); // 登录态决定头部"保存并返回大厅/退出登录"按钮的显隐
  if (cloudUser) {
    loginScreenEl.classList.add('hidden');
    openLobby();
  } else {
    loginScreenEl.classList.remove('hidden');
    lobbyScreenEl.classList.add('hidden');
  }
})();
