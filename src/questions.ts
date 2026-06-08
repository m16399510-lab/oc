export type QuestionType = "single" | "multi" | "text";
export type AgeBand = "unknown" | "under16" | "sixteen" | "adult";

export type DimensionCode =
  | "ROLE"
  | "NEED"
  | "EMO"
  | "REL"
  | "ACT"
  | "MORAL"
  | "MASK"
  | "WOUND"
  | "GROW"
  | "VISUAL"
  | "INTIM"
  | "DANGER";

export type DimensionScores = Record<DimensionCode, number>;
export type OptionScores = Partial<Record<DimensionCode, number>>;
export type AnswerValue = number | number[] | string | null;
export type Answers = Record<number, AnswerValue>;

export interface QuestionOption {
  text: string;
  scores: OptionScores;
}

export interface Question {
  id: number;
  sectionId: number;
  section: string;
  type: QuestionType;
  text: string;
  options?: QuestionOption[];
  literarySafe?: boolean;
  adultOnly?: boolean;
}

export const dimensions: Record<DimensionCode, { label: string; short: string; description: string }> = {
  ROLE: { label: "叙事功能", short: "叙事", description: "角色在故事里推动剧情、照亮主题或承接视角的能力。" },
  NEED: { label: "核心缺口", short: "缺口", description: "角色心里最缺、最绕不过去的洞。" },
  EMO: { label: "情感需求", short: "情感", description: "角色被爱、被看见、被安抚或被理解的强度。" },
  REL: { label: "关系张力", short: "关系", description: "角色与重要之人之间能产生拉扯、羁绊和变化的浓度。" },
  ACT: { label: "行动逻辑", short: "行动", description: "角色做选择、处理冲突、推进目标的清晰程度。" },
  MORAL: { label: "道德边界", short: "边界", description: "角色的原则、底线、禁区与可动摇范围。" },
  MASK: { label: "伪装反差", short: "反差", description: "角色外在表现与真实内核之间的落差。" },
  WOUND: { label: "创伤阴影", short: "阴影", description: "过往经历对角色关系、选择和恐惧的影响。" },
  GROW: { label: "成长潜力", short: "成长", description: "角色从旧模式走向新答案的空间。" },
  VISUAL: { label: "外在辨识", short: "辨识", description: "外貌、习惯、说话方式与象征物的记忆点。" },
  INTIM: { label: "亲密表达", short: "亲密", description: "角色靠近、信任、欲望表达与事后安抚的方式。" },
  DANGER: { label: "危险浓度", short: "危险", description: "角色的失控、压迫、越界、黑暗吸引力或高风险张力。" },
};

export const dimensionOrder: DimensionCode[] = [
  "ROLE",
  "NEED",
  "EMO",
  "REL",
  "ACT",
  "MORAL",
  "MASK",
  "WOUND",
  "GROW",
  "VISUAL",
  "INTIM",
  "DANGER",
];

const sectionNames: Record<number, string> = {
  1: "基础定位与关系类型",
  2: "人物底色与核心需求",
  3: "性格结构与矛盾",
  4: "行为模式与处事逻辑",
  5: "关系模式与互动张力",
  6: "背景经历与外在表现",
  7: "成长线与最终提炼",
  8: "亲密关系与成人档案",
};

function add(scores: OptionScores, code: DimensionCode, value: number) {
  scores[code] = (scores[code] || 0) + value;
}

