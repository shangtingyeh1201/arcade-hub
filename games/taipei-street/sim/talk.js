import { clamp } from '../../taipei-commute/map/geom.js';
import { JOBS } from '../config.js';

/**
 * 路人的個性、情緒與對話。純邏輯，不碰畫面。
 * 情緒三軸 anger / fear / joy 介於 0～1，會隨時間回到平靜；grudge 記得玩家傷害過他幾次。
 */
export const TRAITS = {
  friendly: { name: '熱心', temper: 0.6, nerve: 0.5, talk: 4 },
  grumpy: { name: '暴躁', temper: 1.5, nerve: 0.9, talk: 2 },
  busy: { name: '趕時間', temper: 1, nerve: 0.7, talk: 1 },
  shy: { name: '害羞', temper: 0.5, nerve: 1.5, talk: 2 },
  chatty: { name: '愛聊天', temper: 0.8, nerve: 0.8, talk: 6 },
  tough: { name: '海派', temper: 1.3, nerve: 0.35, talk: 3 }
};
const TRAIT_LIST = Object.keys(TRAITS);
export const pickTrait = (r) => TRAIT_LIST[Math.floor(r * TRAIT_LIST.length)];

const LINES = {
  greet: {
    friendly: ['你好啊！有什麼需要幫忙的嗎？', '嗨～今天天氣不錯吼', '哈囉，要問路嗎？'],
    grumpy: ['幹嘛？有事快說。', '你誰啊？', '有什麼事？'],
    busy: ['不好意思我在趕時間…', '快快快，什麼事？', '我等一下要開會，長話短說'],
    shy: ['呃…你、你好…', '有…有什麼事嗎？', '嗯？'],
    chatty: ['欸你好你好！你也住這附近嗎？', '哎呀難得有人找我聊天！', '嗨！你知道這附近哪家便當最好吃嗎？'],
    tough: ['少年仔，有什麼事？', '嗯？找我喔？', '講。']
  },
  chat: {
    friendly: ['這附近的豆漿店很推，早上要排隊喔', '下午常常會下雷陣雨，記得帶傘', '騎車小心，這邊路口很多三寶'],
    grumpy: ['這條路整天在挖，煩死了', '房租又漲了，你說氣不氣', '機車亂停，人行道都不能走'],
    busy: ['我真的要遲到了，改天聊！', '捷運又擠又慢，唉', '老闆一直傳訊息來…'],
    shy: ['我…我比較喜歡待在家裡', '那家珍奶…很好喝', '嗯…天氣還不錯'],
    chatty: ['我跟你說，我昨天在夜市排了一個小時的胡椒餅！', '你有沒有覺得最近外送員變好多？我姪子也在跑', '以前這裡都是稻田你知道嗎？現在一坪要一百多萬！', '欸 101 跨年煙火你有去看嗎？人超多的'],
    tough: ['這一帶我很熟，有事報我名字', '以前我也是騎車很快的，後來收心了', '做人要有義氣啦']
  },
  praise: {
    friendly: ['哈哈謝謝！你人也很好', '被稱讚好開心～'],
    grumpy: ['…哼，算你有眼光', '少來這套'],
    busy: ['謝啦，先走囉！', '喔謝謝，掰！'],
    shy: ['欸…沒、沒有啦…', '謝、謝謝…'],
    chatty: ['真的嗎！我跟你說這件衣服是在五分埔買的！', '哎唷你嘴巴真甜'],
    tough: ['不錯，有禮貌', '哈，我喜歡你']
  },
  taunt: {
    friendly: ['欸…你今天心情不好嗎？', '我沒惹你吧？'],
    grumpy: ['你說什麼？再說一次看看！', '找麻煩是不是？'],
    busy: ['無聊，我要走了', '我沒空理你'],
    shy: ['…對不起', '我、我先走了…'],
    chatty: ['哇，好沒禮貌喔', '你這樣講話會沒朋友喔'],
    tough: ['少年仔，講話客氣一點', '你很勇喔？']
  },
  angryGreet: ['還敢來跟我講話？', '走開啦！', '你給我說清楚！'],
  hitGreet: ['還敢來跟我講話？', '就是你！剛剛撞我的那個！', '你給我說清楚！'],
  scaredGreet: ['不要過來！', '你、你想幹嘛？', '救命啊——'],
  bump: {
    friendly: ['唉唷，小心喔', '沒關係沒關係'],
    grumpy: ['走路不看路喔？', '撞到人不會說對不起？', '眼睛長在哪裡？'],
    busy: ['借過借過！', '我在趕時間啦'],
    shy: ['啊…對不起', '…'],
    chatty: ['哎呀！差點跌倒', '欸你走好快喔'],
    tough: ['少年仔，撞到人喔？', '你很急嗎？']
  },
  horn: {
    friendly: ['嚇我一跳！', '好啦好啦我讓你'],
    grumpy: ['按什麼喇叭！', '叭三小啦！', '吵死了！'],
    busy: ['好啦好啦！', '我在走了啦'],
    shy: ['啊！', '對、對不起'],
    chatty: ['哇嚇死我', '你很趕喔？'],
    tough: ['叭我？你下來啊', '再按一次試試看']
  },
  hitAngry: ['你給我站住！', '我要報警！', '撞了人還想跑？', '車牌我記下來了！'],
  hitAngryCar: ['下車！給我下車！', '撞了人還想跑？', '車牌我記下來了！', '我要報警！'],
  chaseAngry: ['你給我站住！', '你剛剛說什麼？', '有種再說一次！', '嘴巴放乾淨一點！', '不要走啊你！'],
  hitScared: ['不要再撞我了！', '救命啊！', '好可怕…'],
  hitShaken: ['還好…還好沒事', '我的腳…', '差一點就完了'],
  witness: ['天啊！', '有人被撞了！', '快叫救護車！', '那台車撞人了！', '夭壽喔！'],
  witnessDead: ['撞死人了！', '他…他沒有呼吸了', '快叫救護車！', '出人命了！'],
  helpDead: ['醒醒啊！', '撐住，救護車快到了！', '他沒有反應…'],
  crash: ['哇，撞車了！', '好大一聲…', '有沒有人受傷？', '又是三寶'],
  driver: ['你會不會開車啊！', '我的車！', '下車看一下啦！', '我有行車紀錄器喔！', '保險桿掉了啦！'],
  driverHit: ['他自己衝出來的！', '我沒看到人啊！', '你走路不看車的嗎！', '完蛋了…'],
  driverOut: ['我的車啦！你賠我！', '你給我下來！', '你怎麼開車的！', '我新車欸！'],
  fight: ['來啊！怕你喔！', '你敢打我？', '找死喔！', '今天不揍你我不姓陳！', '好膽麥走！'],
  join: ['欺負人喔？', '算我一個！', '太過分了你！'],
  fightFlee: ['救命啊！打人喔！', '不要打我！', '我要報警！', '瘋子啊！'],
  fightSeen: ['打架了打架了！', '不要打了啦！', '快報警！', '哇靠，好兇', '有話好好說啦'],
  tossCar: ['誰丟的！', '敢砸我的車？', '欸！我有行車紀錄器喔！'],
  film: ['我有錄到喔！', '上爆料公社啦', '車牌拍到了！'],
  help: ['你還好嗎？', '不要亂動，我叫救護車', '有沒有怎樣？'],
  stare: ['看三小？', '你看什麼看？', '有事嗎？', '嗨'],
  forgive: ['好啦，下次小心一點', '算了算了', '知道錯就好'],
  refuse: ['道歉有用要警察幹嘛？', '一句對不起就想了事？', '哼！'],
  demand: ['醫藥費你要負責！', '賠錢啦！不然我叫警察', '至少賠個醫藥費吧？'],
  paid: ['算你有良心', '好，這次就算了', '哼，下次給我小心點'],
  broke: ['沒錢？那你等著！', '騙誰啊？']
};

