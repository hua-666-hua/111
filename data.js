// 《大学人生模拟器》数据层：NPC / 行动 / 剧情事件 / 寒暑假 / 随机事件 / 结局
// 依据《大学人生模拟器》完整剧本 v1.0 录入
// 选项字段：label（文案）、effects（属性增减）、npc（好感增减）、flag（获得标记，字符串或数组）、
//          tag（记录到 gameState.tag，如出身/专业/恋爱对象）、outcomes（概率结果组）、
//          requires（条件，全部满足才可选）、hidden（隐藏选项：不满足条件时直接不显示）、
//          goto（选项后跳转到的支线事件 ID，插入剧情队列头部）、setGender（序章设定视角性别）
// 条件格式：{ attrs:{study:60}, attrsBelow:{money:0}, npc:{chen:40}, npcAny:{chen:60,zhao:60},
//            flags:['FLAG_X'], dating:true, startup:50, gender:'female', any:[条件,条件] }
// 事件可用 variants（变体）：按 req 从上到下匹配第一个满足的事件变体，均不满足时用默认 text/choices
// 结局可用 condFemale / textFemale：女生视角下优先使用（室友与恋爱线阵容互换）

// ============ NPC 总表（好感 0-100） ============

const NPCS = {
  // 角色阵容随序章"视角性别"互换（id 固定不变，好感与结局条件经事件变体/condFemale 适配）：
  //   男生视角 → 室友 li/chen/zhou（男），恋爱线 lin/su（女）+ gu（男）
  //   女生视角 → 室友 lin/su/gu（女），恋爱线 li（高冷学霸）/chen（阳光幽默）/zhou（游戏少年）（男）
  li:   { id: 'li',   name: '李知远', initial: 20 }, // 高冷学霸（男）：默认室友 / 女生视角恋爱线·图书馆
  chen: { id: 'chen', name: '陈嘉树', initial: 25 }, // 阳光幽默（男）：默认室友 / 女生视角恋爱线·街舞社
  zhou: { id: 'zhou', name: '周子航', initial: 20 }, // 游戏少年（男）：默认室友 / 女生视角恋爱线·小组作业
  lin:  { id: 'lin',  name: '林晚',   initial: 15 }, // 高冷学霸（女）：默认恋爱线·图书馆 / 女生视角室友
  su:   { id: 'su',   name: '苏晴',   initial: 20 }, // 阳光幽默（女）：默认恋爱线·街舞社 / 女生视角室友
  gu:   { id: 'gu',   name: '顾言',   initial: 15 }, // 男生视角恋爱线·课堂实验室（男）/ 女生视角室友·游戏少女（女）
  wang: { id: 'wang', name: '王教授', initial: 0 },  // 导师好感
  zhao: { id: 'zhao', name: '赵启明', initial: 0 },  // 创业学长
  xu:   { id: 'xu',   name: '许峰',   initial: 0 }   // 竞争对手
};

// ============ flag 标签表（用于条件提示与结局回顾） ============

const FLAG_LABELS = {
  FLAG_HARDWORK: '吃苦耐劳',
  FLAG_DORM_BOND: '宿舍粘合剂',
  FLAG_QUIET_ALLY: '安静室友',
  FLAG_SNACK_DIPLOMACY: '零食外交',
  FLAG_OBSERVER: '观察者',
  FLAG_CLUB_STUDENT: '学生会',
  FLAG_CLUB_STREET: '街舞社',
  FLAG_CLUB_CODE: '编程协会',
  FLAG_FOUR_FRIENDS: '四人帮',
  FLAG_GRUDGE: '积怨',
  FLAG_TEXT_FRIEND: '文字之交',
  FLAG_BOUNDARY: '有边界的好人',
  FLAG_SINGLE: '恢复单身',
  FLAG_DEBT: '负债',
  FLAG_GRAD_TRIP: '毕业旅行',
  FLAG_SELF_MEDIA: '自媒体',
  FLAG_CAMPUS_LEGEND: '校园传说',
  FLAG_PATH_GRADUATE: '考研路',
  FLAG_PATH_JOB: '就业路',
  FLAG_PATH_CIVIL: '考公路',
  FLAG_PATH_LIE: '躺平路'
};

// ============ 基础行动（每学期 3 行动点） ============

const ACTIONS = [
  { id: 'study',  label: '学习', desc: '泡在图书馆刷一整天题，顺带去答疑', effects: { study: 10 }, npc: { wang: 2 } },
  { id: 'social', label: '社交', desc: '和室友约饭、组局开黑', effects: { social: 10, roommatesNpc: 4 } },
  { id: 'health', label: '锻炼', desc: '操场夜跑五公里', effects: { health: 10 } },
  { id: 'money',  label: '兼职', desc: '去奶茶店打一份时薪工', effects: { money: 500 } },
  { id: 'love',   label: '恋爱', desc: '和TA度过一个下午', effects: { love: 10, loveNpc: 8 },
    requires: { dating: true } },
  { id: 'mood',   label: '休息', desc: '躺在床上刷剧充电', effects: { mood: 10 } }
];

// ============ 序章（出身 → 专业） ============

