"use client";

// A tiny i18n layer. The site stays mostly English for Timothy and switches
// to Chinese for Nora when she picks 中文 in the settings panel. Phrasing was
// chosen to sound warm and casual rather than literal — this is a love
// letter, not a manual.

import { useSettings } from "./store";

export type Lang = "en" | "zh";

const en = {
  // Nav
  "nav.sky": "Sky",
  "nav.whispers": "Whispers",
  "nav.today": "Today",
  "nav.stars": "Stars",
  "nav.someday": "Someday",
  "nav.play": "Play",
  "nav.capsules": "Capsules",

  // Identity gate
  "gate.who": "who's reading?",
  "gate.note": "you can switch in the corner anytime. nothing is shared with anyone else — this is just your private world.",

  // Identity badge
  "badge.youAre": "you are",
  "badge.imHint": "switch to leave a note as {them}, take her quiz, or redeem her coupons.",

  // Settings
  "settings.title": "sky settings",
  "settings.ambient.label": "background music",
  "settings.ambient.sub": "九万字, softly in the background.",
  "settings.chime.label": "soft chimes",
  "settings.chime.sub": "when a heart lands, when a capsule opens.",
  "settings.language.label": "language",
  "settings.language.sub": "english / 中文 — switches the whole site.",
  "settings.privacy": "both off by default. all of this lives only on this device.",

  // Dashboard
  "dashboard.greeting.morning": "good morning",
  "dashboard.greeting.afternoon": "good afternoon",
  "dashboard.greeting.evening": "good evening",
  "dashboard.greeting.night": "good night",
  "dashboard.greeting.lateNight": "still up",
  "dashboard.yourSkyToday": "your sky · today",
  "dashboard.partnerRightNow": "{name}, right now",
  "dashboard.asleep": "probably asleep",
  "dashboard.awake": "probably awake",
  "dashboard.reunion": "Reunion",
  "dashboard.daysToReunion": "days until you hold {name} again",
  "dashboard.dayToReunion": "day until you hold {name} again",
  "dashboard.daysSinceReunion": "days since you last held {name}",
  "dashboard.today": "today.",
  "dashboard.spaceBetween": "The space between us",
  "dashboard.kmOfEarth": "{km} km of earth — and one sky.",
  "dashboard.weHaveBeenUs": "We have been us for",
  "dashboard.daysCounting": "{n} days, and counting",
  "dashboard.monthCloser": "✦ a month closer ✦",
  "dashboard.happyAnniversary": "✦ happy anniversary ✦",
  "dashboard.todaysQuestion": "today's question",
  "dashboard.bothAnswered": "✦ both answered — read them.",
  "dashboard.waitingForPartner": "waiting for {name}.",
  "dashboard.partnerAnswered": "{name} answered. your turn.",
  "dashboard.neitherAnswered": "neither of you has answered.",
  "dashboard.growingStar": "your growing star",
  "dashboard.daysInARow": "{n} days in a row",
  "dashboard.dayInARow": "1 day in a row",
  "dashboard.totalDaysTended": "{n} total days tended.",
  "dashboard.sayHello": "say hello",
  "dashboard.timeCapsules": "time capsules",
  "dashboard.capsulesReady": "✦ {n} ready to open",
  "dashboard.capsulesSealed": "{n} sealed and waiting",
  "dashboard.capsulesEmpty": "nothing sealed yet. write one for a year from today.",
  "dashboard.coupons": "love coupons",
  "dashboard.couponsForYou": "✶ {n} for you to redeem",
  "dashboard.couponsEmpty": "no coupons waiting. issue one as a tiny gift.",
  "dashboard.whispers": "whispers",
  "dashboard.recentlyFromHer": "recently, from her",
  "dashboard.recentlyFromHim": "recently, from him",
  "dashboard.whispersEmpty": "no whispers yet. leave the first.",
  "dashboard.onThisDay": "on this day",
  "dashboard.yearsAgo": "{n} years ago",
  "dashboard.yearAgo": "a year ago",
  "dashboard.relive": "relive →",
  "dashboard.yourDashboardBelow": "your dashboard, below",

  // Mood
  "mood.title": "{name}'s mood today",
  "mood.notSetYou": "tap one — let her know how you are.",
  "mood.notSetThem": "{name} hasn't picked a mood today.",
  "mood.change": "change",
  "mood.mood.sunny": "sunny",
  "mood.mood.warm": "warm",
  "mood.mood.calm": "calm",
  "mood.mood.missing": "missing you",
  "mood.mood.tired": "tired",
  "mood.mood.cloudy": "cloudy",

  // Identity badge — extended
  "badge.tapToSwitch": "tap to switch",
  "badge.lockedHint": "{them}'s view — tap to switch",

  // Switch confirmation
  "switch.title": "Switch to {name}'s view?",
  "switch.body": "this device will sign in as {name}. you'll see her notes, set her mood, and write things in her voice — until you switch back. only do this if you're {name}, or if she said it's ok.",
  "switch.confirm": "yes, I'm {name}",
  "switch.cancel": "stay as {self}",

  // Thinking of You
  "thinking.button": "thinking of {name}",
  "thinking.hint": "say hello with one tap",
  "thinking.lastSent": "last sent {when}",

  // Common actions
  "action.send": "send",
  "action.save": "save",
  "action.cancel": "cancel",
  "action.add": "add",
  "action.remove": "remove",
  "action.close": "close",
  "action.open": "open",
  "action.edit": "edit",
  "action.delete": "delete",
  "action.start": "start",
  "action.next": "next",
  "action.back": "back",
  "action.confirm": "confirm",

  // Play — header
  "play.title": "The Playground",
  "play.subtitle": "the light-hearted half of us. tap one. start something small.",
  "play.backToLibrary": "← back to the library",
  "play.live": "live",
  "play.async": "async",

  // Play — sections
  "play.section.live.title": "Live games",
  "play.section.live.sub": "real-time when you're both online",
  "play.section.async.title": "Take your time",
  "play.section.async.sub": "play across hours or days",
  "play.section.gifts.title": "Small gifts",
  "play.section.gifts.sub": "tiny things to give and unwrap",

  // Play — status chips
  "play.status.yourTurn": "your turn",
  "play.status.theirTurn": "their turn",
  "play.status.new": "new",
  "play.status.ongoing": "ongoing",
  "play.status.live": "live",
  "play.tile.open": "open →",

  // Play — featured / back
  "play.nextUp": "next up",
  "play.allGames": "all games",
  "play.featured.cta.yourTurn": "your move →",
  "play.featured.cta.theirTurn": "see the board →",
  "play.featured.cta.fresh": "start it →",
  "play.featured.cta.inProgress": "pick it back up →",
  "play.featured.cta.idle": "open →",
  "play.featured.headline.yourTurn": "{label} — your move is waiting.",
  "play.featured.headline.theirTurn": "{label} — they're thinking.",
  "play.featured.headline.fresh": "{label} — something new is ready.",
  "play.featured.headline.inProgress": "{label} — pick up where you left off.",
  "play.featured.headline.idle": "try {label}.",

  // Play — games
  "play.game.skypainter.title": "Sky Painter",
  "play.game.skypainter.tag": "one draws, one guesses",
  "play.game.skypainter.desc": "90 seconds, no words allowed on the canvas.",
  "play.game.connect.title": "Constellation Connect",
  "play.game.connect.tag": "four stars in a row",
  "play.game.connect.desc": "drop stars into the sky. live or async.",
  "play.game.tictactoe.title": "Tic-tac-toe",
  "play.game.tictactoe.tag": "the classic, live",
  "play.game.tictactoe.desc": "three in a row. faster than it sounds.",
  "play.game.starminer.title": "Star Miner",
  "play.game.starminer.tag": "drop the claw, steal the sky",
  "play.game.starminer.desc": "grab stars and gems. spend coins on speed — or on sabotage.",
  "play.game.twotruths.title": "Two Truths and a Star",
  "play.game.twotruths.tag": "spot the lie",
  "play.game.twotruths.desc": "three statements. one is a small lie.",
  "play.game.quiz.title": "How Well Do You Know Me",
  "play.game.quiz.tag": "questions only you can answer",
  "play.game.quiz.desc": "each writes about themselves. the other guesses.",
  "play.game.daily.title": "Today's Question",
  "play.game.daily.tag": "one a day, between us",
  "play.game.daily.desc": "answer the question of the day. unlocks when you both do.",
  "play.game.jar.title": "The Date Jar",
  "play.game.jar.tag": "spin the sky",
  "play.game.jar.desc": "a random date idea, picked from your jar.",
  "play.game.coupons.title": "Love Coupons",
  "play.game.coupons.tag": "promises you can cash in",
  "play.game.coupons.desc": "issue, send, redeem. small generosities.",
  "play.game.scratch.title": "Scratch Cards",
  "play.game.scratch.tag": "a surprise under foil",
  "play.game.scratch.desc": "tap-and-scratch to reveal a small compliment.",
};