export const pickLine = (list, r) => {
  const a = Array.isArray(list) ? list : list;
  return a[Math.floor(r * a.length) % a.length];
};
const lineOf = (key, q, r) => {
  const set = LINES[key];
  return pickLine(Array.isArray(set) ? set : set[q.trait] || set.friendly, r);
};
export const say = (key, q, r) => lineOf(key, q, r);

/** 依情緒決定標籤 */
export function emotion(q) {
  const m = q.mood;
  if (m.fear > 0.55 && m.fear >= m.anger) return { id: 'scared', label: '害怕', color: '#8db3ff' };
  if (m.anger > 0.6) return { id: 'angry', label: '生氣', color: '#ff5a4d' };
  if (m.anger > 0.3) return { id: 'annoyed', label: '不耐煩', color: '#ff9a52' };
  if (m.joy > 0.45) return { id: 'happy', label: '開心', color: '#25d98a' };
  return { id: 'calm', label: '平靜', color: '#c5cad4' };
}

/** 稱呼：依性別與年齡 */
export function title(q) {
  const t = q.sex === 'm' ? { young: '少年仔', adult: '大哥', old: '阿伯' } : { young: '妹妹', adult: '小姐', old: '阿姨' };
  return t[q.age];
}

/** 情緒衝擊，依個性放大或縮小 */
export function feel(q, { anger = 0, fear = 0, joy = 0 }) {
  const t = TRAITS[q.trait];
  q.mood.anger = clamp(q.mood.anger + anger * t.temper, 0, 1);
  q.mood.fear = clamp(q.mood.fear + fear * t.nerve, 0, 1);
  q.mood.joy = clamp(q.mood.joy + joy - (anger + fear) * 0.5, 0, 1);
}