const STORY_EVENTS = {

  prologue: [
    { id: 'PROLOGUE_GENDER',
      text: '在踏入校门之前，最后一个问题——这段故事，你想以谁的视角去经历？（恋爱对象的性别与取向，由你的选择与心境自由定义，剧情结构不受影响。）',
      choices: [
        { label: '男生视角', tag: '男生', setGender: 'male' },
        { label: '女生视角', tag: '女生', setGender: 'female' }
      ]
    },
    { id: 'PROLOGUE_ORIGIN',
      text: '九月，你拖着行李箱站在大学校门口。阳光正好，新生们来来往往。你叫小明，18岁。在踏入校门之前，先告诉我——你来自哪里？',
      choices: [
        { label: '大城市', tag: '大城市', effects: { money: 1000, social: 10 },
          npc: {}, resultText: '你见过世面，卡里的生活费也比别人厚实。' },
        { label: '小县城', tag: '小县城', effects: { mood: 10, study: 5 },
          resultText: '县城中学的题海战术，让你打下了扎实的基础。' },
        { label: '农村', tag: '农村', effects: { health: 10, money: -500 }, flag: 'FLAG_HARDWORK',
          resultText: '你扛过锄头也扛得起行李，获得【吃苦耐劳】。' }
      ]
    },
    { id: 'PROLOGUE_MAJOR',
      text: '录取通知书上印着你的专业。未来四年的故事，将从这里开始。',
      choices: [
        { label: '计算机', tag: '计算机' },
        { label: '汉语言文学', tag: '汉语言文学' },
        { label: '临床医学', tag: '临床医学' },
        { label: '工商管理', tag: '工商管理' },
        { label: '土木工程', tag: '土木工程' }
      ]
    }
  ],

  // ============ 各学期主事件（键为学期号，数组内事件按顺序触发） ============

  semesters: {

    1: [
      { id: 'E1_DORM',
        variants: [
          { req: { gender: 'female' },
            text: '推开宿舍门，三个陌生女孩正在收拾东西。林晚桌上摆着《高等数学》，苏晴在群里发"今晚聚餐"，顾言戴着耳机打游戏。',
            choices: [
              { label: '热情打招呼，主动帮忙', effects: { social: 10, mood: 5 },
                npc: { su: 15, lin: 5, gu: 5 }, flag: 'FLAG_DORM_BOND' },
              { label: '默默收拾自己的床铺', effects: { study: 5, social: -5 },
                npc: { lin: 10 }, flag: 'FLAG_QUIET_ALLY' },
              { label: '拿出零食分给大家', effects: { money: -100, social: 15, mood: 5 },
                npc: { gu: 15, su: 10 }, flag: 'FLAG_SNACK_DIPLOMACY' },
              { label: '不动声色，先观察一周', hidden: true, effects: { mood: 5 },
                flag: 'FLAG_OBSERVER', resultText: '你记住了谁爱干净、谁脾气急。这份观察，迟早派上用场。' }
            ]
          },
          { req: {},
            text: '推开宿舍门，三个陌生人正在收拾东西。李知远桌上摆着《高等数学》，陈嘉树在群里发"今晚聚餐"，周子航戴着耳机打游戏。',
            choices: [
              { label: '热情打招呼，主动帮忙', effects: { social: 10, mood: 5 },
                npc: { chen: 15, li: 5, zhou: 5 }, flag: 'FLAG_DORM_BOND' },
              { label: '默默收拾自己的床铺', effects: { study: 5, social: -5 },
                npc: { li: 10 }, flag: 'FLAG_QUIET_ALLY' },
              { label: '拿出零食分给大家', effects: { money: -100, social: 15, mood: 5 },
                npc: { zhou: 15, chen: 10 }, flag: 'FLAG_SNACK_DIPLOMACY' },
              { label: '不动声色，先观察一周', hidden: true, effects: { mood: 5 },
                flag: 'FLAG_OBSERVER', resultText: '你记住了谁爱干净、谁脾气急。这份观察，迟早派上用场。' }
            ]
          }
        ]
      },
      { id: 'E1_CLASS', text: '第一次班会，辅导员刘老师扫视全班："班委竞选，谁愿意站出来？"',
        choices: [
          { label: '竞选班长', effects: { social: 15, study: 5 } },
          { label: '竞选学习委员', effects: { study: 10, social: 5 } },
          { label: '不参与，低头记笔记', effects: { mood: 5, social: -10 } }
        ]
      },
      { id: 'E1_CLUB', text: '百团大战，社团招新的帐篷排满了林荫道。',
        choices: [
          { label: '学生会', effects: { social: 15 }, flag: 'FLAG_CLUB_STUDENT' },
          { label: '街舞社', effects: { social: 10, health: 10, mood: 10 }, flag: 'FLAG_CLUB_STREET' },
          { label: '编程协会', effects: { study: 15, social: 5 }, flag: 'FLAG_CLUB_CODE' },
          { label: '都不加，专心学习', effects: { study: 20, social: -10 } }
        ]
      },
      { id: 'E1_MATH',
        variants: [
          { req: { attrsBelow: { study: 60 } },
            text: '高数期中，你考了58分，差一点及格。看着卷子，你决定：',
            choices: [
              { label: '找学霸请教', effects: { study: 10, social: 5 }, npc: { li: 5 } },
              { label: '自己死磕', effects: { study: 5, health: -5, mood: -5 } },
              { label: '摆烂', effects: { mood: 10, study: -10 } }
            ]
          },
          { req: {}, text: '高数期中，你稳稳过了及格线。李知远瞥了一眼你的卷子，难得地点了点头。', choices: [] }
        ]
      },
      { id: 'E1_DOUBLE11', text: '双十一到了，购物车里堆满了想要的东西。凌晨的尾款人，是你吗？',
        choices: [
          { label: '跟着买', effects: { money: -500, mood: 10 } },
          { label: '只买必需品', effects: { money: -100, mood: 5 } },
          { label: '倒卖赚差价', effects: { money: 300, social: 5, study: -5 } }
        ]
      }
    ],

    2: [
      { id: 'E2_LOVE',
        variants: [
          { req: { gender: 'female' },
            text: '新学期，校园里流传着几个名字：街舞社那位笑容很燃的陈嘉树，小组作业里一边打游戏一边稳过答辩的周子航，还有图书馆老位置上安安静静的李知远。心动无关性别与取向——你想去认识谁？',
            choices: [
              { label: '去街舞社看排练', goto: 'E2_LOVE_SU' },
              { label: '参加跨专业小组作业', goto: 'E2_LOVE_GU' },
              { label: '照常去图书馆自习', goto: 'E2_LOVE_LIN' }
            ]
          },
          { req: {},
            text: '新学期，校园里流传着几个名字：街舞社那位笑容很燃的苏晴，工科楼小组作业里靠谱到发光的顾言，还有图书馆老位置上安安静静的林晚。心动无关性别与取向——你想去认识谁？',
            choices: [
              { label: '去街舞社看排练', goto: 'E2_LOVE_SU' },
              { label: '参加跨专业小组作业', goto: 'E2_LOVE_GU' },
              { label: '照常去图书馆自习', goto: 'E2_LOVE_LIN' }
            ]
          }
        ]
      },
      { id: 'E2_PARTTIME', text: '校园墙上贴满了兼职广告：发传单、家教、餐厅帮工……你的钱包有点瘦。',
        choices: [
          { label: '发传单', effects: { money: 800, health: -10, study: -5 } },
          { label: '不去，学业要紧', effects: { study: 5 } },
          { label: '找家教', requires: { attrs: { study: 60 } },
            effects: { money: 1500, study: 5, social: 5 } }
        ]
      },
      { id: 'E2_CONFLICT',
        variants: [
          { req: { flags: ['FLAG_GRUDGE'] },
            text: '积攒了整个学期的怨气，在这一晚爆发了。室友又一次半夜开黑外放，你猛地坐了起来。',
            choices: [
              { label: '摊牌，把话说明白', effects: { social: 5, mood: 10 }, flag: 'FLAG_DORM_BOND' },
              { label: '申请搬宿舍', effects: { social: -15, mood: 5 } },
              { label: '各退一步，道歉言和', effects: { mood: 5 }, npc: { li: 5, chen: 5, zhou: 5 } }
            ]
          },
          { req: {},
            text: '凌晨两点，室友A戴着耳机打游戏，笑声却穿透了床帘。你被吵醒了。',
            choices: [
              { label: '直接吵架', effects: { social: -10, mood: -10 } },
              { label: '委婉提醒', effects: { social: 5, mood: 5 },
                npc: { chen: 5, li: 5, zhou: 5 },
                resultText: '对方不好意思地关了麦。全宿舍的空气都清新了。' },
              { label: '戴耳塞忍了', effects: { mood: -5, health: -5 }, flag: 'FLAG_GRUDGE' },
              { label: '找辅导员', effects: { social: -5 }, npc: { li: -5 } },
              { label: '干脆开个宿舍夜谈', hidden: true, requires: { any: [ { flags: ['FLAG_DORM_BOND'] }, { npc: { chen: 40 } } ] },
                effects: { mood: 10, health: 5 }, npc: { li: 10, chen: 10, zhou: 10 }, flag: 'FLAG_FOUR_FRIENDS',
                resultText: '那晚你们聊到凌晨四点。从那以后，你们不再只是室友——是【四人帮】。' }
            ]
          }
        ]
      },
      { id: 'E2_TRANSFER', text: '教务处贴出转专业通知。你盯着那行字，心里翻起了浪。',
        choices: [
          { label: '申请转专业', requires: { attrs: { study: 75 } },
            effects: { study: -20, mood: 15 } },
          { label: '忍着继续学', effects: { mood: -10 } },
          { label: '辅修第二专业', requires: { attrs: { money: 1000 } },
            effects: { study: 10, health: -10, money: -1000 } }
        ]
      }
    ],

    3: [
      { id: 'E3_CET', text: '四六级报名表发下来了。教室里响起此起彼伏的叹气声。',
        choices: [
          { label: '认真备考', outcomes: [
              { chance: 0.7, effects: { study: 15 }, resultText: '成绩下来，高分通过。听力里的每个单词都认识你。' },
              { effects: { study: 10 }, resultText: '压线通过，有惊无险。' }
            ], effects: { study: 10 } },
          { label: '裸考', outcomes: [
              { chance: 0.4, effects: { study: 5, mood: 10 }, resultText: '居然过了！玄学护体。' },
              { effects: { study: -5, mood: -10 }, resultText: '差3分。下次一定。' }
            ] },
          { label: '不考了', resultText: '你把报名表折成纸飞机，放飞了。' }
        ]
      },
      { id: 'E3_LOVEDATE',
        variants: [
          { req: { attrs: { love: 20 } },
            text: 'TA发来消息："周末有空吗？想出去走走。"',
            choices: [
              { label: '去游乐园', requires: { attrs: { money: 300 } },
                effects: { money: -300, love: 20, mood: 15, loveNpc: 15 } },
              { label: '图书馆学习', effects: { love: 10, study: 10, loveNpc: 10 } },
              { label: '放鸽子', effects: { love: -20, mood: -10, loveNpc: -15 } }
            ]
          },
          { req: {}, text: '这个学期，感情线一片平静。你把精力都放在了别处。', choices: [] }
        ]
      },
      { id: 'E3_STARTUP', text: '创业学长赵启明找到你："校园外卖这盘子，缺个靠谱的合伙人。入伙吗？"',
        choices: [
          { label: '加入', requires: { attrs: { money: 1000 } },
            outcomes: [
              { chance: 0.5, effects: { money: 1500, social: 10, study: -10 }, resultText: '外卖生意火爆，你分到了第一桶金！' },
              { effects: { money: -500, mood: -10 }, flag: 'FLAG_DEBT', resultText: '订单惨淡，亏了。你背上了债。' }
            ],
            effects: { money: -1000, study: -10, social: 10 } },
          { label: '拒绝', effects: { study: 5 }, npc: { zhao: -5 } },
          { label: '只投钱不参与', requires: { attrs: { money: 500 } },
            outcomes: [
              { chance: 0.5, effects: { money: 800 }, resultText: '躺赚。赵启明够意思。' },
              { effects: { mood: -10, flag: 'FLAG_DEBT' }, resultText: '血本无归。你的钱打了水漂。' }
            ],
            effects: { money: -500 } },
          { label: '拉陈嘉树合伙', requires: { npc: { chen: 50 } },
            outcomes: [
              { chance: 0.7, effects: { money: 1200, social: 10 }, flag: 'FLAG_CAMPUS_LEGEND', resultText: '你和陈嘉树把生意做成了校园传说！' },
              { effects: { mood: -10, flag: 'FLAG_DEBT' }, resultText: '创业失败，但好兄弟不怪你。' }
            ],
            effects: { money: -500 }, npc: { chen: 10 } },
          { label: '听王教授劝退', requires: { npc: { wang: 50 } },
            effects: { study: 10 }, resultText: '"年轻人，先把本事练扎实。"你听了劝，避开了一个大坑。' }
        ]
      },
      { id: 'E3_SPORTS',
        variants: [
          { req: { attrs: { health: 60 } },
            text: '体测日。你轻松跑完一千米，站在终点线甚至还有余力拍照。', effects: { mood: 5 }, choices: [] },
          { req: {},
            text: '体测日。跑到八百米时你的眼前开始发黑，是同学把你架过了终点线。',
            effects: { health: -10, mood: -10 }, choices: [] }
        ]
      }
    ],

    4: [
      { id: 'E4_MAJOR', text: '专业分流通知下达。同一个专业，从此走向不同的方向。',
        choices: [
          { label: '选热门方向', effects: { study: 10 } },
          { label: '选自己感兴趣的方向', effects: { mood: 10, study: 5 } },
          { label: '随大流', resultText: '大家去哪你去哪，倒也省心。' }
        ]
      },
      { id: 'E4_LOVECRISIS',
        variants: [
          { req: { attrs: { love: 40 } },
            text: '一场没有硝烟的战争在你们之间爆发了。冷战第三天。',
            choices: [
              { label: '主动道歉', effects: { love: 10, mood: -5, loveNpc: 10 } },
              { label: '继续冷战', effects: { love: -15, mood: -10, loveNpc: -10 } },
              { label: '分手', effects: { mood: -20, social: 5 }, flag: 'FLAG_SINGLE', closeDating: true,
                resultText: '恋爱值归零。你恢复了单身，把更多时间还给了自己。' }
            ]
          },
          { req: {}, text: '这个学期，感情线一片平静。你把精力都放在了别处。', choices: [] }
        ]
      },
      { id: 'E4_LAB', text: '王教授在课后叫住你："我实验室还缺人手，你有兴趣吗？"',
        choices: [
          { label: '加入实验室', effects: { study: 15, health: -10 }, npc: { wang: 20, gu: 10 } },
          { label: '婉拒', effects: { mood: 5 } }
        ]
      }
    ],

    5: [
      { id: 'E5_FUTURE', text: '大三了。保研、考研、就业、考公、创业……每条路都有人在走。你在笔记本上写下：我的未来。',
        choices: [
          { label: '全力考研', requires: { attrs: { study: 70 } },
            effects: { study: 20, health: -10, mood: -10 }, flag: 'FLAG_PATH_GRADUATE' },
          { label: '直通就业', requires: { attrs: { social: 50 } },
            effects: { social: 10 }, flag: 'FLAG_PATH_JOB' },
          { label: '备考公务员', requires: { attrs: { study: 60 } },
            effects: { study: 10, mood: -5 }, flag: 'FLAG_PATH_CIVIL' },
          { label: '先躺平再说', effects: { mood: 10 }, flag: 'FLAG_PATH_LIE',
            resultText: '你瘫在床上刷了三天手机。快乐是真的，焦虑也是真的。' },
          { label: '听TA的建议', requires: { dating: true },
            effects: { mood: 10, love: 10, loveNpc: 5 } },
          { label: '跟着赵启明创业', requires: { startup: 20 },
            outcomes: [
              { chance: 0.5, effects: { money: 2000, social: 10 }, resultText: '项目起来了！你的名字开始在小圈子里流传。' },
              { effects: { money: -1000, mood: -15 }, flag: 'FLAG_DEBT', resultText: '又黄了。创业路上尸横遍野。' }
            ],
            effects: { social: 5, study: -10 } },
          { label: '做自媒体', hidden: true, requires: { attrs: { social: 70 } },
            effects: { social: 10, mood: 5 }, flag: 'FLAG_SELF_MEDIA',
            resultText: '你开了账号，镜头前磕磕绊绊，但第一条视频小火了一把。' }
        ]
      },
      { id: 'E5_JOBFAIR',
        variants: [
          { req: { flags: ['FLAG_PATH_JOB'] },
            text: '秋招开始了。招聘会上人山人海，你攥着一沓简历，深吸一口气。',
            choices: [
              { label: '投大厂', requires: { attrs: { study: 80 } },
                outcomes: [
                  { chance: 0.7, effects: { money: 2000, social: 10, mood: 15 }, resultText: '大厂offer到手！你在朋友圈只发了两个字：上岸。' },
                  { effects: { mood: -10, study: 5 }, resultText: '三面被刷。但面试官记住了你。' }
                ] },
              { label: '投中小企业', outcomes: [
                  { chance: 0.6, effects: { money: 1000, mood: 10 }, resultText: '拿到两个offer，虽然不是大厂，但平台不错。' },
                  { effects: { mood: -5 }, resultText: '还在等回复。你决定继续海投。' }
                ] },
              { label: '回家乡发展', effects: { mood: 10, money: -200 }, resultText: '家乡的企业向你伸出了橄榄枝。离妈妈近一点，也挺好。' }
            ]
          },
          { req: {}, text: '别人在秋招里奔波，你按自己的节奏，走着自己的路。', choices: [] }
        ]
      },
      { id: 'E5_MEETPARENTS',
        variants: [
          { req: { attrs: { love: 60 } },
            text: '"我妈想见见你。"TA说这话时，耳朵有点红。',
            choices: [
              { label: '去', requires: { attrs: { money: 500 } },
                effects: { love: 20, money: -500, mood: 10, loveNpc: 15 } },
              { label: '再等等', effects: { love: -10, loveNpc: -5 },
                resultText: 'TA有点失落，但还是说了句"好，听你的"。' }
            ]
          },
          { req: {}, text: '感情稳定而安静，像一杯温水。', choices: [] }
        ]
      }
    ],

    6: [
      { id: 'E6_THESIS', text: '毕业论文开题。选题表上密密麻麻，你的光标在空白文档上闪烁。',
        choices: [
          { label: '认真准备开题', effects: { study: 15 } },
          { label: '糊弄过去', effects: { study: -10, mood: 5 },
            resultText: '开题报告被打回三次。王教授的沉默比批评更可怕。' }
        ]
      },
      { id: 'E6_INTERN', text: '实习季。你收到了三种邀请：大城市的、家门口的，和被窝的。',
        choices: [
          { label: '去大城市实习', requires: { attrs: { money: 2000 } },
            effects: { money: -2000, study: 10, social: 10 } },
          { label: '本地实习', effects: { money: 500, study: 5 } },
          { label: '不实习', effects: { mood: 10 } }
        ]
      },
      { id: 'E6_TRIP', text: '毕业旅行的群里炸开了锅。有人晒机票，有人发攻略，@了你三遍。',
        choices: [
          { label: '去！', requires: { attrs: { money: 1500 } },
            effects: { money: -1500, mood: 30, social: 20 }, flag: 'FLAG_GRAD_TRIP' },
          { label: '算了，穷', effects: { mood: -5 } }
        ]
      }
    ],

    7: [
      { id: 'E7_DEFENSE',
        variants: [
          { req: { attrs: { study: 85 } },
            text: '答辩现场，评委频频点头。你的论文被评为优秀，王教授难得多说了几句夸奖。',
            effects: { mood: 15 }, npc: { wang: 10 }, choices: [] },
          { req: { attrs: { study: 70 } },
            text: '答辩顺利通过。走出教室时，你的脚步都是轻的。', effects: { mood: 10 }, choices: [] },
          { req: { attrs: { study: 55 } },
            text: '"框架可以，细节重写。"答辩委员会给了你修改意见。过，但不多。',
            effects: { mood: -5 }, choices: [] },
          { req: {},
            text: '答辩危机。评委的眉头拧成了结："这部分数据，你自己能解释吗？"你卡壳了。',
            choices: [
              { label: '求助王教授', requires: { npc: { wang: 60 } },
                effects: { study: 10, mood: 5 }, resultText: '王教授替你争取到了二次答辩的机会。这一次，你赢了。' },
              { label: '求助李知远', requires: { npc: { li: 50 } },
                effects: { study: 10 }, resultText: '李知远熬了一晚陪你改PPT："就这一次，别再卷不动了还硬卷。"' },
              { label: '求助顾言', requires: { npc: { gu: 50 } },
                effects: { study: 10 }, resultText: '顾言用一晚上把你的数据模型理顺了："下次早点说。"' },
              { label: '熬夜自救', effects: { health: -15, study: 10 },
                outcomes: [
                  { chance: 0.5, effects: { mood: 10 }, resultText: '压着deadline交上了修改稿。过了！' },
                  { effects: { mood: -15 }, resultText: '还是没过。延毕的阴影笼罩下来。' }
                ] },
              { label: '摆烂', effects: { mood: 5 },
                resultText: '你放弃了挣扎。延毕，大概率了。' }
            ]
          }
        ]
      }
    ],

    8: [
      { id: 'E8_GRADPHOTO', text: '穿上学士服的那一刻，你想起四年前的自己——那个拖着行李箱、站在校门口的少年。拨穗、合影、抛帽子。系统正在回顾你这四年的关键抉择……', choices: [] }
    ]
  },

  // 支线相遇事件：由 E2_LOVE 枢纽的 goto 选项进入，不在学期自动队列中
  // （恋爱场景的 NPC 随视角互换：女生视角 = 李知远/陈嘉树/周子航）
  side: [
    { id: 'E2_LOVE_SU',
      variants: [
        { req: { gender: 'female' },
          text: '街舞社排练结束，陈嘉树把水递给你，笑得一脸灿烂："新来的？帮个忙搬下音箱，管饭！"',
          choices: [
            { label: '一起搬并留下排练', effects: { health: 5, social: 10, love: 10 }, npc: { chen: 15 }, setDating: 'chen' },
            { label: '帮忙但婉拒加入', effects: { social: 5 }, npc: { chen: 10 }, flag: 'FLAG_BOUNDARY', setDating: 'chen' },
            { label: '找借口离开', npc: { chen: -5 }, closeDating: true }
          ]
        },
        { req: {},
          text: '街舞社排练结束，苏晴把水递给你："新来的？帮个忙搬下音箱。"',
          choices: [
            { label: '一起搬并留下排练', effects: { health: 5, social: 10, love: 10 }, npc: { su: 15 }, setDating: 'su' },
            { label: '帮忙但婉拒加入', effects: { social: 5 }, npc: { su: 10 }, flag: 'FLAG_BOUNDARY', setDating: 'su' },
            { label: '找借口离开', npc: { su: -5 }, closeDating: true }
          ]
        }
      ]
    },
    { id: 'E2_LOVE_GU',
      variants: [
        { req: { gender: 'female' },
          text: '小组作业分组，周子航转着笔打量你："组队吗？你写文献综述，我负责汇报演讲——顺便请全组喝奶茶。"',
          choices: [
            { label: '答应组队并按时交付', effects: { study: 10, love: 10 }, npc: { zhou: 10 }, setDating: 'zhou' },
            { label: '讨价还价：奶茶加双份', effects: { study: 5, social: 5 }, npc: { zhou: 15 }, setDating: 'zhou' },
            { label: '婉拒，自己单干', effects: { study: -5 }, npc: { zhou: -10 }, closeDating: true }
          ]
        },
        { req: {},
          text: '小组作业分组，顾言看了你一眼："你写文献综述，我建模，可以吗？"',
          choices: [
            { label: '主动承担并按时交付', effects: { study: 10, love: 10 }, npc: { gu: 10 }, setDating: 'gu' },
            { label: '提出重新分工', effects: { study: 5, social: 5 }, npc: { gu: 15 }, setDating: 'gu' },
            { label: '划水', effects: { study: -5 }, npc: { gu: -10 }, closeDating: true }
          ]
        }
      ]
    },
    { id: 'E2_LOVE_LIN',
      variants: [
        { req: { gender: 'female' },
          text: '图书馆里，你常坐的位置对面，李知远合上书——他发现你们看的是同一本《百年孤独》。',
          choices: [
            { label: '主动借笔搭话', effects: { social: 5, love: 10 }, npc: { li: 10 }, setDating: 'li' },
            { label: '留纸条"第137页很妙"', requires: { attrs: { mood: 50 } },
              effects: { love: 15 }, npc: { li: 15 }, flag: 'FLAG_TEXT_FRIEND', setDating: 'li' },
            { label: '不打扰，继续看书', effects: { mood: 5, study: 5 }, npc: { li: 5 }, setDating: 'li' }
          ]
        },
        { req: {},
          text: '图书馆里，你常坐的位置对面，林晚合上书——她发现你们看的是同一本《百年孤独》。',
          choices: [
            { label: '主动借笔搭话', effects: { social: 5, love: 10 }, npc: { lin: 10 }, setDating: 'lin' },
            { label: '留纸条"第137页很妙"', requires: { attrs: { mood: 50 } },
              effects: { love: 15 }, npc: { lin: 15 }, flag: 'FLAG_TEXT_FRIEND', setDating: 'lin' },
            { label: '不打扰，继续看书', effects: { mood: 5, study: 5 }, npc: { lin: 5 }, setDating: 'lin' }
          ]
        }
      ]
    }
  ]
};

