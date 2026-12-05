// 《大学人生模拟器》数据层：NPC / 行动 / 剧情事件 / 寒暑假 / 随机事件 / 结局
// 依据《大学人生模拟器》完整剧本 v1.0 录入
// 选项字段：label（文案）、effects（属性增减）、npc（好感增减）、flag（获得标记，字符串或数组）、
//          tag（记录到 gameState.tag，如出身/专业/恋爱对象）、outcomes（概率结果组）、
//          requires（条件，全部满足才可选）、hidden（隐藏选项：不满足条件时直接不显示）、
//          goto（选项后跳转到的支线事件 ID，插入剧情队列头部）、setGender（序章设定视角性别）、
//          setGoal（大三目标重审：更改开局目标）、traits（性格特质加减分，毕业人格画像用）
// 条件格式：{ attrs:{study:60}, attrsBelow:{money:0}, npc:{chen:40}, npcAny:{chen:60,zhao:60},
//            flags:['FLAG_X'], dating:true, startup:50, gender:'female', goalNot:'academic',
//            any:[条件,条件] }
// 事件可用 variants（变体）：按 req 从上到下匹配第一个满足的事件变体，均不满足时用默认 text/choices
// 结局可用 condFemale / textFemale：女生视角下优先使用（室友与恋爱线阵容互换）

// ============ 开局目标（开局弹窗三选一，毕业时检验） ============

const GOALS = {
  academic: { id: 'academic', label: '成为学术大佬', hint: '学业 ≥ 90', cond: { attrs: { study: 90 } } },
  social:   { id: 'social',   label: '成为社交达人', hint: '社交 ≥ 85', cond: { attrs: { social: 85 } } },
  money:    { id: 'money',    label: '成为搞钱赢家', hint: '金钱 ≥ 10000', cond: { attrs: { money: 10000 } } }
};

// ============ 毕业人格画像（16 组合：标签 + 大学四年人格总结） ============
// 键为四对维度的主导特质 key 按顺序以 '-' 连接（外向/内向-理想/现实-理智/情感-规划/随性）

const PROFILE_LABELS = {
  'neiXiang-xianShi-liZhi-guiHua': '冷酷无情的卷王',
  'neiXiang-xianShi-qingGan-guiHua': '宿舍隐形守护神',
  'neiXiang-liXiang-qingGan-guiHua': '图书馆神秘先知',
  'neiXiang-liXiang-liZhi-guiHua': '孤独的规划者',
  'neiXiang-xianShi-liZhi-suiXing': '沉默的修理大师',
  'neiXiang-xianShi-qingGan-suiXing': '藏起来的艺术家',
  'neiXiang-liXiang-qingGan-suiXing': '深夜emo哲学家',
  'neiXiang-liXiang-liZhi-suiXing': '人形百科全书',
  'waiXiang-xianShi-liZhi-suiXing': '行动派闪电侠',
  'waiXiang-xianShi-qingGan-suiXing': '行走的气氛组',
  'waiXiang-liXiang-qingGan-suiXing': '校园社交悍匪',
  'waiXiang-liXiang-liZhi-suiXing': '抬杠界扛把子',
  'waiXiang-xianShi-liZhi-guiHua': '雷厉风行的卷王',
  'waiXiang-xianShi-qingGan-guiHua': '班级暖心总管',
  'waiXiang-liXiang-qingGan-guiHua': '人间小太阳',
  'waiXiang-liXiang-liZhi-guiHua': '天生指挥官'
};

const PROFILE_TEXTS = {
  'neiXiang-xianShi-liZhi-guiHua': '你是一台校规执行机。四年里你按时上课、按时交作业、按时睡觉，连逃课都逃得理直气壮——因为身体不舒服。室友靠你叫醒，班级群里你是最先交表的人。毕业后HR看到你的简历只会说两个字：靠谱。你的大学没有故事，但全是含金量。',
  'neiXiang-xianShi-qingGan-guiHua': '你是宿舍里的隐形守护神。谁生病你递热水，谁失恋你陪着熬夜，谁忘了带伞你永远有备用伞。可四年下来没人记得问过你累不累。下一次，试着把"我没事"换成"我需要"——关心别人之前，先关心一下自己。',
  'neiXiang-liXiang-qingGan-guiHua': '你是图书馆窗边的神秘先知。你总在别人纠结选A还是选B时，安静说一句"其实你早就想选C了"，然后被当成神棍，两天后被供为预言家。你的日记本写满了对世界的洞察，可惜四年只给三个人看过。继续写，世界迟早会读到。',
  'neiXiang-liXiang-liZhi-guiHua': '你是孤独的规划者。大一就写好了四年的路线图，甚至包括毕业第五年。别人刷短视频时你在啃文献，别人焦虑时你在执行Plan B。唯一的漏洞是：规划表里没有"朋友"这一栏。人生不是项目管理，偶尔也允许一点计划外的美好。',
  'neiXiang-xianShi-liZhi-suiXing': '你是宿舍的万事修理匠。风扇坏了找你，电脑蓝屏找你，行李箱轮子掉了也找你。你不爱说话，但每次出手都稳准狠。四年下来你的话不多，但每句都是"能修"。就业市场最喜欢你这种人——话少，活好，不闹。',
  'neiXiang-xianShi-qingGan-suiXing': '你是藏在人群里的美学观察家。你会在晚自习时偷偷画窗外的人，在食堂拍出ins风照片，把宿舍的绿萝养出了热带雨林的感觉。你不争不抢，但你的世界比谁都讲究。毕业不是结束，是把审美带到更远的地方去。',
  'neiXiang-liXiang-qingGan-suiXing': '你是理想主义的浪漫诗人，夜深人静时emo，清晨醒来释怀。你会为一句歌词失眠，为一个善意的瞬间原谅全世界。大学教会你最大的事：温柔不是软弱，是你对抗庸常的武器。别改，就带着这份天真出发。',
  'neiXiang-liXiang-liZhi-suiXing': '你是宿舍里的人形百科全书。你为"为什么食堂阿姨打菜手会抖"写过三千字分析，为教授课件里的一个笔误准备了整套参考文献。你的世界由好奇心驱动，知识密度冠绝全班。只提醒一句：想清楚就动手，答案在行动里，不在头脑实验里。',
  'waiXiang-xianShi-liZhi-suiXing': '你是校园里的行动派闪电侠。想到什么干什么的典型：报名三分钟，冲进操场五分钟，放弃的理由都懒得找——因为已经有下一个目标了。你这四年摔过跤、翻过车，但绝没有白活过。世界终究是属于敢先动手的人的。',
  'waiXiang-xianShi-qingGan-suiXing': '你是行走的氛围担当。你在哪里，笑声就在哪里。班级聚会因为你才有了存在意义，连食堂阿姨都会给你多打一勺。有人说你不够深沉，但你用快乐证明了：把日子过得热气腾腾，本身就是一种了不起的能力。',
  'waiXiang-liXiang-qingGan-suiXing': '你是校园社交悍匪。开学两周认识半个学院，社团群里有你八个马甲。你的通讯录比电话本厚，你的点子比作业多。唯一的课题是：热情撒得太广，深耕得太少。挑一两件真正热爱的事，把悍匪的火力集中起来——你会是可怕的。',
  'waiXiang-liXiang-liZhi-suiXing': '你是辩论队的常驻刺客，学生会里的魔鬼提问者。你享受抬杠吗？不，你享受的是真理被抬出来的过程。教授又爱又恨你，同学又怕又服你。但记住：赢了辩论输掉朋友不划算，偶尔让世界赢一下，也是一种智慧。',
  'waiXiang-xianShi-liZhi-guiHua': '你是天生的学生干部材料。作业催收、活动排班、聚餐AA，你管得明明白白。别人叫你"卷王"，你知道自己只是受不了混乱。四年下来你练出了最稀缺的能力：把事情做成。未来职场会为这份能力疯狂买单。',
  'waiXiang-xianShi-qingGan-guiHua': '你是班级的暖心总管。班级群里@所有人的一定是你，记着全班生日的一定是你。你把"大家好才是真的好"刻进了DNA。有时你委屈：付出这么多，怎么没人看见？其实都看见了——只是他们习惯了你的好。学着撒撒娇，让别人也照顾你一次。',
  'waiXiang-liXiang-qingGan-guiHua': '你是人群里天生的粘合剂和领队。小组作业你最会带节奏，室友吵架你是首席调解员，连老师都说"这事交给TA我放心"。你的天赋是看见每个人的闪光点并说出来。毕业后你会明白：能聚拢人心的人，走到哪里都不缺队友。',
  'waiXiang-liXiang-liZhi-guiHua': '你是宿舍楼里的天生指挥官。别人还在纠结要不要做，你的PPT已经排到第三版了。你的大学像一场精密的战役：每个学期都有KPI，每个社团都留下你的制度遗产。唯一要修炼的是耐心——世界比你慢，但值得你等。'
};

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