function inferScores(sectionId: number, text: string, index: number): OptionScores {
  const scores: OptionScores = {};
  const source = text.replace(/\s+/g, "");

  if (sectionId === 1) {
    add(scores, "ROLE", 2);
    if (/爱情|宿敌|支配|依赖|命运|特殊|宿命/.test(source)) add(scores, "REL", 2);
    if (/反派|对立|危险|强势|压迫/.test(source)) add(scores, "DANGER", 2);
    if (/亲情|友情|守护|陪伴|安全/.test(source)) add(scores, "EMO", 2);
    if (/真实|普通|耐看|成长/.test(source)) add(scores, "GROW", 1.5);
  }

  if (sectionId === 2) {
    add(scores, "NEED", 2.5);
    if (/缺爱|被爱|被看见|被理解|归属|被爱的资格|不敢主动索要/.test(source)) add(scores, "EMO", 2.5);
    if (/愧疚|被原谅|守住|记忆|自我|未来/.test(source)) add(scores, "WOUND", 2);
    if (/自由|选择权|掌控命运|毁掉旧秩序|反击/.test(source)) add(scores, "DANGER", 1.7);
    if (/清醒|目标|证明/.test(source)) add(scores, "ACT", 1.5);
  }

  if (sectionId === 3) {
    add(scores, "MASK", 2.2);
    if (/敏感|柔软|脆弱|自我牺牲|口是心非|压抑|靠近/.test(source)) add(scores, "EMO", 2);
    if (/控制|偏执|傲慢|冷酷|冷漠|强势|不信任/.test(source)) add(scores, "DANGER", 2);
    if (/可靠|原则|稳定|观察|聪明/.test(source)) add(scores, "MORAL", 1.8);
    if (/矛盾|反差|误解|伪装|污点|过去/.test(source)) add(scores, "WOUND", 1.7);
  }

  if (sectionId === 4) {
    add(scores, "ACT", 2.4);
    if (/原则|责任|大局|真相|承诺|无辜/.test(source)) add(scores, "MORAL", 2.2);
    if (/利益|复仇|设局|反制|狠绝|失控/.test(source)) add(scores, "DANGER", 2.2);
    if (/重要之人|求助|保护|受伤/.test(source)) add(scores, "REL", 1.8);
    if (/极限|完全不同|忍耐|沉默|切断/.test(source)) add(scores, "MASK", 1.4);
  }

  if (sectionId === 5) {
    add(scores, "REL", 2.6);
    if (/安全型|陪伴|言语肯定|细水长流|家人/.test(source)) add(scores, "EMO", 2);
    if (/焦虑|依赖|救赎|亏欠|不能说出口/.test(source)) add(scores, "NEED", 1.8);
    if (/回避|试探|拉扯|禁忌|强势|敌对|控制/.test(source)) add(scores, "DANGER", 2);
    if (/自由|共同承担|改变|慢慢信任/.test(source)) add(scores, "GROW", 1.7);
  }

  if (sectionId === 6) {
    add(scores, "VISUAL", 2.2);
    if (/名门|权力|机构|身份不明|阵营|血统|能力|灵魂/.test(source)) add(scores, "ROLE", 1.8);
    if (/贫寒|孤儿|动荡|孤独|利用|背叛|失去|抛弃|创伤|灾难/.test(source)) add(scores, "WOUND", 2.4);
    if (/秘密|异族|特殊|明艳|锋利|野性|华贵|异质/.test(source)) add(scores, "DANGER", 1.8);
    if (/说话|外貌|习惯|气味|象征|辨识/.test(source)) add(scores, "VISUAL", 2);
  }

  if (sectionId === 7) {
    add(scores, "GROW", 2.8);
    if (/信任|表达|爱自己|真实欲望|关系改变/.test(source)) add(scores, "EMO", 1.9);
    if (/放手|原谅|战胜|不是外部敌人/.test(source)) add(scores, "WOUND", 1.8);
    if (/承担|反抗命运|主题|核心|台词/.test(source)) add(scores, "ROLE", 1.6);
  }

  if (sectionId === 8) {
    add(scores, "INTIM", 2.8);
    if (/确认|被爱|被需要|不被抛弃|被原谅|信任|安抚|温柔|事后/.test(source)) add(scores, "EMO", 2);
    if (/主导|服从|权力|支配|控制|命令|占有|标记|猎人|奖惩/.test(source)) add(scores, "DANGER", 2.6);
    if (/边界|禁区|安全词|选择权|自由|不能/.test(source)) add(scores, "MORAL", 2.2);
    if (/羞耻|暴露|黑暗|强制|胁迫|失控|越界|疼痛|惩罚/.test(source)) add(scores, "DANGER", 2.7);
    if (/释放压抑|复现创伤|惩罚自己|逃离孤独|绝对真实/.test(source)) add(scores, "WOUND", 2);
  }

  add(scores, dimensionOrder[(sectionId + index) % dimensionOrder.length], 0.45);
  return scores;
}