// ============ 寒暑假事件（学期结算后、下一学期前自动触发） ============
// winter / summer 为事件池：按该假期是"第几个寒假/暑假"在池内轮换，避免每次过年都是同一桌亲戚

const VACATIONS = {
  winter: [
    { id: 'VAC_WINTER',
      text: '寒假到了。大年三十，亲戚们围坐一桌，目光齐刷刷转向你："大学怎么样啊？谈对象没？"',
      choices: [
        { label: '吹嘘一番', effects: { mood: 5 },
          resultText: '你把小挫折说成了传奇。爽是一时的，年后还得圆回来。' },
        { label: '实话实说', effects: { mood: -5, money: 500 },
          resultText: '你的坦诚让舅舅多塞了个红包："实在孩子，拿去买好吃的。"' },
        { label: '转移话题', effects: { social: 5, mood: 5 } }
      ]
    },
    { id: 'VAC_WINTER_CAMPUS',
      text: '这个寒假你选择留校。校园安静得能听见雪落的声音，食堂只剩一个窗口开着。',
      choices: [
        { label: '泡图书馆预习下学期', effects: { study: 10, mood: -5 } },
        { label: '接一份寒假勤工俭学', effects: { money: 800, health: -5 } },
        { label: '约同样留校的同学跨年', effects: { social: 10, mood: 10 } }
      ]
    },
    { id: 'VAC_WINTER_TRIP',
      text: '高中老友一通电话打过来："出来玩几天？"你翻出压箱底的背包，来了一场说走就走的短途旅行。',
      choices: [
        { label: '和老友去邻市看雪', effects: { money: -400, mood: 15, social: 10 } },
        { label: '在家陪爸妈置办年货', effects: { mood: 10, health: 5 } },
        { label: '哪儿也不去，补觉十天', effects: { health: 10, mood: 5, study: -5 } }
      ]
    },
    { id: 'VAC_WINTER_REUNION',
      text: '高中同学会如约而至。有人保研，有人创业，有人晒出了婚戒。老班长举着杯走过来："你呢？最近怎么样？"',
      choices: [
        { label: '大方聊聊近况', effects: { social: 10, mood: 5 } },
        { label: '低调喝酒，听大家说', effects: { mood: 5 } },
        { label: '提前溜走，只约高中同桌', effects: { mood: 10, social: 5 } }
      ]
    }
  ],
  summer: [
    { id: 'VAC_SUMMER',
      text: '暑假来了。这个近两个月的空白，你想怎么填？',
      choices: [
        { label: '去山区支教', effects: { social: 15, mood: 15, money: -500 } },
        { label: '找份实习', effects: { study: 10, money: 1000, social: 5 } },
        { label: '宅家躺平', effects: { mood: 20, health: -10, study: -10 } }
      ]
    },
    { id: 'VAC_SUMMER_DRIVE',
      text: '暑假过半，你决定给平淡的日子加点火花。',
      choices: [
        { label: '报驾校，冲刺科目二', effects: { money: -800, health: 5, mood: 10 } },
        { label: '跟老师做暑期项目', requires: { npc: { wang: 30 } },
          effects: { study: 15, social: 5 }, npc: { wang: 10 },
          resultText: '王教授把你的名字写进了项目组名单。' },
        { label: '摆摊卖冰粉练胆子', effects: { money: 600, social: 10, study: -5 } }
      ]
    }
  ]
};

