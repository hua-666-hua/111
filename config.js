// 《大学人生模拟器》全局配置常量
// 遵循 .trae/rules/project_rules.md：所有常量集中定义于此，禁止在逻辑代码中硬编码

const CONFIG = {
  // 学期
  SEMESTER_INITIAL: 1, // 当前学期（semester）
  SEMESTER_MAX: 8,     // 共 8 个学期；第 8 学期结算后触发结局判定
  ACTION_POINTS_PER_SEMESTER: 3, // 每学期可用的行动点数量
  RANDOM_EVENT_CHANCE: 0.3,      // 每学期行动阶段开始触发"突发事件"（自动结算）的概率
  RANDOM_STORY_CHANCE: 0.35,     // 每学期行动阶段开始触发"随机事件"（带选项）的概率

  // 六维属性：学业/社交/健康/心情为彩色进度条展示；金钱/恋爱值为图标+数字芯片展示
  // （金钱允许为负以支持负债结局）
  ATTRS: [
    { key: 'study',  label: '学业',   icon: '📚', initial: 50,   min: 0,    max: 100,   display: 'bar' },
    { key: 'social', label: '社交',   icon: '🎉', initial: 30,   min: 0,    max: 100,   display: 'bar' },
    { key: 'health', label: '健康',   icon: '💪', initial: 80,   min: 0,    max: 100,   display: 'bar' },
    { key: 'money',  label: '金钱',   icon: '💰', initial: 2000, min: -5000, max: 10000, display: 'chip' },
    { key: 'mood',   label: '心情',   icon: '🌤', initial: 60,   min: 0,    max: 100,   display: 'bar' },
    { key: 'love',   label: '恋爱值', icon: '💗', initial: 0,    min: 0,    max: 100,   display: 'chip' }
  ],
  ATTR_LOW_THRESHOLD: 30, // 属性百分比低于此值时进度条变红

  // 隐藏资源（非进度条，仅参与条件与结局判定）
  STARTUP_INITIAL: 0,  // 创业值初始
  STARTUP_MAX: 100,    // 创业值上限

  // 警告阈值（行动阶段文字区提示）
  HEALTH_WARN_BELOW: 20, // 健康 < 20 触发警告
  MOOD_WARN_BELOW: 30,   // 心情 < 30 触发负面提示

  // 学期末结算头衔阈值（展示用）
  TITLE_STUDY_ABOVE: 70, // 学业 > 70 →【学霸】
  TITLE_SOCIAL_ABOVE: 60, // 社交 > 60 →【社交达人】

  // 开局目标与属性迷雾
  SEMESTER_FOG_SEMESTER: 4, // 第 4 学期结束（进入第 5 学期前）触发"属性迷雾"抉择

  // MBTI 人格维度：隐藏分系统（每对维度取高分字母，平票取前者）
  MBTI_STEP: 2, // 每个选项标注的维度单次加分
  MBTI_DIMS: [ // 维度对顺序即类型字母顺序
    ['E', 'I'], // 外向 / 内向
    ['S', 'N'], // 实感 / 直觉
    ['T', 'F'], // 思考 / 情感
    ['J', 'P']  // 判断 / 感知
  ],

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
  STORAGE_KEY: 'univ-life-save' // 核心状态存档
};
