// 《宿舍怪谈》核心游戏逻辑
// 遵循 .trae/rules/project_rules.md：常量取自 config.js，状态为全局对象并即时持久化，读取 localStorage 用 try-catch

// ============ 核心状态（全局对象） ============

const gameState = {
  currentNode: 'START',
  sanity: CONFIG.INITIAL_SANITY,
  clues: []
  
};

// ============ 持久化 ============

function clampSanity(value) {
  return Math.max(CONFIG.MIN_SANITY, Math.min(CONFIG.MAX_SANITY, value));
}

function saveState() {
  try {
    localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(gameState));
  } catch (e) {
    // 写入失败（如隐私模式）不影响游戏进行
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;
    if (typeof parsed.currentNode === 'string' && storyData[parsed.currentNode]) {
      gameState.currentNode = parsed.currentNode;
    }
    if (typeof parsed.sanity === 'number') {
      gameState.sanity = clampSanity(parsed.sanity);
    }
    if (Array.isArray(parsed.clues)) {
      gameState.clues = parsed.clues.filter(function (c) { return typeof c === 'string'; });
    }
  } catch (e) {
    // JSON 解析失败，按无存档处理，保留初始状态
  }
}

function recordUnlockedEnding(nodeId) {
  const list = readUnlockedEndings();
  if (!list.includes(nodeId)) {
    list.push(nodeId);
    try {
      localStorage.setItem(CONFIG.UNLOCKED_ENDINGS_KEY, JSON.stringify(list));
    } catch (e) {
      // 写入失败时忽略，不影响结局展示
    }
  }
}

// ============ 解谜机制（N2A 门牌谜题） ============

const puzzleModalEl = document.getElementById('puzzle-modal');
const puzzleQuestionEl = document.getElementById('puzzle-question');
const puzzleInputEl = document.getElementById('puzzle-input');
const puzzleMessageEl = document.getElementById('puzzle-message');
const puzzleSubmitBtn = document.getElementById('puzzle-submit');
const puzzleCancelBtn = document.getElementById('puzzle-cancel');

let puzzleLocked = false; // 防抖锁：true 期间忽略提交

function openPuzzleModal() {
  puzzleQuestionEl.textContent = CONFIG.PUZZLE.QUESTION;
  puzzleInputEl.value = '';
  puzzleMessageEl.textContent = '';
  puzzleModalEl.classList.remove('hidden');
  puzzleInputEl.focus();
}

function closePuzzleModal() {
  puzzleModalEl.classList.add('hidden');
}

function unlockPuzzleButton() {
  puzzleLocked = false;
  puzzleSubmitBtn.disabled = false;
}

function addClueIfAbsent(clue) {
  if (clue && gameState.clues.indexOf(clue) === -1) {
    gameState.clues.push(clue);
  }
}

function submitPuzzle() {
  // 【防抖核心】提交后立即锁死按钮 1.5 秒，防止连点重复扣理智
  if (puzzleLocked) return;
  puzzleLocked = true;
  puzzleSubmitBtn.disabled = true;

  const answer = puzzleInputEl.value.trim();

  if (answer === CONFIG.PUZZLE.ANSWER) {
    // 答对：获得线索，进入下一个剧情节点
    addClueIfAbsent(CONFIG.PUZZLE.CLUE_ON_ENTER);
    addClueIfAbsent(CONFIG.PUZZLE.CLUE_ON_CORRECT);
    closePuzzleModal();
    setTimeout(unlockPuzzleButton, CONFIG.PUZZLE.DEBOUNCE_MS);
    gameState.currentNode = CONFIG.PUZZLE.NEXT_NODE;
    saveState();
    renderNode(CONFIG.PUZZLE.NEXT_NODE);
  } else {
    // 答错：理智受损，允许重试
    gameState.sanity = clampSanity(gameState.sanity + CONFIG.PUZZLE.WRONG_SANITY_DELTA);
    renderSidebar();
    saveState();

    if (gameState.sanity < CONFIG.ENDING_THRESHOLD_BAD) {
      // 理智跌破底线：按 spec 第 4 节坠入坏结局
      puzzleMessageEl.textContent = '你的意识开始溃散……';
      setTimeout(function () {
        closePuzzleModal();
        unlockPuzzleButton();
        gameState.currentNode = 'ENDING_C';
        saveState();
        renderNode('ENDING_C');
      }, CONFIG.PUZZLE.DEBOUNCE_MS);
    } else {
      puzzleMessageEl.textContent = CONFIG.PUZZLE.WRONG_MESSAGE;
      setTimeout(unlockPuzzleButton, CONFIG.PUZZLE.DEBOUNCE_MS);
    }
  }
}

puzzleSubmitBtn.addEventListener('click', submitPuzzle);

// 输入框内按回车等同点击提交（同样受防抖锁约束）
puzzleInputEl.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    submitPuzzle();
  }
});

// 离开谜题：不惩罚，返回原节点继续
puzzleCancelBtn.addEventListener('click', closePuzzleModal);