// ============ 随机事件池（行动阶段开始有概率触发，需玩家选择） ============

const RANDOM_EVENTS = [
  { id: 'R_WALLET', name: '捡到钱包',
    text: '在食堂门口，你捡到一个鼓鼓的钱包。里面有现金和一张学生卡。',
    choices: [
      { label: '交给失物招领处', effects: { mood: 10, social: 5 } },
      { label: '昧下来', effects: { money: 500, mood: -10 } }
    ]
  },
  { id: 'R_BUG', name: '食堂虫子',
    text: '食堂的番茄炒蛋里，你扒拉出一条蛋白质含量超标的加餐。',
    choices: [
      { label: '拍照投诉', effects: { social: 5, mood: 5 } },
      { label: '忍了，挑出去接着吃', effects: { mood: -5 } }
    ]
  },
  { id: 'R_CONFESSION', name: '被表白',
    text: '一个你只说过三句话的同学，在宿舍楼下拦住了你："我喜欢你很久了。"',
    choices: [
      { label: '接受', effects: { love: 30, mood: 10 } },
      { label: '婉拒', effects: { mood: 5 } }
    ]
  },
  { id: 'R_BLACKOUT', name: '宿舍停电',
    text: '整栋楼突然停电。黑暗里，此起彼伏的欢呼声响了起来。',
    choices: [
      { label: '摸黑夜聊', effects: { social: 10, mood: 5 } },
      { label: '早睡', effects: { health: 5 } }
    ]
  },
  { id: 'R_ROLLCALL', name: '老师点名',
    text: '早八的课，你睡过了头。手机里室友发来消息：老师在点名！',
    choices: [
      { label: '狂奔赶到教室', effects: { study: 5, health: -5 } },
      { label: '让室友代答到', effects: { study: -5, mood: -5 } }
    ]
  },
  { id: 'R_MINORDIGREE', name: '双学位宣讲',
    text: '双学位宣讲会的海报贴满了公告栏。"多一个学位，多一条路。"',
    choices: [
      { label: '报名', effects: { study: 10, health: -10 } },
      { label: '听听就走', effects: { study: 2 } }
    ]
  },
  { id: 'R_LOAN', name: '校园贷广告',
    text: '教学楼厕所门上，贴着一张"低息贷款，当日到账"的小广告。',
    choices: [
      { label: '拍照举报', effects: { social: 5, mood: 5 } },
      { label: '扫码借款', effects: { money: 3000, mood: 5 }, flag: 'FLAG_DEBT',
        resultText: '钱到账了。但你隐约觉得，有什么东西在后面追着你。' }
    ]
  },
  { id: 'R_MARATHON', name: '校园马拉松',
    text: '校园马拉松开跑了。操场边挤满了加油的人群。',
    choices: [
      { label: '报名参加', effects: { health: 15, mood: 10 } },
      { label: '围观加油', effects: { mood: 5 } }
    ]
  }
];