/** 情緒隨時間平復 */
export function calm(q, dt) {
  q.mood.anger = Math.max(0, q.mood.anger - dt * (q.grudge ? 0.012 : 0.03));
  q.mood.fear = Math.max(0, q.mood.fear - dt * 0.05);
  q.mood.joy = Math.max(0, q.mood.joy - dt * 0.01);
}

// ==================== 對話 ====================
const DIRS = ['東', '東北', '北', '西北', '西', '西南', '南', '東南'];

/** 問路：有任務指向目的地，否則指向最近的工作；回傳句子與要設定的導航點 */
function directions(city, q, r) {
  const p = city.player;
  const job = city.jobs.job;
  let to = job ? job.to : null;
  if (!to) {
    let best = Infinity;
    for (const o of city.jobs.offers) {
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < best) {
        best = d;
        to = o;
      }
    }
  }
  if (!to) return { line: '這附近我也不太熟耶，抱歉', to: null };
  const dx = to.x - q.x;
  const dy = to.y - q.y;
  const d = Math.hypot(dx, dy);
  const dir = DIRS[Math.round(((Math.atan2(dy, dx) / (Math.PI * 2)) * 8 + 8) % 8) % 8];
  const rel = wrapAngle(Math.atan2(dy, dx) - p.h);
  const hand = Math.abs(rel) < 0.6 ? '往前直走' : Math.abs(rel) > 2.5 ? '往後面走' : rel > 0 ? '往左手邊' : '往右手邊';
  const far = d < 150 ? '很近，走過去就到了' : d < 600 ? `大概 ${Math.round(d / 50) * 50} 公尺` : `有點遠喔，大概 ${(d / 1000).toFixed(1)} 公里，騎車比較快`;
  const what = job ? job.to.name : `${JOBS[to.type].title}的地方`;
  const lead = q.trait === 'grumpy' ? '…' : q.trait === 'chatty' ? '喔那個我知道！' : '';
  return { line: `${lead}${what}喔？${hand}，往${dir}方向，${far}。`, to: job ? null : { x: to.x, y: to.y } , r };
}
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** 依路人目前的情緒與記憶產生選項 */
export function options(q, city) {
  const e = emotion(q);
  const fee = fine(q);
  if (e.id === 'scared') return [{ id: 'calm', label: '冷靜，我沒有惡意' }, { id: 'bye', label: '離開' }];
  if (q.grudge || e.id === 'angry') {
    const out = [{ id: 'sorry', label: '對不起，是我的錯' }];
    if (q.grudge) out.push({ id: 'pay', label: `賠醫藥費 $${fee}`, off: city.money < fee });
    out.push({ id: 'taunt', label: '那又怎樣？' }, { id: 'bye', label: '離開' });
    return out;
  }
  return [{ id: 'chat', label: '聊聊天' }, { id: 'ask', label: '問路' }, { id: 'praise', label: '稱讚對方' }, { id: 'taunt', label: '嗆對方' }, { id: 'bye', label: '離開' }];
}
export const fine = (q) => 200 + q.grudge * 300;