// ============ 基础行动（每学期 3 行动点；单次收益适中，属性成长需要长期规划） ============

const ACTIONS = [
  { id: 'study',  label: '学习', desc: '泡在图书馆刷一整天题，顺带去答疑', effects: { study: 7 }, npc: { wang: 1 } },
  { id: 'social', label: '社交', desc: '和室友约饭、组局开黑', effects: { social: 7, roommatesNpc: 3 } },
  { id: 'health', label: '锻炼', desc: '操场夜跑五公里', effects: { health: 7 } },
  { id: 'money',  label: '兼职', desc: '去奶茶店打一份时薪工', effects: { money: 500 } },
  { id: 'love',   label: '恋爱', desc: '和TA度过一个下午', effects: { love: 7, loveNpc: 6 },
    requires: { dating: true } },
  { id: 'mood',   label: '休息', desc: '躺在床上刷剧充电', effects: { mood: 7 } }
];

// ============ 序章（出身 → 专业） ============

const STORY_EVENTS = {

  prologue: [
    { id: 'PROLOGUE_GENDER',
      text: '在踏入校门之前，最后一个问题——这段故事，你想以谁的视角去经历？（恋爱对象的性别与取向，由你的选择与心境自由定义，剧情结构不受影响。）',
      choices: [
        { label: '男生视角', traits: { xianShi: 2 }, tag: '男生', setGender: 'male' },
        { label: '女生视角', traits: { liXiang: 2 }, tag: '女生', setGender: 'female' }
      ]
    },
    { id: 'PROLOGUE_ORIGIN',
      text: '九月，你拖着行李箱站在大学校门口。阳光正好，新生们来来往往。你叫{name}，18岁。在踏入校门之前，先告诉我——你来自哪里？',
      choices: [
        { label: '大城市', traits: { waiXiang: 2, xianShi: 2 }, tag: '大城市', effects: { money: 1000, social: 10 },
          npc: {}, resultText: '你见过世面，卡里的生活费也比别人厚实。' },
        { label: '小县城', traits: { xianShi: 2, guiHua: 2 }, tag: '小县城', effects: { mood: 10, study: 5 },
          resultText: '县城中学的题海战术，让你打下了扎实的基础。' },
        { label: '农村', traits: { xianShi: 2 }, tag: '农村', effects: { health: 10, money: -500 }, flag: 'FLAG_HARDWORK',
          resultText: '你扛过锄头也扛得起行李，获得【吃苦耐劳】。' }
      ]
    },
    { id: 'PROLOGUE_MAJOR',
      text: '录取通知书上印着你的专业。未来四年的故事，将从这里开始。',
      choices: [
        { label: '计算机', traits: { liZhi: 2 }, tag: '计算机' },
        { label: '汉语言文学', traits: { liXiang: 2 }, tag: '汉语言文学' },
        { label: '临床医学', traits: { xianShi: 2, guiHua: 2 }, tag: '临床医学' },
        { label: '工商管理', traits: { waiXiang: 2, guiHua: 2 }, tag: '工商管理' },
        { label: '土木工程', traits: { xianShi: 2 }, tag: '土木工程' }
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
              { label: '热情打招呼，主动帮忙', traits: { waiXiang: 2 }, effects: { social: 10, mood: 5 },
                npc: { su: 15, lin: 5, gu: 5 }, flag: 'FLAG_DORM_BOND' },
              { label: '默默收拾自己的床铺', traits: { neiXiang: 2 }, effects: { study: 5, social: -5 },
                npc: { lin: 10 }, flag: 'FLAG_QUIET_ALLY' },
              { label: '拿出零食分给大家', traits: { waiXiang: 2, xianShi: 2 }, effects: { money: -100, social: 15, mood: 5 },
                npc: { gu: 15, su: 10 }, flag: 'FLAG_SNACK_DIPLOMACY' },
              { label: '不动声色，先观察一周', traits: { neiXiang: 2 }, hidden: true, effects: { mood: 5 },
                flag: 'FLAG_OBSERVER', resultText: '你记住了谁爱干净、谁脾气急。这份观察，迟早派上用场。' }
            ]
          },
          { req: {},
            text: '推开宿舍门，三个陌生人正在收拾东西。李知远桌上摆着《高等数学》，陈嘉树在群里发"今晚聚餐"，周子航戴着耳机打游戏。',
            choices: [
              { label: '热情打招呼，主动帮忙', traits: { waiXiang: 2 }, effects: { social: 10, mood: 5 },
                npc: { chen: 15, li: 5, zhou: 5 }, flag: 'FLAG_DORM_BOND' },
              { label: '默默收拾自己的床铺', traits: { neiXiang: 2 }, effects: { study: 5, social: -5 },
                npc: { li: 10 }, flag: 'FLAG_QUIET_ALLY' },
              { label: '拿出零食分给大家', traits: { waiXiang: 2, xianShi: 2 }, effects: { money: -100, social: 15, mood: 5 },
                npc: { zhou: 15, chen: 10 }, flag: 'FLAG_SNACK_DIPLOMACY' },
              { label: '不动声色，先观察一周', traits: { neiXiang: 2 }, hidden: true, effects: { mood: 5 },
                flag: 'FLAG_OBSERVER', resultText: '你记住了谁爱干净、谁脾气急。这份观察，迟早派上用场。' }
            ]
          }
        ]
      },
      { id: 'E1_CLASS', text: '第一次班会，辅导员刘老师扫视全班："班委竞选，谁愿意站出来？"',
        choices: [
          { label: '竞选班长', traits: { waiXiang: 2, guiHua: 2 }, effects: { social: 15, study: 5 } },
          { label: '竞选学习委员', traits: { waiXiang: 2, guiHua: 2 }, effects: { study: 10, social: 5 } },
          { label: '不参与，低头记笔记', traits: { neiXiang: 2 }, effects: { mood: 5, social: -10 } }
        ]
      },
      { id: 'E1_CLUB', text: '百团大战，社团招新的帐篷排满了林荫道。',
        choices: [
          { label: '学生会', traits: { waiXiang: 2 }, effects: { social: 15 }, flag: 'FLAG_CLUB_STUDENT' },
          { label: '街舞社', traits: { waiXiang: 2 }, effects: { social: 10, health: 10, mood: 10 }, flag: 'FLAG_CLUB_STREET' },
          { label: '编程协会', traits: { neiXiang: 2 }, effects: { study: 15, social: 5 }, flag: 'FLAG_CLUB_CODE' },
          { label: '都不加，专心学习', traits: { neiXiang: 2, guiHua: 2 }, effects: { study: 20, social: -10 } }
        ]
      },
      { id: 'E1_MATH',
        variants: [
          { req: { attrsBelow: { study: 60 } },
            text: '高数期中，你考了58分，差一点及格。看着卷子，你决定：',
            choices: [
              { label: '找学霸请教', traits: { waiXiang: 2, guiHua: 2 }, effects: { study: 10, social: 5 }, npc: { li: 5 } },
              { label: '自己死磕', traits: { neiXiang: 2 }, effects: { study: 5, health: -5, mood: -5 } },
              { label: '摆烂', traits: { suiXing: 2 }, effects: { mood: 10, study: -10 } }
            ]
          },
          { req: {}, text: '高数期中，你稳稳过了及格线。李知远瞥了一眼你的卷子，难得地点了点头。', choices: [] }
        ]
      },
      { id: 'E1_DOUBLE11', text: '双十一到了，购物车里堆满了想要的东西。凌晨的尾款人，是你吗？',
        choices: [
          { label: '跟着买', traits: { suiXing: 2 }, effects: { money: -500, mood: 10 } },
          { label: '只买必需品', traits: { xianShi: 2 }, effects: { money: -100, mood: 5 } },
          { label: '倒卖赚差价', traits: { xianShi: 2, liZhi: 2 }, effects: { money: 300, social: 5, study: -5 } }
        ]
      }
    ],

    2: [
      { id: 'E2_LOVE',
        variants: [
          { req: { gender: 'female' },
            text: '新学期，校园里流传着几个名字：街舞社那位笑容很燃的陈嘉树，小组作业里一边打游戏一边稳过答辩的周子航，还有图书馆老位置上安安静静的李知远。心动无关性别与取向——你想去认识谁？',
            choices: [
              { label: '去街舞社看排练', traits: { waiXiang: 2 }, goto: 'E2_LOVE_SU' },
              { label: '参加跨专业小组作业', traits: { waiXiang: 2 }, goto: 'E2_LOVE_GU' },
              { label: '照常去图书馆自习', traits: { neiXiang: 2 }, goto: 'E2_LOVE_LIN' }
            ]
          },
          { req: {},
            text: '新学期，校园里流传着几个名字：街舞社那位笑容很燃的苏晴，工科楼小组作业里靠谱到发光的顾言，还有图书馆老位置上安安静静的林晚。心动无关性别与取向——你想去认识谁？',
            choices: [
              { label: '去街舞社看排练', traits: { waiXiang: 2 }, goto: 'E2_LOVE_SU' },
              { label: '参加跨专业小组作业', traits: { waiXiang: 2 }, goto: 'E2_LOVE_GU' },
              { label: '照常去图书馆自习', traits: { neiXiang: 2 }, goto: 'E2_LOVE_LIN' }
            ]
          }
        ]
      },
      { id: 'E2_PARTTIME', text: '校园墙上贴满了兼职广告：发传单、家教、餐厅帮工……你的钱包有点瘦。',
        choices: [
          { label: '发传单', traits: { xianShi: 2 }, effects: { money: 800, health: -10, study: -5 } },
          { label: '不去，学业要紧', traits: { guiHua: 2 }, effects: { study: 5 } },
          { label: '找家教', traits: { xianShi: 2 }, requires: { attrs: { study: 60 } },
            effects: { money: 1500, study: 5, social: 5 } }
        ]
      },
      { id: 'E2_CONFLICT',
        variants: [
          { req: { flags: ['FLAG_GRUDGE'] },
            text: '积攒了整个学期的怨气，在这一晚爆发了。室友又一次半夜开黑外放，你猛地坐了起来。',
            choices: [
              { label: '摊牌，把话说明白', traits: { liZhi: 2 }, effects: { social: 5, mood: 10 }, flag: 'FLAG_DORM_BOND' },
              { label: '申请搬宿舍', traits: { liZhi: 2 }, effects: { social: -15, mood: 5 } },
              { label: '各退一步，道歉言和', traits: { qingGan: 2 }, effects: { mood: 5 }, npc: { li: 5, chen: 5, zhou: 5 } }
            ]
          },
          { req: {},
            text: '凌晨两点，室友A戴着耳机打游戏，笑声却穿透了床帘。你被吵醒了。',
            choices: [
              { label: '直接吵架', traits: { suiXing: 2 }, effects: { social: -10, mood: -10 } },
              { label: '委婉提醒', traits: { liZhi: 2 }, effects: { social: 5, mood: 5 },
                npc: { chen: 5, li: 5, zhou: 5 },
                resultText: '对方不好意思地关了麦。全宿舍的空气都清新了。' },
              { label: '戴耳塞忍了', traits: { neiXiang: 2 }, effects: { mood: -5, health: -5 }, flag: 'FLAG_GRUDGE' },
              { label: '找辅导员', traits: { liZhi: 2 }, effects: { social: -5 }, npc: { li: -5 } },
              { label: '干脆开个宿舍夜谈', traits: { waiXiang: 2 }, hidden: true, requires: { any: [ { flags: ['FLAG_DORM_BOND'] }, { npc: { chen: 40 } } ] },
                effects: { mood: 10, health: 5 }, npc: { li: 10, chen: 10, zhou: 10 }, flag: 'FLAG_FOUR_FRIENDS',
                resultText: '那晚你们聊到凌晨四点。从那以后，你们不再只是室友——是【四人帮】。' }
            ]
          }
        ]
      },
      { id: 'E2_TRANSFER', text: '教务处贴出转专业通知。你盯着那行字，心里翻起了浪。',
        choices: [
          { label: '申请转专业', traits: { liXiang: 2 }, requires: { attrs: { study: 75 } },
            effects: { study: -20, mood: 15 } },
          { label: '忍着继续学', traits: { guiHua: 2 }, effects: { mood: -10 } },
          { label: '辅修第二专业', traits: { liXiang: 2, guiHua: 2 }, requires: { attrs: { money: 1000 } },
            effects: { study: 10, health: -10, money: -1000 } }
        ]
      }
    ],

    3: [
      { id: 'E3_CET', text: '四六级报名表发下来了。教室里响起此起彼伏的叹气声。',
        choices: [
          { label: '认真备考', traits: { guiHua: 2 }, outcomes: [
              { chance: 0.7, effects: { study: 15 }, resultText: '成绩下来，高分通过。听力里的每个单词都认识你。' },
              { effects: { study: 10 }, resultText: '压线通过，有惊无险。' }
            ], effects: { study: 10 } },
          { label: '裸考', traits: { suiXing: 2 }, outcomes: [
              { chance: 0.4, effects: { study: 5, mood: 10 }, resultText: '居然过了！玄学护体。' },
              { effects: { study: -5, mood: -10 }, resultText: '差3分。下次一定。' }
            ] },
          { label: '不考了', traits: { suiXing: 2 }, resultText: '你把报名表折成纸飞机，放飞了。' }
        ]
      },
      { id: 'E3_LOVEDATE',
        variants: [
          { req: { attrs: { love: 20 } },
            text: 'TA发来消息："周末有空吗？想出去走走。"',
            choices: [
              { label: '去游乐园', traits: { xianShi: 2 }, requires: { attrs: { money: 300 } },
                effects: { money: -300, love: 20, mood: 15, loveNpc: 15 } },
              { label: '图书馆学习', traits: { neiXiang: 2, guiHua: 2 }, effects: { love: 10, study: 10, loveNpc: 10 } },
              { label: '放鸽子', traits: { suiXing: 2 }, effects: { love: -20, mood: -10, loveNpc: -15 } }
            ]
          },
          { req: {}, text: '这个学期，感情线一片平静。你把精力都放在了别处。', choices: [] }
        ]
      },
      { id: 'E3_STARTUP', text: '创业学长赵启明找到你："校园外卖这盘子，缺个靠谱的合伙人。入伙吗？"',
        choices: [
          { label: '加入', traits: { waiXiang: 2 }, requires: { attrs: { money: 1000 } },
            outcomes: [
              { chance: 0.5, effects: { money: 1500, social: 10, study: -10, startup: 10 }, resultText: '外卖生意火爆，你分到了第一桶金！' },
              { effects: { money: -500, mood: -10 }, flag: 'FLAG_DEBT', resultText: '订单惨淡，亏了。你背上了债。' }
            ],
            effects: { money: -1000, study: -10, social: 10, startup: 20 } },
          { label: '拒绝', traits: { liZhi: 2 }, effects: { study: 5 }, npc: { zhao: -5 } },
          { label: '只投钱不参与', traits: { xianShi: 2 }, requires: { attrs: { money: 500 } },
            outcomes: [
              { chance: 0.5, effects: { money: 800 }, resultText: '躺赚。赵启明够意思。' },
              { effects: { mood: -10, flag: 'FLAG_DEBT' }, resultText: '血本无归。你的钱打了水漂。' }
            ],
            effects: { money: -500, startup: 10 } },
          { label: '拉陈嘉树合伙', traits: { waiXiang: 2 }, requires: { npc: { chen: 50 } },
            outcomes: [
              { chance: 0.7, effects: { money: 1200, social: 10, startup: 10 }, flag: 'FLAG_CAMPUS_LEGEND', resultText: '你和陈嘉树把生意做成了校园传说！' },
              { effects: { mood: -10, flag: 'FLAG_DEBT' }, resultText: '创业失败，但好兄弟不怪你。' }
            ],
            effects: { money: -500, startup: 25 }, npc: { chen: 10 } },
          { label: '听王教授劝退', traits: { liZhi: 2 }, requires: { npc: { wang: 50 } },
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
          { label: '选热门方向', traits: { xianShi: 2 }, effects: { study: 10 } },
          { label: '选自己感兴趣的方向', traits: { liXiang: 2 }, effects: { mood: 10, study: 5 } },
          { label: '随大流', traits: { xianShi: 2 }, resultText: '大家去哪你去哪，倒也省心。' }
        ]
      },
      { id: 'E4_LOVECRISIS',
        variants: [
          { req: { attrs: { love: 40 } },
            text: '一场没有硝烟的战争在你们之间爆发了。冷战第三天。',
            choices: [
              { label: '主动道歉', traits: { qingGan: 2 }, effects: { love: 10, mood: -5, loveNpc: 10 } },
              { label: '继续冷战', traits: { liZhi: 2 }, effects: { love: -15, mood: -10, loveNpc: -10 } },
              { label: '分手', traits: { liZhi: 2 }, effects: { mood: -20, social: 5 }, flag: 'FLAG_SINGLE', closeDating: true,
                resultText: '恋爱值归零。你恢复了单身，把更多时间还给了自己。' }
            ]
          },
          { req: {}, text: '这个学期，感情线一片平静。你把精力都放在了别处。', choices: [] }
        ]
      },
      { id: 'E4_LAB', text: '王教授在课后叫住你："我实验室还缺人手，你有兴趣吗？"',
        choices: [
          { label: '加入实验室', traits: { neiXiang: 2 }, effects: { study: 15, health: -10 }, npc: { wang: 20, gu: 10 } },
          { label: '婉拒', traits: { neiXiang: 2 }, effects: { mood: 5 } }
        ]
      }
    ],

    5: [
      { id: 'E5_SOUL', text: '大三了，身边的同学都在忙着考研、实习、考公。回首前两年，你最初的梦想还在吗？',
        choices: [
          { label: '坚持初心', traits: { liXiang: 2 }, effects: { mood: 5 },
            resultText: '你把最初的梦想又写回了计划表的第一行。有些东西，不能丢。' },
          { label: '认清现实，更改目标', traits: { xianShi: 2 }, effects: { mood: -5, health: 5 },
            goto: 'E5_GOAL_CHANGE' }
        ]
      },
      { id: 'E5_FUTURE', text: '大三了。保研、考研、就业、考公、创业……每条路都有人在走。你在笔记本上写下：我的未来。',
        choices: [
          { label: '全力考研', traits: { guiHua: 2 }, requires: { attrs: { study: 70 } },
            effects: { study: 20, health: -10, mood: -10 }, flag: 'FLAG_PATH_GRADUATE' },
          { label: '直通就业', traits: { waiXiang: 2, xianShi: 2 }, requires: { attrs: { social: 50 } },
            effects: { social: 10 }, flag: 'FLAG_PATH_JOB' },
          { label: '备考公务员', traits: { guiHua: 2 }, requires: { attrs: { study: 60 } },
            effects: { study: 10, mood: -5 }, flag: 'FLAG_PATH_CIVIL' },
          { label: '先躺平再说', traits: { suiXing: 2 }, effects: { mood: 10 }, flag: 'FLAG_PATH_LIE',
            resultText: '你瘫在床上刷了三天手机。快乐是真的，焦虑也是真的。' },
          { label: '听TA的建议', traits: { qingGan: 2 }, requires: { dating: true },
            effects: { mood: 10, love: 10, loveNpc: 5 } },
          { label: '跟着赵启明创业', traits: { waiXiang: 2, liXiang: 2 }, requires: { startup: 20 },
            outcomes: [
              { chance: 0.5, effects: { money: 2000, social: 10, startup: 10 }, resultText: '项目起来了！你的名字开始在小圈子里流传。' },
              { effects: { money: -1000, mood: -15 }, flag: 'FLAG_DEBT', resultText: '又黄了。创业路上尸横遍野。' }
            ],
            effects: { social: 5, study: -10, startup: 20 } },
          { label: '做自媒体', traits: { liXiang: 2 }, hidden: true, requires: { attrs: { social: 70 } },
            effects: { social: 10, mood: 5, startup: 10 }, flag: 'FLAG_SELF_MEDIA',
            resultText: '你开了账号，镜头前磕磕绊绊，但第一条视频小火了一把。' }
        ]
      },
      { id: 'E5_JOBFAIR',
        variants: [
          { req: { flags: ['FLAG_PATH_JOB'] },
            text: '秋招开始了。招聘会上人山人海，你攥着一沓简历，深吸一口气。',
            choices: [
              { label: '投大厂', traits: { waiXiang: 2 }, requires: { attrs: { study: 80 } },
                outcomes: [
                  { chance: 0.7, effects: { money: 2000, social: 10, mood: 15 }, resultText: '大厂offer到手！你在朋友圈只发了两个字：上岸。' },
                  { effects: { mood: -10, study: 5 }, resultText: '三面被刷。但面试官记住了你。' }
                ] },
              { label: '投中小企业', traits: { xianShi: 2 }, outcomes: [
                  { chance: 0.6, effects: { money: 1000, mood: 10 }, resultText: '拿到两个offer，虽然不是大厂，但平台不错。' },
                  { effects: { mood: -5 }, resultText: '还在等回复。你决定继续海投。' }
                ] },
              { label: '回家乡发展', traits: { qingGan: 2 }, effects: { mood: 10, money: -200 }, resultText: '家乡的企业向你伸出了橄榄枝。离妈妈近一点，也挺好。' }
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
              { label: '去', traits: { qingGan: 2 }, requires: { attrs: { money: 500 } },
                effects: { love: 20, money: -500, mood: 10, loveNpc: 15 } },
              { label: '再等等', traits: { liZhi: 2 }, effects: { love: -10, loveNpc: -5 },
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
          { label: '认真准备开题', traits: { guiHua: 2 }, effects: { study: 15 } },
          { label: '糊弄过去', traits: { suiXing: 2 }, effects: { study: -10, mood: 5 },
            resultText: '开题报告被打回三次。王教授的沉默比批评更可怕。' }
        ]
      },
      { id: 'E6_INTERN', text: '实习季。你收到了三种邀请：大城市的、家门口的，和被窝的。',
        choices: [
          { label: '去大城市实习', traits: { liXiang: 2 }, requires: { attrs: { money: 2000 } },
            effects: { money: -2000, study: 10, social: 10 } },
          { label: '本地实习', traits: { xianShi: 2 }, effects: { money: 500, study: 5 } },
          { label: '不实习', traits: { suiXing: 2 }, effects: { mood: 10 } }
        ]
      },
      { id: 'E6_TRIP', text: '毕业旅行的群里炸开了锅。有人晒机票，有人发攻略，@了你三遍。',
        choices: [
          { label: '去！', traits: { waiXiang: 2 }, requires: { attrs: { money: 1500 } },
            effects: { money: -1500, mood: 30, social: 20 }, flag: 'FLAG_GRAD_TRIP' },
          { label: '算了，穷', traits: { xianShi: 2 }, effects: { mood: -5 } }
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
              { label: '求助王教授', traits: { liZhi: 2 }, requires: { npc: { wang: 60 } },
                effects: { study: 10, mood: 5 }, resultText: '王教授替你争取到了二次答辩的机会。这一次，你赢了。' },
              { label: '求助李知远', traits: { guiHua: 2 }, requires: { npc: { li: 50 } },
                effects: { study: 10 }, resultText: '李知远熬了一晚陪你改PPT："就这一次，别再卷不动了还硬卷。"' },
              { label: '求助顾言', traits: { waiXiang: 2 }, requires: { npc: { gu: 50 } },
                effects: { study: 10 }, resultText: '顾言用一晚上把你的数据模型理顺了："下次早点说。"' },
              { label: '熬夜自救', traits: { neiXiang: 2 }, effects: { health: -15, study: 10 },
                outcomes: [
                  { chance: 0.5, effects: { mood: 10 }, resultText: '压着deadline交上了修改稿。过了！' },
                  { effects: { mood: -15 }, resultText: '还是没过。延毕的阴影笼罩下来。' }
                ] },
              { label: '摆烂', traits: { suiXing: 2 }, effects: { mood: 5 },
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
    // 大三目标重审：由 E5_SOUL 的"更改目标"选项进入；隐藏掉当前目标，只展示另外两个
    { id: 'E5_GOAL_CHANGE',
      text: '你坐在操场看台上想了很久。前两年的路走成什么样，已经不重要了——重要的是接下来的方向。重新选一个目标吧。',
      choices: [
        { label: '新目标：成为学术大佬', traits: { liZhi: 2 }, hidden: true,
          requires: { goalNot: 'academic' }, setGoal: 'academic',
          resultText: '你重新泡回了图书馆。这一次，是为自己选的路。' },
        { label: '新目标：成为社交达人', traits: { waiXiang: 2 }, hidden: true,
          requires: { goalNot: 'social' }, setGoal: 'social',
          resultText: '你退掉了图书馆的固定座位，开始认真经营每一段关系。' },
        { label: '新目标：成为搞钱赢家', traits: { xianShi: 2 }, hidden: true,
          requires: { goalNot: 'money' }, setGoal: 'money',
          resultText: '你打开了记账软件，把每一笔开销都盯得死死的。' }
      ]
    },
    { id: 'E2_LOVE_SU',
      variants: [
        { req: { gender: 'female' },
          text: '街舞社排练结束，陈嘉树把水递给你，笑得一脸灿烂："新来的？帮个忙搬下音箱，管饭！"',
          choices: [
            { label: '一起搬并留下排练', traits: { waiXiang: 2 }, effects: { health: 5, social: 10, love: 10 }, npc: { chen: 15 }, goto: 'E2_CONFESS_STREET' },
            { label: '帮忙但婉拒加入', traits: { liZhi: 2 }, effects: { social: 5 }, npc: { chen: 10 }, flag: 'FLAG_BOUNDARY', goto: 'E2_CONFESS_STREET' },
            { label: '找借口离开', traits: { neiXiang: 2 }, npc: { chen: -5 }, closeDating: true }
          ]
        },
        { req: {},
          text: '街舞社排练结束，苏晴把水递给你："新来的？帮个忙搬下音箱。"',
          choices: [
            { label: '一起搬并留下排练', traits: { waiXiang: 2 }, effects: { health: 5, social: 10, love: 10 }, npc: { su: 15 }, goto: 'E2_CONFESS_STREET' },
            { label: '帮忙但婉拒加入', traits: { liZhi: 2 }, effects: { social: 5 }, npc: { su: 10 }, flag: 'FLAG_BOUNDARY', goto: 'E2_CONFESS_STREET' },
            { label: '找借口离开', traits: { neiXiang: 2 }, npc: { su: -5 }, closeDating: true }
          ]
        }
      ]
    },
    { id: 'E2_CONFESS_STREET',
      variants: [
        { req: { gender: 'female' },
          text: '排练结束后，陈嘉树以"感谢帮忙"为由请你在校门口吃了顿麻辣烫。一个月下来你成了排练厅常客，他每次都给你留最顺手的音箱位。今天散场，他挠着头："那个……下周五，只请你可以吗？"——他在约你，也是在等你一个答案。',
          choices: [
            { label: '接受他的表白', traits: { qingGan: 2 }, effects: { love: 15, mood: 10 }, npc: { chen: 10 }, setDating: 'chen',
              resultText: '陈嘉树笑得眼睛都弯了。从这天起，排练厅的音箱位旁边，多了一个专属于你的位置。' },
            { label: '委婉拒绝："我们先做朋友吧"', traits: { liZhi: 2 }, effects: { mood: 5 }, npc: { chen: 3 },
              resultText: '他愣了两秒，很快又笑开："行！朋友也不错。"你们的关系没有变味，只是多了一点微妙的默契。' }
          ]
        },
        { req: {},
          text: '一个多月过去，你成了排练厅常客。苏晴每次都把最顺手的音箱位留给你，散场后总"顺路"陪你走到宿舍楼下。今晚她刚说完再见又折回来："其实有个事……"话卡在喉咙里，耳朵红透了。你可以替她说出来。',
          choices: [
            { label: '鼓起勇气，先表白', traits: { qingGan: 2 }, effects: { love: 15, mood: 10 }, npc: { su: 10 }, setDating: 'su',
              resultText: '"我还以为你永远说不出口呢！"苏晴笑着捶了你一拳。从这天起，"顺路"变成了名副其实的两个人。' },
            { label: '把心动收进心底，先做朋友', traits: { neiXiang: 2 }, effects: { mood: 5 }, npc: { su: 5 },
              resultText: '你没接那个话头。苏晴眨眨眼，也没有再提。有些故事停在朋友的位置上，也不错。' }
          ]
        }
      ]
    },
    { id: 'E2_LOVE_GU',
      variants: [
        { req: { gender: 'female' },
          text: '小组作业分组，周子航转着笔打量你："组队吗？你写文献综述，我负责汇报演讲——顺便请全组喝奶茶。"',
          choices: [
            { label: '答应组队并按时交付', traits: { guiHua: 2 }, effects: { study: 10, love: 10 }, npc: { zhou: 10 }, goto: 'E2_CONFESS_PROJECT' },
            { label: '讨价还价：奶茶加双份', traits: { liZhi: 2 }, effects: { study: 5, social: 5 }, npc: { zhou: 15 }, goto: 'E2_CONFESS_PROJECT' },
            { label: '婉拒，自己单干', traits: { neiXiang: 2 }, effects: { study: -5 }, npc: { zhou: -10 }, closeDating: true }
          ]
        },
        { req: {},
          text: '小组作业分组，顾言看了你一眼："你写文献综述，我建模，可以吗？"',
          choices: [
            { label: '主动承担并按时交付', traits: { guiHua: 2 }, effects: { study: 10, love: 10 }, npc: { gu: 10 }, goto: 'E2_CONFESS_PROJECT' },
            { label: '提出重新分工', traits: { liZhi: 2 }, effects: { study: 5, social: 5 }, npc: { gu: 15 }, goto: 'E2_CONFESS_PROJECT' },
            { label: '划水', traits: { suiXing: 2 }, effects: { study: -5 }, npc: { gu: -10 }, closeDating: true }
          ]
        }
      ]
    },
    { id: 'E2_CONFESS_PROJECT',
      variants: [
        { req: { gender: 'female' },
          text: '一周赶出来的小组作业拿了全班最高分。周子航请全组喝奶茶庆功，却单独多给你买了一杯。后来你们又组了两次队，他汇报时总把你的名字放在第一个念。今天他又转着笔凑过来："下学期还想跟你一组——就我们俩的那种。"这已经不是小组作业了。',
          choices: [
            { label: '接受他的表白', traits: { qingGan: 2 }, effects: { love: 15, mood: 10 }, npc: { zhou: 10 }, setDating: 'zhou',
              resultText: '"成交！"周子航击掌的手停在半空，改成了轻轻握住。从此他的汇报第一句永远是：谢谢我的搭档，也是我女朋友。' },
            { label: '装傻打岔："奶茶我先喝了"', traits: { liZhi: 2 }, effects: { mood: 5 }, npc: { zhou: 3 },
              resultText: '他哀嚎着说你的关注点清奇，但从此没再提。你们仍是效率最高的作业搭档，偶尔配合里藏一点没说出口的遗憾。' }
          ]
        },
        { req: {},
          text: '和顾言的合作越来越默契：他的模型配你的综述，拿了全班最高分。之后你们又组了两次队，他开始在讨论后送你回宿舍，话不多，但每次都提前查好天气提醒你带伞。今晚实验收尾，他忽然说："我不太擅长这个——想问你，愿不愿意跟我在一起。"',
          choices: [
            { label: '答应他', traits: { qingGan: 2 }, effects: { love: 15, mood: 10 }, npc: { gu: 10 }, setDating: 'gu',
              resultText: '顾言松了口气似的笑了。第二天起，天气预报多了一个人看，实验室的灯也多了一个人等。' },
            { label: '认真地说："我们做搭档就很好"', traits: { liZhi: 2 }, effects: { mood: 5 }, npc: { gu: 5 },
              resultText: '他点点头："好，我尊重你的想法。"之后他依然是那个帮你占座、提醒你带伞的搭档，分寸感拿捏得刚刚好。' }
          ]
        }
      ]
    },
    { id: 'E2_LOVE_LIN',
      variants: [
        { req: { gender: 'female' },
          text: '图书馆里，你常坐的位置对面，李知远合上书——他发现你们看的是同一本《百年孤独》。',
          choices: [
            { label: '主动借笔搭话', traits: { waiXiang: 2 }, effects: { social: 5, love: 10 }, npc: { li: 10 }, goto: 'E2_CONFESS_LIBRARY' },
            { label: '留纸条"第137页很妙"', traits: { liXiang: 2 }, requires: { attrs: { mood: 50 } },
              effects: { love: 15 }, npc: { li: 15 }, flag: 'FLAG_TEXT_FRIEND', goto: 'E2_CONFESS_LIBRARY' },
            { label: '不打扰，继续看书', traits: { neiXiang: 2 }, effects: { mood: 5, study: 5 }, npc: { li: 5 }, closeDating: true }
          ]
        },
        { req: {},
          text: '图书馆里，你常坐的位置对面，林晚合上书——她发现你们看的是同一本《百年孤独》。',
          choices: [
            { label: '主动借笔搭话', traits: { waiXiang: 2 }, effects: { social: 5, love: 10 }, npc: { lin: 10 }, goto: 'E2_CONFESS_LIBRARY' },
            { label: '留纸条"第137页很妙"', traits: { liXiang: 2 }, requires: { attrs: { mood: 50 } },
              effects: { love: 15 }, npc: { lin: 15 }, flag: 'FLAG_TEXT_FRIEND', goto: 'E2_CONFESS_LIBRARY' },
            { label: '不打扰，继续看书', traits: { neiXiang: 2 }, effects: { mood: 5, study: 5 }, npc: { lin: 5 }, closeDating: true }
          ]
        }
      ]
    },
    { id: 'E2_CONFESS_LIBRARY',
      variants: [
        { req: { gender: 'female' },
          text: '从《百年孤独》到彼此的批注，你和李知远的图书馆对坐变成了心照不宣的约定。他开始提前一小时去占两个位置，你的水杯旁总会多一颗薄荷糖。今天闭馆音乐响起，他合上书，声音很轻："以后……能不能不只做同桌？"',
          choices: [
            { label: '接受他的表白', traits: { qingGan: 2 }, effects: { love: 15, mood: 10 }, npc: { li: 10 }, setDating: 'li',
              resultText: '李知远的耳根悄悄红了。从这天起，图书馆的两个位置变成两个并肩的位置。' },
            { label: '温柔地摇头', traits: { liZhi: 2 }, effects: { mood: 5 }, npc: { li: 3 },
              resultText: '他点头表示理解，把薄荷糖收了回去。图书馆恢复了安静，只是偶尔，你会在批注页边看到他没写完的那半句话。' }
          ]
        },
        { req: {},
          text: '林晚话还是少，但你们的书单越来越像：她看过的书会"顺便"放在你够得到的位置，你在批注里写的段子，她看完嘴角会翘一下。上周你生病缺勤，第二天桌上多了一份她抄的笔记，字迹清瘦工整。今晚闭馆音乐响起，她没有像往常一样先走。',
          choices: [
            { label: '主动告白', traits: { qingGan: 2 }, effects: { love: 15, mood: 10 }, npc: { lin: 10 }, setDating: 'lin',
              resultText: '林晚沉默了三秒，把一张写好的便签推到你面前——上面是你上周写在批注里的那句段子，下面多了一行字："我也喜欢你，很久了。"' },
            { label: '把话咽回去，继续做书友', traits: { neiXiang: 2 }, effects: { mood: 5 }, npc: { lin: 5 },
              resultText: '你装作收拾书包，什么也没说。她先走了，但明天，两个位置依然会并排放着。也许这就是你们的方式。' }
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
        { label: '吹嘘一番', traits: { waiXiang: 2 }, effects: { mood: 5 },
          resultText: '你把小挫折说成了传奇。爽是一时的，年后还得圆回来。' },
        { label: '实话实说', traits: { liZhi: 2 }, effects: { mood: -5, money: 500 },
          resultText: '你的坦诚让舅舅多塞了个红包："实在孩子，拿去买好吃的。"' },
        { label: '转移话题', traits: { suiXing: 2 }, effects: { social: 5, mood: 5 } }
      ]
    },
    { id: 'VAC_WINTER_CAMPUS',
      text: '这个寒假你选择留校。校园安静得能听见雪落的声音，食堂只剩一个窗口开着。',
      choices: [
        { label: '泡图书馆预习下学期', traits: { guiHua: 2 }, effects: { study: 10, mood: -5 } },
        { label: '接一份寒假勤工俭学', traits: { xianShi: 2 }, effects: { money: 800, health: -5 } },
        { label: '约同样留校的同学跨年', traits: { waiXiang: 2 }, effects: { social: 10, mood: 10 } }
      ]
    },
    { id: 'VAC_WINTER_TRIP',
      text: '高中老友一通电话打过来："出来玩几天？"你翻出压箱底的背包，来了一场说走就走的短途旅行。',
      choices: [
        { label: '和老友去邻市看雪', traits: { waiXiang: 2 }, effects: { money: -400, mood: 15, social: 10 } },
        { label: '在家陪爸妈置办年货', traits: { qingGan: 2 }, effects: { mood: 10, health: 5 } },
        { label: '哪儿也不去，补觉十天', traits: { neiXiang: 2 }, effects: { health: 10, mood: 5, study: -5 } }
      ]
    },
    { id: 'VAC_WINTER_REUNION',
      text: '高中同学会如约而至。有人保研，有人创业，有人晒出了婚戒。老班长举着杯走过来："你呢？最近怎么样？"',
      choices: [
        { label: '大方聊聊近况', traits: { waiXiang: 2 }, effects: { social: 10, mood: 5 } },
        { label: '低调喝酒，听大家说', traits: { neiXiang: 2 }, effects: { mood: 5 } },
        { label: '提前溜走，只约高中同桌', traits: { neiXiang: 2 }, effects: { mood: 10, social: 5 } }
      ]
    }
  ],
  summer: [
    { id: 'VAC_SUMMER',
      text: '暑假来了。这个近两个月的空白，你想怎么填？',
      choices: [
        { label: '去山区支教', traits: { qingGan: 2 }, effects: { social: 15, mood: 15, money: -500 } },
        { label: '找份实习', traits: { xianShi: 2 }, effects: { study: 10, money: 1000, social: 5 } },
        { label: '宅家躺平', traits: { suiXing: 2 }, effects: { mood: 20, health: -10, study: -10 } }
      ]
    },
    { id: 'VAC_SUMMER_DRIVE',
      text: '暑假过半，你决定给平淡的日子加点火花。',
      choices: [
        { label: '报驾校，冲刺科目二', traits: { xianShi: 2 }, effects: { money: -800, health: 5, mood: 10 } },
        { label: '跟老师做暑期项目', traits: { neiXiang: 2 }, requires: { npc: { wang: 30 } },
          effects: { study: 15, social: 5 }, npc: { wang: 10 },
          resultText: '王教授把你的名字写进了项目组名单。' },
        { label: '摆摊卖冰粉练胆子', traits: { waiXiang: 2, xianShi: 2 }, effects: { money: 600, social: 10, study: -5, startup: 8 },
          resultText: '吆喝声越来越顺口，你还摸清了人流高峰的规律。' }
      ]
    }
  ]
};

// ============ 随机事件池（行动阶段开始有概率触发，需玩家选择） ============

const RANDOM_EVENTS = [
  { id: 'R_WALLET', name: '捡到钱包',
    text: '在食堂门口，你捡到一个鼓鼓的钱包。里面有现金和一张学生卡。',
    choices: [
      { label: '交给失物招领处', traits: { liZhi: 2 }, effects: { mood: 10, social: 5 } },
      { label: '昧下来', traits: { xianShi: 2 }, effects: { money: 500, mood: -10 } }
    ]
  },
  { id: 'R_BUG', name: '食堂虫子',
    text: '食堂的番茄炒蛋里，你扒拉出一条蛋白质含量超标的加餐。',
    choices: [
      { label: '拍照投诉', traits: { liZhi: 2 }, effects: { social: 5, mood: 5 } },
      { label: '忍了，挑出去接着吃', traits: { neiXiang: 2 }, effects: { mood: -5 } }
    ]
  },
  { id: 'R_CONFESSION', name: '被表白',
    text: '一个你只说过三句话的同学，在宿舍楼下拦住了你："我喜欢你很久了。"',
    requires: { notDating: true }, // 已恋爱时不再触发表白事件（由 R_DATE 恋人剧情顶替）
    choices: [
      { label: '接受', traits: { qingGan: 2 }, effects: { love: 30, mood: 10 } },
      { label: '婉拒', traits: { liZhi: 2 }, effects: { mood: 5, social: 5 } }
    ]
  },
  { id: 'R_DATE', name: '恋人约会',
    text: '最近课业压得人喘不过气，你和TA约好周末出去透透气。你来安排——',
    requires: { dating: true }, // 恋爱中专属随机事件
    choices: [
      { label: '精心策划一场约会', traits: { qingGan: 2 }, effects: { money: -200, love: 15, mood: 10 },
        resultText: 'TA笑得很开心，你觉得这钱花得值。' },
      { label: '一起去图书馆自习', traits: { guiHua: 2 }, effects: { study: 10, love: 5 },
        resultText: '安静的下午，两个人各刷各的题，也很踏实。' }
    ]
  },
  { id: 'R_BLACKOUT', name: '宿舍停电',
    text: '整栋楼突然停电。黑暗里，此起彼伏的欢呼声响了起来。',
    choices: [
      { label: '摸黑夜聊', traits: { waiXiang: 2 }, effects: { social: 10, mood: 5 } },
      { label: '早睡', traits: { guiHua: 2 }, effects: { health: 5 } }
    ]
  },
  { id: 'R_ROLLCALL', name: '老师点名',
    text: '早八的课，你睡过了头。手机里室友发来消息：老师在点名！',
    choices: [
      { label: '狂奔赶到教室', traits: { guiHua: 2 }, effects: { study: 5, health: -5 } },
      { label: '让室友代答到', traits: { suiXing: 2 }, effects: { study: -5, mood: -5 } }
    ]
  },
  { id: 'R_MINORDIGREE', name: '双学位宣讲',
    text: '双学位宣讲会的海报贴满了公告栏。"多一个学位，多一条路。"',
    choices: [
      { label: '报名', traits: { guiHua: 2 }, effects: { study: 10, health: -10 } },
      { label: '听听就走', traits: { suiXing: 2 }, effects: { study: 2 } }
    ]
  },
  { id: 'R_LOAN', name: '校园贷广告',
    text: '教学楼厕所门上，贴着一张"低息贷款，当日到账"的小广告。',
    choices: [
      { label: '拍照举报', traits: { liZhi: 2 }, effects: { social: 5, mood: 5 } },
      { label: '扫码借款', traits: { xianShi: 2 }, effects: { money: 3000, mood: 5 }, flag: 'FLAG_DEBT',
        resultText: '钱到账了。但你隐约觉得，有什么东西在后面追着你。' }
    ]
  },
  { id: 'R_MARATHON', name: '校园马拉松',
    text: '校园马拉松开跑了。操场边挤满了加油的人群。',
    choices: [
      { label: '报名参加', traits: { waiXiang: 2 }, effects: { health: 15, mood: 10 } },
      { label: '围观加油', traits: { neiXiang: 2 }, effects: { mood: 5 } }
    ]
  }
];

// ============ 突发事件池（30% 概率自动触发，立即结算） ============

const SUDDEN_EVENTS = [
  { id: 'S_SICK', name: '生病',
    text: '一场重感冒突然袭来。你在校医院排了两个小时队，拿了三盒药，交了一笔并不便宜的费用。',
    requires: { attrsBelow: { health: 60 } }, // 身体健康的人不容易突然病倒
    effects: { health: -15, money: -300 } },
  { id: 'S_HOME_MONEY', name: '家里给钱',
    text: '妈妈打来电话："天冷了，卡里给你打了点钱，别在吃上省。"',
    effects: { money: 1000 }, npc: { mom: 5 } },
  { id: 'S_TREAT', name: '室友请客',
    text: '室友拿到奖学金，豪气地宣布："今晚全宿舍火锅，我请！"',
    effects: { mood: 10, social: 5 } },
  { id: 'S_FAIL_WARN', name: '挂科预警',
    text: '教务系统弹出一条红色通知：你有一门课程的期末成绩存在不及格风险。',
    requires: { attrsBelow: { study: 60 } }, // 学业扎实的人不该临近毕业还有挂科风险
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
    cond: { npc: { wang: 60 }, attrs: { study: 90, social: 40 } },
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