type Dict = typeof en;

const zh: Dict = {
  // Nav
  "nav.sky": "星空",
  "nav.whispers": "悄悄话",
  "nav.today": "今日",
  "nav.stars": "星图",
  "nav.someday": "将来",
  "nav.play": "玩耍",
  "nav.capsules": "时光胶囊",

  // Identity gate
  "gate.who": "是谁在读呢？",
  "gate.note": "你随时可以在角落切换身份。这里只属于我们两个人,不会有别人看见。",

  // Identity badge
  "badge.youAre": "现在是",
  "badge.imHint": "切换成{them},就可以以她的身份留言、答她的小测,或者去兑换她送的小券。",

  // Settings
  "settings.title": "天空设置",
  "settings.ambient.label": "背景音乐",
  "settings.ambient.sub": "《九万字》，轻轻在背景里播放。",
  "settings.chime.label": "轻柔的提示音",
  "settings.chime.sub": "送出爱心、打开胶囊时的小铃声。",
  "settings.language.label": "语言",
  "settings.language.sub": "English / 中文 — 切换整个网站。",
  "settings.privacy": "默认都关着。所有设置只保存在这台设备上。",

  // Dashboard
  "dashboard.greeting.morning": "早安",
  "dashboard.greeting.afternoon": "下午好",
  "dashboard.greeting.evening": "晚上好",
  "dashboard.greeting.night": "晚安",
  "dashboard.greeting.lateNight": "还没睡呀",
  "dashboard.yourSkyToday": "你的天空 · 今天",
  "dashboard.partnerRightNow": "{name},此时此刻",
  "dashboard.asleep": "应该在睡觉",
  "dashboard.awake": "应该醒着",
  "dashboard.reunion": "再见面",
  "dashboard.daysToReunion": "天后,就能再抱抱{name}",
  "dashboard.dayToReunion": "天后,就能再抱抱{name}",
  "dashboard.daysSinceReunion": "天前你最后一次抱着{name}",
  "dashboard.today": "就是今天。",
  "dashboard.spaceBetween": "我们之间的距离",
  "dashboard.kmOfEarth": "{km} 公里的大地 — 同一片天空。",
  "dashboard.weHaveBeenUs": "我们在一起已经",
  "dashboard.daysCounting": "{n} 天了,还在继续",
  "dashboard.monthCloser": "✦ 又近了一个月 ✦",
  "dashboard.happyAnniversary": "✦ 周年快乐 ✦",
  "dashboard.todaysQuestion": "今天的小问题",
  "dashboard.bothAnswered": "✦ 你俩都答了 — 去看看。",
  "dashboard.waitingForPartner": "等{name}回答中。",
  "dashboard.partnerAnswered": "{name}已经答了。轮到你了。",
  "dashboard.neitherAnswered": "都还没人答呢。",
  "dashboard.growingStar": "你的小星星",
  "dashboard.daysInARow": "连续 {n} 天",
  "dashboard.dayInARow": "第 1 天",
  "dashboard.totalDaysTended": "累计照顾了 {n} 天。",
  "dashboard.sayHello": "打个招呼吧",
  "dashboard.timeCapsules": "时光胶囊",
  "dashboard.capsulesReady": "✦ {n} 个等你打开",
  "dashboard.capsulesSealed": "{n} 个封存中,等着到期",
  "dashboard.capsulesEmpty": "还什么都没封存。写一个,留给一年后吧。",
  "dashboard.coupons": "爱的兑换券",
  "dashboard.couponsForYou": "✶ {n} 张待你兑现",
  "dashboard.couponsEmpty": "暂时没有兑换券。送一张吧,小小的心意。",
  "dashboard.whispers": "悄悄话",
  "dashboard.recentlyFromHer": "最近,她写的",
  "dashboard.recentlyFromHim": "最近,他写的",
  "dashboard.whispersEmpty": "还没有悄悄话。第一个总是最难写的。",
  "dashboard.onThisDay": "这一天,从前",
  "dashboard.yearsAgo": "{n} 年前",
  "dashboard.yearAgo": "一年前",
  "dashboard.relive": "回去看看 →",
  "dashboard.yourDashboardBelow": "你的星空仪表盘,往下滑",

  // Mood
  "mood.title": "{name}今天的心情",
  "mood.notSetYou": "点一个 — 让她知道你今天怎么样。",
  "mood.notSetThem": "{name}今天还没选心情。",
  "mood.change": "改一下",
  "mood.mood.sunny": "晴朗",
  "mood.mood.warm": "暖暖的",
  "mood.mood.calm": "平静",
  "mood.mood.missing": "想你",
  "mood.mood.tired": "累了",
  "mood.mood.cloudy": "阴沉",

  // Identity badge — extended
  "badge.tapToSwitch": "点一下切换",
  "badge.lockedHint": "{them}的视角 — 点一下切换",

  // Switch confirmation
  "switch.title": "切换到{name}的视角?",
  "switch.body": "这台设备会以{name}的身份登录 — 你会看到她的悄悄话、改她的心情、以她的口吻写东西 — 直到你切换回来。只有当你就是{name},或者她同意了,才这么做。",
  "switch.confirm": "我就是{name}",
  "switch.cancel": "我还是{self}",

  // Thinking of You
  "thinking.button": "想{name}了",
  "thinking.hint": "一下就够 — 让她知道",
  "thinking.lastSent": "上一次 {when}",

  // Common actions
  "action.send": "送出",
  "action.save": "保存",
  "action.cancel": "取消",
  "action.add": "添加",
  "action.remove": "删除",
  "action.close": "关闭",
  "action.open": "打开",
  "action.edit": "修改",
  "action.delete": "删除",
  "action.start": "开始",
  "action.next": "下一个",
  "action.back": "返回",
  "action.confirm": "确认",

  // Play — header
  "play.title": "游戏室",
  "play.subtitle": "我们俏皮的一面。点一个,开始一点点小事。",
  "play.backToLibrary": "← 回到游戏架",
  "play.live": "实时",
  "play.async": "异步",

  // Play — sections
  "play.section.live.title": "实时对战",
  "play.section.live.sub": "你俩都在线时一起玩",
  "play.section.async.title": "慢慢来",
  "play.section.async.sub": "可以隔几小时,甚至隔几天",
  "play.section.gifts.title": "小礼物",
  "play.section.gifts.sub": "送出去和拆开来的小心意",

  // Play — status chips
  "play.status.yourTurn": "轮到你了",
  "play.status.theirTurn": "等对方",
  "play.status.new": "新的",
  "play.status.ongoing": "进行中",
  "play.status.live": "实时",
  "play.tile.open": "进去 →",

  // Play — featured / back
  "play.nextUp": "下一个",
  "play.allGames": "全部游戏",
  "play.featured.cta.yourTurn": "走你 →",
  "play.featured.cta.theirTurn": "看看棋盘 →",
  "play.featured.cta.fresh": "开局 →",
  "play.featured.cta.inProgress": "继续 →",
  "play.featured.cta.idle": "进去 →",
  "play.featured.headline.yourTurn": "{label} — 等你出招。",
  "play.featured.headline.theirTurn": "{label} — 对方在想。",
  "play.featured.headline.fresh": "{label} — 有新的可以玩。",
  "play.featured.headline.inProgress": "{label} — 继续上次没打完的。",
  "play.featured.headline.idle": "来一局 {label}。",

  // Play — games
  "play.game.skypainter.title": "天空画家",
  "play.game.skypainter.tag": "一个画,一个猜",
  "play.game.skypainter.desc": "九十秒,画布上不能写字。",
  "play.game.connect.title": "连星",
  "play.game.connect.tag": "四颗星连成线",
  "play.game.connect.desc": "把星星掉进天空。可实时,也可异步。",
  "play.game.tictactoe.title": "井字棋",
  "play.game.tictactoe.tag": "经典,实时对战",
  "play.game.tictactoe.desc": "三连成线。比你想的要快。",
  "play.game.starminer.title": "星矿工",
  "play.game.starminer.tag": "放下抓钩,把天偷走",
  "play.game.starminer.desc": "抓星星和宝石。攒下金币加速自己 — 或者使坏。",
  "play.game.twotruths.title": "两真一假",
  "play.game.twotruths.tag": "找出那个谎",
  "play.game.twotruths.desc": "三句话,其中一句是小小的假话。",
  "play.game.quiz.title": "你有多了解我",
  "play.game.quiz.tag": "只有你才答得对的问题",
  "play.game.quiz.desc": "各自写关于自己的题,让对方猜。",
  "play.game.daily.title": "今日一问",
  "play.game.daily.tag": "我俩之间,一日一问",
  "play.game.daily.desc": "回答今天的小问题。两人都答完才会一起亮起来。",
  "play.game.jar.title": "约会摇签罐",
  "play.game.jar.tag": "转一转,看今晚做什么",
  "play.game.jar.desc": "随机抽一个约会主意。",
  "play.game.coupons.title": "爱的兑换券",
  "play.game.coupons.tag": "你可以兑现的小约定",
  "play.game.coupons.desc": "送出、接收、兑现 — 小小的慷慨。",
  "play.game.scratch.title": "刮刮卡",
  "play.game.scratch.tag": "锡纸下藏着小惊喜",
  "play.game.scratch.desc": "刮一刮,揭开一句小赞美。",
};

type Key = keyof Dict;

// Format with {placeholders}.
function fmt(s: string, vars?: Record<string, string | number>): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

export function useT() {
  const settings = useSettings();
  const lang: Lang = settings.language ?? "en";
  const dict = lang === "zh" ? zh : en;
  return (key: Key, vars?: Record<string, string | number>) =>
    fmt(dict[key] ?? en[key] ?? String(key), vars);
}

export function useLang(): Lang {
  const s = useSettings();
  return s.language ?? "en";
}