// ============ 突发事件池（30% 概率自动触发，立即结算） ============

const SUDDEN_EVENTS = [
  { id: 'S_SICK', name: '生病',
    text: '一场重感冒突然袭来。你在校医院排了两个小时队，拿了三盒药，交了一笔并不便宜的费用。',
    effects: { health: -15, money: -300 } },
  { id: 'S_HOME_MONEY', name: '家里给钱',
    text: '妈妈打来电话："天冷了，卡里给你打了点钱，别在吃上省。"',
    effects: { money: 1000 }, npc: { mom: 5 } },
  { id: 'S_TREAT', name: '室友请客',
    text: '室友拿到奖学金，豪气地宣布："今晚全宿舍火锅，我请！"',
    effects: { mood: 10, social: 5 } },
  { id: 'S_FAIL_WARN', name: '挂科预警',
    text: '教务系统弹出一条红色通知：你有一门课程的期末成绩存在不及格风险。',
    effects: { study: -10 } }
];

// ============ 结局判定（按顺序从上到下，第一个满足条件的结局生效） ============
// cond 字段：attrs(>=) / attrsBelow(<) / npc(>=) / npcAny(其一满足) / flags / dating / startup(>=) / any(或)
// 无 cond 字段 = 兜底结局

const ENDINGS = [
  { id: 'END_LEGEND', name: '校园传说',
    cond: { startup: 50, npcAny: { chen: 60, zhao: 60 } },
    text: '你的创业故事被写进了校园论坛的年度热帖。学弟学妹们说："当年有个学长，在食堂门口起家。"你没成为打工人——你成了传说。' },

  { id: 'END_DEBT', name: '负债累累',
    cond: { attrsBelow: { money: 0 } },
    text: '毕业证到手那天，你还背着还不完的债。你买了张硬座车票，去了一座陌生的城市。白天上班，晚上跑单。你在记账本的扉页写下一行字：欠的，都会还上。' },

  { id: 'END_FOREVER', name: '延毕五年',
    cond: { attrsBelow: { study: 30, health: 30 } },
    text: '你成了这所学校的"永久居民"。宿舍楼管阿姨都认识你了。第五年，你终于想通了：人生不是只有一条赛道。你收拾行李，走向了校门外更大的世界。' },

  { id: 'END_SLOW_BURN', name: '细水长流',
    cond: { npc: { lin: 65 }, attrs: { love: 80, study: 60 } },
    condFemale: { npc: { li: 65 }, attrs: { love: 80, study: 60 } },
    text: '毕业典礼后，你和林晚在图书馆门口的老树下拍了张合照。没有轰轰烈烈，只有一起走过的四季。你们约定：下一座城市，还是两个人。',
    textFemale: '毕业典礼后，你和李知远在图书馆门口的老树下拍了张合照。他难得笑了："没有轰轰烈烈，只有一起走过的四季。下一座城市，还是两个人。"' },

  { id: 'END_YOUTH', name: '热烈青春',
    cond: { npc: { su: 65 }, attrs: { health: 70 }, flags: ['FLAG_GRAD_TRIP'] },
    condFemale: { npc: { chen: 65 }, attrs: { health: 70 }, flags: ['FLAG_GRAD_TRIP'] },
    text: '毕业旅行的最后一晚，苏晴拉着你在海边跳舞。音乐、浪声、笑声。她说："以后每年都要这么疯一次。"你们击掌为誓。青春没有散场，只是换了个片场。',
    textFemale: '毕业旅行的最后一晚，陈嘉树拉着你在海边跳舞。音乐、浪声、笑声。他喊得比浪还大声："以后每年都要这么疯一次！"你们击掌为誓。青春没有散场，只是换了个片场。' },

  { id: 'END_DOUBLE_STAR', name: '双星学术',
    cond: { npc: { gu: 40, wang: 45 }, attrs: { study: 85 } },
    text: '你和顾言的联合论文登了核心期刊。王教授在组会上笑着说："我这辈子带过最省心的 pair。"两份直博offer，两座城市，一段并肩的旅程刚刚开始。' },

  { id: 'END_ROOMMATES', name: '中国好室友',
    cond: { npc: { li: 60, chen: 60, zhou: 60 }, flags: ['FLAG_FOUR_FRIENDS'] },
    condFemale: { npc: { lin: 60, su: 60, gu: 60 }, flags: ['FLAG_FOUR_FRIENDS'] },
    text: '散伙饭上，你们四个喝到凌晨。毕业照里，你们把学士帽抛得最高。合租的合同已经签好了——谁说毕业就是散场？你们只是换个地方继续开黑。' },

  { id: 'END_PHD', name: '直博之路',
    cond: { npc: { wang: 60 }, attrs: { study: 90 } },
    text: '王教授亲自把直博材料递到你手上："我这扇门，一直为你开着。"实验室的灯，将为你亮到很晚。板凳甘坐十年冷，未来可期。' },

  { id: 'END_WINNER', name: '人生赢家',
    cond: { attrs: { study: 85, social: 70, love: 60, money: 5000 } },
    text: '保研通知书和offer同时躺在邮箱里。TA在楼下等你，说要庆祝。你站在阳台上，看着操场上跑步的人。四年前，你也是其中一个。你给妈妈打了个电话："妈，我做到了。"电话那头沉默了三秒，然后传来哽咽声。' },

  { id: 'END_LOVEFOOL', name: '恋爱脑',
    cond: { attrs: { love: 80 }, attrsBelow: { study: 50 } },
    text: '你选择了为爱走天涯。学业一塌糊涂，但你们的手一直没松开。有人说你不理智，你笑笑：青春嘛，总要为一个人疯一次。' },

  { id: 'END_LONE_GENIUS', name: '孤独学霸',
    cond: { attrs: { study: 85 }, attrsBelow: { social: 30 } },
    text: '优秀毕业生名单上，你的名字排在第一个。可毕业照里，你站在队伍最边上。学术的路很长，而这一次，你决定学着对身边的人，也开一开门。' },

  { id: 'END_SLACKER', name: '摆烂之王',
    cond: { attrsBelow: { study: 40, health: 40 } },
    text: '延毕了，但心态超好。你在朋友圈发了张食堂的照片："多吃一顿是一顿。"四年摆烂，竟也摆出了一套人生哲学。你决定再去食堂吃一顿。' },

  { id: 'END_ACADEMIC', name: '学术大佬',
    cond: { attrs: { study: 90 } },
    text: '你选择了直博，每天在实验室里与数据为伴。凌晨两点的实验楼，总有你的一盏灯。未来可期。' },

  { id: 'END_SOCIAL_STAR', name: '社交达人',
    cond: { attrs: { social: 85 } },
    text: '毕业典礼上，一半的人你都叫得出名字。通讯录里躺着几百个好友，从学生会主席到食堂阿姨。有人问你的秘诀，你说："把每个人都当人，而不是人脉。"' },

  { id: 'END_HEIR', name: '继承家业',
    cond: { attrs: { money: 10000 } },
    text: '毕业那天，你发现账户里的数字已经足够在家乡开一家小店。你辞掉了大厂offer，回了老家。爸妈嘴上说着"可惜"，眼里却全是笑。' },

  { id: 'END_INFLUENCER', name: '网红之路',
    cond: { attrs: { social: 70 }, flags: ['FLAG_SELF_MEDIA'] },
    text: '毕业时，你的账号粉丝破了百万。你把毕业典礼做成了最后一期校园vlog。评论区刷满了"学长再见"。镜头一转——下一站，更大的世界。' },

  { id: 'END_ORDINARY', name: '平凡之路',
    text: '你没有成为传奇，也没有坠入深渊。你找了一份普通的工作，租了一间小房子。周末和朋友吃火锅，偶尔想起大学的某个下午。那年阳光很好，你觉得自己能改变世界。现在你知道了——能好好生活，就已经很了不起。' }
];
