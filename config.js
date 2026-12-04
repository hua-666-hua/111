// 《宿舍怪谈》全局配置常量
// 依据 .trae/rules/project_rules.md：所有常量必须集中定义于此，禁止在逻辑代码中硬编码

const CONFIG = {
  // 理智值（Sanity）
  INITIAL_SANITY: 100,      // 初始理智值
  MIN_SANITY: 0,            // 理智下限
  MAX_SANITY: 100,          // 理智上限

  // 结局判定阈值
  ENDING_THRESHOLD_GOOD: 60, // ENDING_A 要求：理智 >= 60 且线索 >= 3
  ENDING_THRESHOLD_BAD: 30,  // ENDING_C 触发条件之一：理智 < 30
  ENDING_MIN_CLUES: 3,       // ENDING_A 要求的线索数量下限

  // 表现层
  TYPE_SPEED_MS: 30, // 打字机效果每个字的间隔毫秒数

  // 解谜机制（N2A 走廊门牌谜题）
  PUZZLE: {
    QUESTION: '门牌号依次是 302, 303, __, 305，空格处该填什么？',
    ANSWER: '304',
    NEXT_NODE: '谜题1',        // 答对后跳转的剧情节点
    CLUE_ON_ENTER: '宿管纸条', // 参与解谜即细读宿管通知，获得该线索
    CLUE_ON_CORRECT: '404房间钥匙',
    WRONG_SANITY_DELTA: -15,   // 答错扣减的理智值
    WRONG_MESSAGE: '门牌号错误，理智受损',
    DEBOUNCE_MS: 1500          // 提交按钮防抖时长（毫秒）
  },

  // 环境音效
  AUDIO: {
    SRC: '',                  // 自定义音频路径（如 'audio/ambient.mp3'）；留空则用 Web Audio API 合成心跳声
    VOLUME: 0.35,             // 音量（0 - 1）
    HEARTBEAT_INTERVAL_MS: 1000 // 心跳周期（毫秒）
  },

  // 二周目（隐藏内容）
  TRUE_ENDING_NODE: 'ENDING_A', // 判定二周目所依据的结局节点

  // localStorage 存档键名
  STORAGE_KEY: 'dorm-horror-save',            // 核心状态存档
  UNLOCKED_ENDINGS_KEY: 'dorm-horror-endings' // 已解锁结局列表
};