function option(sectionId: number, text: string, index: number): QuestionOption {
  return { text, scores: inferScores(sectionId, text, index) };
}

function q(
  id: number,
  sectionId: number,
  type: QuestionType,
  text: string,
  options: string[] = [],
  flags: Pick<Question, "literarySafe" | "adultOnly"> = {},
): Question {
  return {
    id,
    sectionId,
    section: sectionNames[sectionId],
    type,
    text,
    options: type === "text" ? undefined : options.map((item, index) => option(sectionId, item, index)),
    ...flags,
  };
}

export const questions: Question[] = [
  q(1, 1, "single", "TA在作品或互动中的主要功能是？", [
    "主角/核心人物",
    "重要配角",
    "可互动/可攻略角色",
    "反派/对立角色",
    "引导者/守护者",
    "隐藏核心人物",
  ]),
  q(2, 1, "multi", "你希望TA可以承载哪些关系类型？", [
    "爱情",
    "亲情",
    "友情",
    "师徒/引导",
    "竞争/宿敌",
    "同伴/战友",
    "救赎/被救赎",
    "支配/依赖",
    "陌生人到重要之人",
  ]),
  q(3, 1, "single", "TA与主角/用户的初始距离更接近？", [
    "完全陌生",
    "普通熟人",
    "天然亲近",
    "彼此戒备",
    "立场对立",
    "旧识重逢",
    "命运绑定",
  ]),
  q(4, 1, "single", "TA给人的第一印象是？", [
    "温和可靠",
    "明亮直接",
    "冷淡疏离",
    "危险迷人",
    "神秘难懂",
    "强势压迫",
    "脆弱破碎",
    "普通但耐看",
  ]),
  q(5, 1, "multi", "你最想保留的角色吸引点是？", [
    "只对特定对象特殊",
    "强烈反差",
    "克制隐忍",
    "成长感",
    "破碎感",
    "安全感",
    "危险感",
    "陪伴感",
    "宿命感",
    "真实感",
  ]),
  q(6, 1, "text", "请用3-5个关键词概括你想要的TA。"),

  q(7, 2, "single", "TA的内在底色更偏向？", [
    "温柔",
    "孤独",
    "执念",
    "愧疚",
    "骄傲",
    "悲悯",
    "空洞",
    "不甘",
    "混乱",
    "清醒",
  ]),
  q(8, 2, "single", "TA最核心的缺口是什么？", [
    "缺爱",
    "缺安全感",
    "缺自由",
    "缺认同",
    "缺归属",
    "缺真实自我",
    "缺被理解",
    "缺选择权",
  ]),
  q(9, 2, "multi", "TA最害怕失去什么？", [
    "重要之人",
    "尊严",
    "控制权",
    "自由",
    "信念",
    "家庭/归属",
    "记忆",
    "自我",
    "未来",
    "被爱的资格",
  ]),
  q(10, 2, "single", "TA最深层的欲望是？", [
    "被爱",
    "被看见",
    "被原谅",
    "获得自由",
    "证明自己",
    "掌控命运",
    "守住某人/某物",
    "毁掉旧秩序",
    "找到真实自我",
  ]),
  q(11, 2, "single", "TA面对痛苦时通常会？", [
    "忍耐",
    "逃避",
    "反击",
    "自嘲",
    "沉默",
    "伪装无事",
    "向外求助",
    "把痛苦转化为目标",
  ]),
  q(12, 2, "text", "TA心底最不愿承认的一件事是什么？"),
  q(13, 2, "text", "TA最渴望但不敢主动索要的东西是什么？"),

  q(14, 3, "single", "TA的外在人格更像？", [
    "温和有礼",
    "冷淡克制",
    "活泼热烈",
    "玩世不恭",
    "强势掌控",
    "慵懒随性",
    "优雅疏离",
    "锋利难亲近",
  ]),
  q(15, 3, "single", "TA的真实内在人格更像？", [
    "敏感柔软",
    "偏执脆弱",
    "清醒孤独",
    "天真执拗",
    "疲惫厌世",
    "热烈真诚",
    "冷酷理性",
    "混乱矛盾",
  ]),
  q(16, 3, "multi", "TA最明显的优点有哪些？", [
    "可靠",
    "聪明",
    "温柔",
    "忠诚",
    "勇敢",
    "体贴",
    "坚韧",
    "有原则",
    "观察力强",
    "行动力强",
    "情绪稳定",
  ]),
  q(17, 3, "multi", "TA最明显的缺点有哪些？", [
    "控制欲强",
    "逃避沟通",
    "过度自我牺牲",
    "口是心非",
    "偏执",
    "傲慢",
    "冷漠",
    "不信任他人",
    "过度保护",
    "情绪压抑",
    "冲动",
  ]),
  q(18, 3, "single", "TA最主要的内在矛盾是？", [
    "想靠近却害怕伤害对方",
    "想掌控却渴望被拯救",
    "想自由却被责任束缚",
    "想被爱却不相信爱",
    "想做好人却背负污点",
    "想放下过去却无法原谅自己",
    "想真实却习惯伪装",
  ]),
  q(19, 3, "text", "TA身上最迷人的反差是什么？"),
  q(20, 3, "text", "别人最容易误解TA为什么样的人？TA真正又是什么样的人？"),

  q(21, 4, "single", "TA做选择时最优先考虑什么？", [
    "重要之人",
    "原则",
    "利益",
    "责任",
    "自由",
    "真相",
    "复仇",
    "大局",
    "自我保护",
  ]),
  q(22, 4, "single", "TA遇到冲突时通常会？", [
    "冷静谈判",
    "直接对抗",
    "设局反制",
    "沉默忍耐",
    "先退后进",
    "求助他人",
    "切断关系",
    "表面温和实则狠绝",
  ]),
  q(23, 4, "multi", "TA的道德边界是？", [
    "不伤害无辜",
    "不背叛重要之人",
    "不违背承诺",
    "可以欺骗但不伤害",
    "可以为了目的牺牲少数",
    "原则会因感情动摇",
    "几乎没有稳定边界",
    "会随成长改变",
  ]),
  q(24, 4, "single", "TA最不能容忍什么？", [
    "背叛",
    "欺骗",
    "软弱",
    "失控",
    "不公",
    "被怜悯",
    "重要之人受伤",
    "被否定存在价值",
  ]),
  q(25, 4, "single", "TA的行动节奏更接近？", [
    "稳定可靠",
    "迅速果断",
    "谨慎周密",
    "冲动热烈",
    "慵懒松弛",
    "难以预测",
    "表面慢热但关键时刻很快",
  ]),
  q(26, 4, "text", "TA绝不会做的一件事是什么？为什么？"),
  q(27, 4, "text", "当TA被逼到极限时，会做出什么和平时完全不同的事？"),

  q(28, 5, "single", "TA建立亲密关系或重要关系时更像？", [
    "主动靠近",
    "温柔陪伴",
    "默默守护",
    "试探拉扯",
    "强势介入",
    "逃避否认",
    "嘴硬但行动明显",
    "慢慢信任",
  ]),
  q(29, 5, "single", "TA的依恋/连接模式更接近？", [
    "安全型",
    "焦虑型",
    "回避型",
    "恐惧回避型",
    "表面安全，内里不安",
    "因对象不同而变化",
  ]),
  q(30, 5, "multi", "TA表达在意的方式是？", [
    "陪伴",
    "保护",
    "赠予物品/资源",
    "言语肯定",
    "身体接近",
    "解决问题",
    "记住细节",
    "为对方改变",
    "给对方自由",
    "共同承担",
  ]),
  q(31, 5, "single", "TA在关系中的危险点是？", [
    "太会忍",
    "太会控制",
    "太会逃",
    "太会伪装",
    "太自卑",
    "太理性",
    "太不顾自己",
    "太容易依赖",
  ]),
  q(32, 5, "multi", "你希望TA与主角/用户之间的关系张力包含？", [
    "彼此救赎",
    "强强博弈",
    "细水长流",
    "禁忌拉扯",
    "命运重逢",
    "陪伴成长",
    "敌对转信任",
    "家人般羁绊",
    "共同守秘",
    "互相亏欠",
  ]),
  q(33, 5, "text", "主角/用户身上哪一点最能撼动TA？"),
  q(34, 5, "text", "TA最想对重要之人说，却始终说不出口的一句话是什么？"),

  q(35, 6, "single", "TA的出身更适合？", [
    "名门/权力中心",
    "普通家庭",
    "贫寒底层",
    "孤儿/被收养",
    "组织/机构培养",
    "流浪/边缘地带",
    "非人/异族/特殊存在",
    "身份不明",
  ]),
  q(36, 6, "single", "TA的成长环境是？", [
    "被爱包围",
    "严苛压抑",
    "动荡危险",
    "孤独封闭",
    "充满竞争",
    "虚假完美",
    "被利用操控",
    "看似普通但暗藏裂痕",
  ]),
  q(37, 6, "multi", "TA过去可能经历过什么？", [
    "背叛",
    "失去重要之人",
    "被抛弃",
    "被误解",
    "犯下错误",
    "被迫承担责任",
    "身份秘密",
    "失败创伤",
    "目睹灾难",
    "被拯救/拯救他人",
  ]),
  q(38, 6, "single", "TA身上最适合存在的秘密类型是？", [
    "血统/身份秘密",
    "罪行/过错秘密",
    "能力秘密",
    "感情秘密",
    "阵营秘密",
    "记忆秘密",
    "身体/灵魂秘密",
    "没有秘密",
  ]),
  q(39, 6, "multi", "适合TA的外在关键词是？", [
    "清冷",
    "明艳",
    "锋利",
    "温润",
    "病弱",
    "野性",
    "禁欲",
    "华贵",
    "少年感",
    "成熟感",
    "普通感",
    "异质感",
  ]),
  q(40, 6, "single", "TA的说话风格更接近？", [
    "温柔耐心",
    "简洁冷淡",
    "轻佻调侃",
    "优雅含蓄",
    "直白热烈",
    "毒舌锋利",
    "慢条斯理",
    "沉默寡言",
  ]),
  q(41, 6, "text", "TA人生中最重要的转折点是什么？"),
  q(42, 6, "text", "TA最有辨识度的外貌、习惯、气味、物品或象征符号是什么？"),

  q(43, 7, "single", "TA的成长方向最适合是？", [
    "学会信任",
    "学会放手",
    "学会爱自己",
    "学会承担",
    "学会反抗命运",
    "学会表达情感",
    "学会原谅",
    "学会承认真实欲望",
  ]),
  q(44, 7, "text", "TA最终需要战胜的不是外部敌人，而是什么？"),
  q(45, 7, "text", "TA被重要关系改变后，最明显的变化是什么？"),
  q(46, 7, "text", "请写一句能概括TA角色主题的话。"),
  q(47, 7, "text", "请写一句TA可能会说的台词。"),
  q(48, 7, "text", "如果只能留下一个关键词作为TA的核心，那是什么？"),

  q(49, 8, "single", "成人亲密/性爱设定在TA人物档案中的重要程度是？", [
    "几乎不重要",
    "作为少量补充",
    "能体现亲密关系",
    "能体现人物核心矛盾",
    "是角色张力的重要组成",
    "是剧情推动关键",
  ], { literarySafe: true }),
  q(50, 8, "single", "TA在性欲与亲密欲望上的外在表现更接近？", [
    "克制隐忍",
    "热烈直白",
    "试探挑衅",
    "被动唤醒",
    "掌控主导",
    "服从依附",
    "冷静仪式化",
    "混乱失控",
  ], { adultOnly: true }),
  q(51, 8, "multi", "TA的性爱行为核心动机可能是？", [
    "确认自己被爱",
    "占有/标记重要之人",
    "安抚对方或被安抚",
    "掌控局面",
    "体验失控",
    "服从/交出自我",
    "惩罚/赎罪",
    "挑衅/征服",
    "逃避现实",
    "表达信任",
  ], { adultOnly: true }),
  q(52, 8, "single", "TA对主动权的偏好是？", [
    "明确主导",
    "倾向主导",
    "互相轮换",
    "倾向被引导",
    "明确服从",
    "随情境切换",
    "表面主导但内里渴望被掌控",
  ], { adultOnly: true }),
  q(53, 8, "multi", "适合TA的权力关系/性张力类别是？", [
    "温柔主导",
    "严厉支配",
    "猎人与猎物",
    "教导/调教",
    "主仆/主人",
    "惩罚与奖励",
    "禁忌身份差",
    "强制/非自愿幻想",
    "羞辱/贬低",
    "崇拜/献祭",
  ], { adultOnly: true }),
  q(54, 8, "single", "TA对SM/BDSM元素的倾向是？", [
    "完全不需要",
    "轻度氛围即可",
    "规则与仪式感",
    "束缚/限制行动",
    "疼痛与忍耐",
    "精神控制与臣服",
    "羞辱与惩罚",
    "黑暗幻想但现实克制",
  ], { adultOnly: true }),
  q(55, 8, "multi", "TA偏好的情绪强度可能包含？", [
    "温柔安全",
    "暧昧试探",
    "紧张压迫",
    "羞耻暴露",
    "嫉妒占有",
    "愤怒拉扯",
    "崩溃依赖",
    "狂热沉溺",
    "危险越界",
    "事后安抚",
  ], { adultOnly: true }),
  q(56, 8, "single", "TA在亲密中最需要的确认是？", [
    "我被选择",
    "我被需要",
    "我可以掌控",
    "我可以失控",
    "我不会被抛弃",
    "我可以被原谅",
    "我值得被欲望对待",
    "我仍然拥有自由",
  ], { literarySafe: true }),
  q(57, 8, "multi", "TA可能偏好的感官/氛围类别是？", [
    "视觉凝视",
    "声音/语气",
    "触碰与贴近",
    "气味与体温",
    "衣物/饰品/制服",
    "黑暗或封闭空间",
    "公开边缘感",
    "仪式化场景",
    "疼痛刺激",
    "命令语言",
  ], { adultOnly: true }),
  q(58, 8, "single", "TA对羞耻、暴露或羞辱元素的接受方式更接近？", [
    "完全排斥",
    "只接受轻微调侃",
    "接受被看穿/被揭露",
    "接受语言羞辱",
    "接受地位羞辱",
    "接受身体/欲望羞耻",
    "偏好反向羞辱对方",
    "只作为黑暗幻想存在",
  ], { adultOnly: true }),
  q(59, 8, "single", "TA对强制、胁迫、失控等黑暗幻想元素的适配方式是？", [
    "不适配",
    "只适合心理拉扯",
    "适合假性强制/角色扮演",
    "适合权力压迫氛围",
    "适合剧情中的危险越界",
    "适合强烈的非自愿幻想",
    "适合施加强制",
    "适合承受强制",
  ], { adultOnly: true }),
  q(60, 8, "multi", "TA在亲密关系里的边界与禁区需要关注什么？", [
    "不能触碰过去创伤",
    "不能被欺骗",
    "不能被抛弃式冷落",
    "不能公开羞辱",
    "不能失去选择权",
    "不能被完全控制",
    "不能被当成替代品",
    "不能被怜悯",
    "需要明确安全词/停止机制",
    "边界会随信任改变",
  ], { literarySafe: true }),
  q(61, 8, "single", "TA在事后状态中最可能表现为？", [
    "温柔照顾",
    "沉默抽离",
    "羞耻回避",
    "黏人依赖",
    "冷静整理",
    "占有欲加重",
    "情绪崩塌",
    "需要被确认",
    "假装无事",
  ], { adultOnly: true }),
  q(62, 8, "multi", "TA的性偏好与人物底色之间的关系可能是？", [
    "弥补缺爱",
    "复现创伤",
    "证明价值",
    "释放压抑",
    "惩罚自己",
    "惩罚他人",
    "确认权力",
    "学习信任",
    "逃离孤独",
    "追求绝对真实",
  ], { adultOnly: true }),
  q(63, 8, "text", "TA在性爱/亲密行为中最不能被触碰的底线是什么？", [], { adultOnly: true }),
  q(64, 8, "text", "TA最隐秘、最难说出口的欲望是什么？它为什么难以启齿？", [], { adultOnly: true }),
  q(65, 8, "text", "TA在极度亲密或极度失控后，人物关系会发生什么变化？", [], { adultOnly: true }),
  q(66, 8, "text", "如果用一句话概括TA的性爱行为核心，那句话是什么？", [], { adultOnly: true }),
];