/** 開始對話：回傳 { title, line, options } */
export function open(city, q, r) {
  const e = emotion(q);
  q.talks = 0;
  const line = e.id === 'scared' ? pickLine(LINES.scaredGreet, r)
    : q.grudge ? pickLine(LINES.hitGreet, r)
    : e.id === 'angry' ? pickLine(LINES.angryGreet, r)
      : lineOf('greet', q, r);
  return { line, options: options(q, city) };
}

/**
 * 選擇一個選項：回傳 { line, end, act?, money?, route? }
 * act 讓路人改變行為（flee 逃走、angry 追罵、leave 離開）
 */
export function choose(city, q, id, r) {
  const t = TRAITS[q.trait];
  q.talks = (q.talks || 0) + 1;
  const tired = q.talks >= t.talk;
  switch (id) {
    case 'chat': {
      feel(q, { joy: 0.15 });
      return { line: lineOf('chat', q, r), end: tired, act: tired ? 'leave' : null, tail: tired ? '好啦我先走囉！' : '' };
    }
    case 'ask': {
      const d = directions(city, q, r);
      feel(q, { joy: 0.05 });
      return { line: d.line, end: q.trait === 'busy', route: d.to, act: q.trait === 'busy' ? 'leave' : null };
    }
    case 'praise':
      feel(q, { joy: 0.35, anger: -0.2 });
      return { line: lineOf('praise', q, r), end: tired, act: tired ? 'leave' : null };
    case 'taunt': {
      feel(q, { anger: 0.45, fear: q.trait === 'shy' ? 0.4 : 0 });
      const e = emotion(q);
      if (e.id === 'scared' || q.trait === 'shy' || q.trait === 'busy') return { line: lineOf('taunt', q, r), end: true, act: 'flee' };
      if (e.id === 'angry' || q.trait === 'tough' || q.trait === 'grumpy') return { line: lineOf('taunt', q, r), end: true, act: 'angry' };
      return { line: lineOf('taunt', q, r), end: true, act: 'leave' };
    }
    case 'sorry': {
      // 撞過人的道歉比較難被接受
      const ok = !q.grudge ? q.mood.anger < 0.95 : q.trait === 'friendly' || q.trait === 'shy' || r < 0.25;
      if (ok) {
        q.mood.anger *= 0.3;
        if (q.grudge) q.grudge = 0;
        return { line: pickLine(LINES.forgive, r), end: true, act: 'leave' };
      }
      feel(q, { anger: 0.05 });
      return { line: `${pickLine(LINES.refuse, r)}${q.grudge ? pickLine(LINES.demand, (r * 7) % 1) : ''}`, end: false };
    }
    case 'pay': {
      const fee = fine(q);
      if (city.money < fee) return { line: pickLine(LINES.broke, r), end: true, act: 'angry' };
      q.grudge = 0;
      q.mood.anger = 0;
      feel(q, { joy: 0.2 });
      return { line: pickLine(LINES.paid, r), end: true, act: 'leave', money: -fee };
    }
    case 'calm':
      q.mood.fear *= 0.4;
      return { line: q.mood.fear > 0.4 ? '…好、好吧' : '你嚇到我了…有什麼事？', end: q.mood.fear > 0.4, act: q.mood.fear > 0.4 ? 'leave' : null };
    default:
      return { line: q.trait === 'chatty' ? '掰掰～有空再來聊！' : '掰。', end: true, act: 'leave' };
  }
}
