// 《大学人生模拟器》全局配置常量
// 遵循 .trae/rules/project_rules.md：所有常量集中定义于此，禁止在逻辑代码中硬编码

const CONFIG = {
  // 玩家默认名字（开局未输入或留空时使用）
  DEFAULT_PLAYER_NAME: '小明',

  // 学期（semester 1~8 汉化名称，索引 = semester - 1）
  SEMESTER_NAMES: [
    '大一上', '大一下', '大二上', '大二下',
    '大三上', '大三下', '大四上', '大四下'
  ],
  SEMESTER_INITIAL: 1, // 当前学期（semester）
  SEMESTER_MAX: 8,     // 共 8 个学期；大四下结算后触发结局判定
  ACTION_POINTS_PER_SEMESTER: 3, // 每学期可用的行动点数量
  RANDOM_EVENT_CHANCE: 0.3,      // 每学期行动阶段开始触发"突发事件"（自动结算）的概率
  RANDOM_STORY_CHANCE: 0.35,     // 每学期行动阶段开始触发"随机事件"（带选项）的概率

  // 六维属性：学业/社交/健康/心情为彩色进度条展示；金钱/恋爱值为图标+数字芯片展示
  // （金钱允许为负以支持负债结局；初始值刻意偏低，属性需要四年经营而非躺赢）
  ATTRS: [
    { key: 'study',  label: '学业',   icon: '📚', initial: 20,   min: 0,    max: 100,   display: 'bar' },
    { key: 'social', label: '社交',   icon: '🎉', initial: 20,   min: 0,    max: 100,   display: 'bar' },
    { key: 'health', label: '健康',   icon: '💪', initial: 70,   min: 0,    max: 100,   display: 'bar' },
    { key: 'money',  label: '金钱',   icon: '💰', initial: 1500, min: -5000, max: 10000, display: 'chip' },
    { key: 'mood',   label: '心情',   icon: '🌤', initial: 50,   min: 0,    max: 100,   display: 'bar' },
    { key: 'love',   label: '恋爱值', icon: '💗', initial: 0,    min: 0,    max: 100,   display: 'chip' }
  ],
  ATTR_LOW_THRESHOLD: 30, // 属性百分比低于此值时进度条变红

  // 隐藏资源（非进度条，仅参与条件与结局判定）
  STARTUP_INITIAL: 0,  // 创业值初始
  STARTUP_MAX: 100,    // 创业值上限

  // 隐藏属性展示（大二下迷雾弹窗 / 大四结局面板）：未揭开时以问号条目显示达成状态，
  // 达成隐藏结局【校园传说】后才亮出"创业"真身与具体数值
  HIDDEN_ATTR: {
    NAME: '隐藏属性',
    ICON_SECRET: '❓',   // 未揭晓图标
    ICON_STARTUP: '🚀'   // 创业真身图标
  },

  // 警告阈值（行动阶段文字区提示）
  HEALTH_WARN_BELOW: 20, // 健康 < 20 触发警告
  MOOD_WARN_BELOW: 30,   // 心情 < 30 触发负面提示

  // 学期末结算头衔阈值（展示用）
  TITLE_STUDY_ABOVE: 70, // 学业 > 70 →【学霸】
  TITLE_SOCIAL_ABOVE: 60, // 社交 > 60 →【社交达人】

  // 开局目标与属性迷雾
  SEMESTER_FOG_SEMESTER: 4, // 第 4 学期结束（进入第 5 学期前）触发"属性迷雾"抉择

  // 属性迷雾期间结算弹窗的模糊描述档位（按属性进度百分比从高到低匹配，above 为最低百分比）
  SETTLE_VAGUE_LEVELS: [
    { above: 80, desc: '顶尖' },
    { above: 60, desc: '不错' },
    { above: 40, desc: '一般' },
    { above: 0,  desc: '不太妙' }
  ],

  // 性格特质四对隐藏维度（毕业人格画像）：每对取高分为玩家主导特质，平票取前者
  TRAIT_STEP: 2, // 每个选项标注的特质单次加分
  TRAIT_DIMS: [ // 维度对顺序即画像组合顺序（key 为状态属性名，label 为展示名）
    { first: { key: 'waiXiang', label: '外向度' }, second: { key: 'neiXiang', label: '内向度' } },
    { first: { key: 'liXiang',  label: '理想度' }, second: { key: 'xianShi',  label: '现实度' } },
    { first: { key: 'liZhi',    label: '理智度' }, second: { key: 'qingGan',  label: '情感度' } },
    { first: { key: 'guiHua',   label: '规划度' }, second: { key: 'suiXing',  label: '随性度' } }
  ],
  SOUL_SEARCH_SEMESTER: 5, // 大三上：触发"灵魂拷问 / 目标重审"事件的学期

  // 表现层
  TYPE_SPEED_MS: 30, // 打字机效果每个字的间隔毫秒数（事件系统接入后使用）

  // 点击音效（轻快的"滴"声；右上角按钮可开关）
  AUDIO: {
    SRC: '',               // 自定义点击音效文件路径；留空则优先用 #click-audio 元素，再回退到 Web Audio API 合成
    VOLUME: 0.25,
    CLICK_FREQ: 880,       // 合成"滴"声的起始频率（Hz）
    CLICK_DURATION_MS: 90  // 单次点击音时长（毫秒）
  },

  // localStorage 存档键名
  STORAGE_KEY: 'univ-life-save', // 核心状态存档
  UNLOCK_ENDINGS_KEY: 'unlockedEndings', // 结局图鉴：已收集结局名数组（跨局持久）
  FIRST_COMPLETED_KEY: 'firstCompletedAt', // 首次集齐全结局的时间戳（毫秒，后端排行榜用）
  COLLECTION_STARTED_KEY: 'collectionStartedAt', // 首次解锁任意结局的时间戳（毫秒），用于计算集齐用时

  // 云端后端（server/index.js）相关常量
  API_BASE: 'http://localhost:3000', // 后端服务地址
  CLOUD_USER_KEY: 'cloudUser',       // localStorage：已登录用户 { userId, username }
  CLOUD_SAVE_KEY: 'cloudSaveId',     // localStorage：当前进入的云端存档 id

  // 账号密码规则（前端注册校验与后端 /api/register 校验保持一致，改动需两边同步）
  PASSWORD_RULE: {
    PATTERN: /^[A-Za-z0-9]+$/, // 只允许数字和字母
    MIN: 6,                    // 最短长度
    MAX: 30                    // 最长长度（与 index.html 登录框 maxlength 一致）
  },

  // 云同步与排行榜（前端展示与后端校验保持一致，改动需两边同步）
  CLOUD_SYNC_DEBOUNCE_MS: 2000, // 云同步防抖：状态变化后延迟合并上报，返回大厅/退出时强制 flush
  SPEEDRUN_MIN_MS: 60000        // 排行榜最低用时门槛：低于 1 分钟视为脚本成绩不计入榜单
};