export function getVisibleQuestions(ageBand: AgeBand) {
  return questions.filter((question) => {
    if (question.sectionId !== 8) return true;
    if (ageBand === "adult") return true;
    if (ageBand === "sixteen") return Boolean(question.literarySafe);
    return false;
  });
}

export function getAgeModeLabel(ageBand: AgeBand) {
  if (ageBand === "adult") return "18+ 成人档案";
  if (ageBand === "sixteen") return "16-17 文学亲密分析";
  if (ageBand === "under16") return "16岁以下，跳过亲密章";
  return "未确认年龄，跳过亲密章";
}

export function isAnswered(question: Question, value: AnswerValue) {
  if (question.type === "text") return typeof value === "string" && value.trim().length > 0;
  if (question.type === "multi") return Array.isArray(value) && value.length > 0;
  return typeof value === "number";
}

export function answerText(question: Question, value: AnswerValue) {
  if (question.type === "text") return String(value || "").trim();
  if (!question.options) return "";
  if (question.type === "multi") {
    return (Array.isArray(value) ? value : [])
      .map((index) => question.options?.[index]?.text)
      .filter(Boolean)
      .join("；");
  }
  return typeof value === "number" ? question.options[value]?.text || "" : "";
}

export function computeScores(answers: Answers, ageBand: AgeBand): DimensionScores {
  const raw = Object.fromEntries(dimensionOrder.map((code) => [code, 0])) as DimensionScores;
  const max = Object.fromEntries(dimensionOrder.map((code) => [code, 0])) as DimensionScores;

  getVisibleQuestions(ageBand).forEach((question) => {
    if (!question.options) return;
    dimensionOrder.forEach((code) => {
      const localMax = Math.max(0, ...question.options!.map((item) => item.scores[code] || 0));
      max[code] += localMax || 0.1;
    });

    const value = answers[question.id];
    const selected = question.type === "multi"
      ? (Array.isArray(value) ? value : [])
      : typeof value === "number"
        ? [value]
        : [];
    if (!selected.length) return;
    const divisor = question.type === "multi" ? Math.max(1, selected.length) : 1;
    selected.forEach((index) => {
      const selectedOption = question.options?.[index];
      if (!selectedOption) return;
      dimensionOrder.forEach((code) => {
        raw[code] += (selectedOption.scores[code] || 0) / divisor;
      });
    });
  });

  return Object.fromEntries(
    dimensionOrder.map((code) => {
      const ratio = max[code] ? raw[code] / max[code] : 0.35;
      const score = Math.round(Math.max(12, Math.min(96, 18 + ratio * 78)));
      return [code, score];
    }),
  ) as DimensionScores;
}

export function summarizeAnswers(answers: Answers, ageBand: AgeBand) {
  return getVisibleQuestions(ageBand)
    .filter((question) => isAnswered(question, answers[question.id]))
    .map((question) => ({
      id: question.id,
      section: question.section,
      question: question.text,
      answer: answerText(question, answers[question.id]),
    }));
}

export function topDimensions(scores: DimensionScores, limit = 4) {
  return dimensionOrder
    .map((code) => ({ code, ...dimensions[code], value: scores[code] }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

export function sectionProgress(answers: Answers, ageBand: AgeBand) {
  return Object.values(sectionNames).map((section, index) => {
    const sectionId = index + 1;
    const sectionQuestions = getVisibleQuestions(ageBand).filter((question) => question.sectionId === sectionId);
    const answered = sectionQuestions.filter((question) => isAnswered(question, answers[question.id])).length;
    return {
      sectionId,
      section,
      total: sectionQuestions.length,
      answered,
    };
  }).filter((item) => item.total > 0);
}