// ============ 结局图鉴 ============

const galleryBtnEl = document.getElementById('gallery-btn');
const galleryModalEl = document.getElementById('gallery-modal');
const galleryListEl = document.getElementById('gallery-list');
const galleryCloseEl = document.getElementById('gallery-close');

function readUnlockedEndings() {
  try {
    const raw = localStorage.getItem(CONFIG.UNLOCKED_ENDINGS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    // JSON 解析失败按空图鉴处理
    return [];
  }
}

function openGallery() {
  galleryListEl.textContent = '';
  const unlocked = readUnlockedEndings();

  // 依 storyData 中结局节点声明顺序展示
  Object.keys(storyData).forEach(function (nodeId) {
    const node = storyData[nodeId];
    if (!node.isEnding) return;

    const item = document.createElement('div');
    item.className = 'gallery-item';

    const nameEl = document.createElement('div');
    nameEl.className = 'gallery-name';

    const descEl = document.createElement('div');
    descEl.className = 'gallery-desc';

    if (unlocked.includes(nodeId)) {
      nameEl.textContent = node.endingName;
      nameEl.classList.add('unlocked', 'ending-' + node.endingType);
      descEl.textContent = node.endingDesc;
    } else {
      nameEl.textContent = '？？？（黑影）';
      descEl.textContent = '尚未解锁的结局。';
    }

    item.appendChild(nameEl);
    item.appendChild(descEl);
    galleryListEl.appendChild(item);
  });

  galleryModalEl.classList.remove('hidden');
}

galleryBtnEl.addEventListener('click', openGallery);
galleryCloseEl.addEventListener('click', function () {
  galleryModalEl.classList.add('hidden');
});

// ============ 环境音效开关 ============
// 若 CONFIG.AUDIO.SRC 配置了音频文件则用 new Audio() 循环播放；
// 留空则用 Web Audio API 合成低频心跳声（无需任何音频文件与第三方库）。

const soundBtnEl = document.getElementById('sound-btn');

let audioEl = null;          // 外部音频文件模式
let audioCtx = null;         // Web Audio 合成模式
let heartbeatTimer = null;
let soundOn = false;

function getAudioContext() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

// 单次"咚"：低频正弦波快速衰减
function playThump(ctx, time) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(55, time);
  osc.frequency.exponentialRampToValueAtTime(32, time + 0.2);
  gain.gain.setValueAtTime(0.001, time);
  gain.gain.exponentialRampToValueAtTime(CONFIG.AUDIO.VOLUME, time + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(time);
  osc.stop(time + 0.3);
}

// 一次心跳 = 两连跳（咚-咚）
function playHeartbeat() {
  const ctx = getAudioContext();
  const t = ctx.currentTime;
  playThump(ctx, t);
  playThump(ctx, t + 0.28);
}

function startAmbientSound() {
  if (CONFIG.AUDIO.SRC) {
    // 外部音频文件模式（预留接口：把 mp3 路径填入 CONFIG.AUDIO.SRC 即可）
    if (!audioEl) {
      audioEl = new Audio(CONFIG.AUDIO.SRC);
      audioEl.loop = true;
    }
    audioEl.volume = CONFIG.AUDIO.VOLUME;
    audioEl.play();
  } else {
    playHeartbeat();
    heartbeatTimer = setInterval(playHeartbeat, CONFIG.AUDIO.HEARTBEAT_INTERVAL_MS);
  }
  soundOn = true;
  soundBtnEl.textContent = '音效：开';
  soundBtnEl.classList.add('active');
}

function stopAmbientSound() {
  if (audioEl) {
    audioEl.pause();
  }
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  soundOn = false;
  soundBtnEl.textContent = '音效：关';
  soundBtnEl.classList.remove('active');
}

soundBtnEl.addEventListener('click', function () {
  if (soundOn) {
    stopAmbientSound();
  } else {
    startAmbientSound();
  }
});

// ============ 状态机推进 ============

function handleChoice(choice) {
  // 解谜选项：不直接跳转，弹出输入框谜题
  if (choice.puzzle) {
    openPuzzleModal();
    return;
  }

  // 1. 理智变化（钳制在 0 - 100）
  gameState.sanity = clampSanity(gameState.sanity + choice.sanityDelta);

  // 2. 线索收集（去重）
  if (choice.clue && gameState.clues.indexOf(choice.clue) === -1) {
    gameState.clues.push(choice.clue);
  }

  // 3. 计算目标节点
  let next = choice.next;
  const endingNode = storyData[next];
  if (gameState.sanity < CONFIG.ENDING_THRESHOLD_BAD) {
    // 理智过低：无论去往何处，直接坠入坏结局
    next = 'ENDING_C';
  } else if (endingNode && endingNode.isEnding) {
    // 按 spec.md 第 4 节判定：达成 ENDING_A 条件的，从兜底结局升格为真结局
    if (next === 'ENDING_B' &&
        gameState.sanity >= CONFIG.ENDING_THRESHOLD_GOOD &&
        gameState.clues.length >= CONFIG.ENDING_MIN_CLUES) {
      next = 'ENDING_A';
    }
  }

  // 4. 更新节点并持久化
  gameState.currentNode = next;
  saveState();

  renderNode(next);
}

// ============ 渲染 ============

const textAreaEl = document.getElementById('text-area');
const choicesAreaEl = document.getElementById('choices-area');
const sanityFillEl = document.getElementById('sanity-fill');
const clueListEl = document.getElementById('clue-list');

let typingTimer = null;
let typingText = '';
let typingIndex = 0;
let typingDoneCb = null;

function typeText(text, onDone) {
  clearInterval(typingTimer);
  typingTimer = null;
  typingText = text;
  typingIndex = 0;
  typingDoneCb = onDone || null;
  textAreaEl.textContent = '';
  textAreaEl.classList.remove('done');
  textAreaEl.classList.add('typewriter');

  typingTimer = setInterval(function () {
    typingIndex++;
    textAreaEl.textContent = typingText.slice(0, typingIndex);
    if (typingIndex >= typingText.length) {
      finishTyping();
    }
  }, CONFIG.TYPE_SPEED_MS);
}

function finishTyping() {
  clearInterval(typingTimer);
  typingTimer = null;
  textAreaEl.textContent = typingText;
  textAreaEl.classList.add('done');
  const cb = typingDoneCb;
  typingDoneCb = null;
  if (cb) cb();
}

// 打字机跳过：播放中点击文本区瞬间显示全部文字；已播完则无反应
function skipTyping() {
  if (!typingTimer) return;
  finishTyping();
}

textAreaEl.addEventListener('click', skipTyping);

function renderSidebar() {
  // 理智条：宽度按百分比，颜色分三档（阈值复用 config.js 的结局阈值常量）
  const pct = (gameState.sanity / CONFIG.MAX_SANITY) * 100;
  sanityFillEl.style.width = pct + '%';
  sanityFillEl.classList.remove('sanity-safe', 'sanity-danger');
  if (pct >= CONFIG.ENDING_THRESHOLD_GOOD) {
    sanityFillEl.classList.add('sanity-safe');
  } else if (pct < CONFIG.ENDING_THRESHOLD_BAD) {
    sanityFillEl.classList.add('sanity-danger');
  }

  // 线索面板
  clueListEl.textContent = '';
  if (gameState.clues.length === 0) {
    const empty = document.createElement('li');
    empty.textContent = '（暂无线索）';
    clueListEl.appendChild(empty);
  } else {
    gameState.clues.forEach(function (clue) {
      const li = document.createElement('li');
      li.textContent = clue;
      clueListEl.appendChild(li);
    });
  }
}

function hasTrueEndingUnlocked() {
  return readUnlockedEndings().indexOf(CONFIG.TRUE_ENDING_NODE) !== -1;
}

function renderChoices(node) {
  choicesAreaEl.textContent = '';
  const trueEndingUnlocked = hasTrueEndingUnlocked();
  node.choices.forEach(function (choice) {
    // 二周目专属选项：仅解锁真结局后可见
    if (choice.requiresTrueEnding && !trueEndingUnlocked) return;
    const btn = document.createElement('button');
    btn.textContent = choice.label;
    btn.addEventListener('click', function () { handleChoice(choice); });
    choicesAreaEl.appendChild(btn);
  });
}

function renderEnding(node, nodeId) {
  recordUnlockedEnding(nodeId);

  // 结局名称横幅
  const banner = document.createElement('div');
  banner.className = 'ending-banner ending-' + node.endingType;
  banner.textContent = '【' + node.endingName + '】';
  choicesAreaEl.textContent = '';
  choicesAreaEl.appendChild(banner);

  // 重新开始
  const restartBtn = document.createElement('button');
  restartBtn.textContent = '重新开始';
  restartBtn.addEventListener('click', restartGame);
  choicesAreaEl.appendChild(restartBtn);
}

function restartGame() {
  gameState.currentNode = 'START';
  gameState.sanity = CONFIG.INITIAL_SANITY;
  gameState.clues = [];
  saveState();
  renderNode('START');
}

function renderNode(nodeId) {
  const node = storyData[nodeId] || storyData.START;
  gameState.currentNode = storyData[nodeId] ? nodeId : 'START';
  saveState();
  renderSidebar();

  const isEnding = !!node.isEnding;
  typeText(node.text, function () {
    // 二周目隐藏线索：解锁真结局后，在 START 节点文本下方额外显示
    if (node.hiddenClue && hasTrueEndingUnlocked()) {
      const clueEl = document.createElement('div');
      clueEl.className = 'hidden-clue';
      clueEl.textContent = '【隐藏线索】' + node.hiddenClue;
      textAreaEl.appendChild(clueEl);
    }
    if (isEnding) {
      renderEnding(node, gameState.currentNode);
    } else {
      renderChoices(node);
    }
  });
}

// ============ 启动：读取存档并渲染（无存档时 currentNode 即 START） ============

loadState();
renderNode(gameState.currentNode);
