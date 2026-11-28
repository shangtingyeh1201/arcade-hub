import { SHOP_ITEMS } from './shop-logos.js';

export const TRIVIA_QUESTIONS = [
  // 夜市美食
  {
    category: '夜市美食',
    question: '台灣夜市經典「蚵仔煎」中，除了蚵仔與雞蛋，通常還會加入哪種青菜？',
    options: ['小白菜或茼蒿', '高麗菜絲', '花椰菜', '空心菜梗'],
    answer: '小白菜或茼蒿',
    explain: '傳統蚵仔煎會以地瓜粉漿煎香，搭配小白菜（夏季）或茼蒿（冬季）與甜辣醬。'
  },
  {
    category: '夜市美食',
    question: '起源於台中逢甲夜市的經典小吃，外皮酥脆內包糯米腸與香腸的是？',
    options: ['大腸包小腸', '棺材板', '割包', '潤餅捲'],
    answer: '大腸包小腸',
    explain: '1990 年代從台中逢甲夜市流行起來，是台灣代表性創意小吃之一。'
  },
  {
    category: '夜市美食',
    question: '台南經典小吃「棺材板」，其外殼主要使用什麼食材油炸製成？',
    options: ['厚片吐司', '酥皮濃湯皮', '糯米腸', '蔥油餅'],
    answer: '厚片吐司',
    explain: '將厚片吐司炸至金黃酥脆後挖空，填入雞肝或海鮮濃湯內餡。'
  },
  {
    category: '夜市美食',
    question: '下列哪一種小吃通常被稱為「台灣漢堡」？',
    options: ['刈包（割包）', '胡椒餅', '水煎包', '蔥抓餅'],
    answer: '刈包（割包）',
    explain: '刈包以蒸熟的麵皮夾入滷三層肉、酸菜、花生粉與香菜，外型神似漢堡。'
  },
  {
    category: '夜市美食',
    question: '喝珍珠奶茶時，台灣飲料店俗稱的「波霸」與「小珍珠」主要差異為何？',
    options: ['顆粒大小不同', '原料完全不同', '甜度不同', '顏色不同'],
    answer: '顆粒大小不同',
    explain: '波霸（大珍珠）直徑較大、口感較 Q，小珍珠（粉圓）直徑較小。'
  },
  {
    category: '夜市美食',
    question: '彰化知名的傳統美食「肉圓」，最正統的烹調方式之一是？',
    options: ['低溫油泡或清蒸', '炭火直烤', '鐵板乾煎', '川燙'],
    answer: '低溫油泡或清蒸',
    explain: '彰化肉圓多採低溫油泡使外皮 Q 彈，南部（如屏東）則流行清蒸肉圓。'
  },
  {
    category: '夜市美食',
    question: '嘉義最具代表性的庶民美食「火雞肉飯」，最常搭配哪種配料提香？',
    options: ['油蔥酥與雞油', '沙茶醬', '烏醋與蒜泥', '芝麻醬'],
    answer: '油蔥酥與雞油',
    explain: '淋上香噴噴的火雞油與炸得酥脆的紅蔥頭油蔥酥，是靈魂所在。'
  },
  {
    category: '夜市美食',
    question: '新竹最著名的傳統名產，製作過程需要強勁「九降風」吹拂乾燥的是？',
    options: ['新竹米粉與柿餅', '太陽餅', '鳳梨酥', '麻糬'],
    answer: '新竹米粉與柿餅',
    explain: '每年秋冬新竹強勁的東北季風（九降風）非常適合風乾米粉與新埔柿餅。'
  },
  // 台灣地標與地理
  {
    category: '台灣地標',
    question: '台灣本島最南端的地標燈塔位於屏東縣恆春鎮，名稱為？',
    options: ['鵝鑾鼻燈塔', '富貴角燈塔', '三貂角燈塔', '漁翁島燈塔'],
    answer: '鵝鑾鼻燈塔',
    explain: '台灣四極點燈塔：北富貴角、南鵝鑾鼻、東三貂角、西國聖港。'
  },
  {
    category: '台灣地標',
    question: '台灣第一高峰「玉山」主峰海拔高度約為多少公尺？',
    options: ['3,952 公尺', '3,422 公尺', '4,120 公尺', '3,680 公尺'],
    answer: '3,952 公尺',
    explain: '玉山主峰海拔 3,952 公尺，同時也是東北亞最高峰。'
  },
  {
    category: '台灣地標',
    question: '台北 101 大樓在 2004 年落成時曾是世界最高樓，其樓層數為？',
    options: ['地上 101 層、地下 5 層', '地上 99 層、地下 2 層', '地上 108 層、地下 3 層', '地上 101 層、地下 1 層'],
    answer: '地上 101 層、地下 5 層',
    explain: '台北 101 總高度 508 公尺，擁有著名的 660 公噸風阻尼球。'
  },
  {
    category: '台灣地標',
    question: '台灣唯一不靠海的縣市是哪一個？',
    options: ['南投縣', '嘉義縣', '苗栗縣', '彰化縣'],
    answer: '南投縣',
    explain: '南投縣位於台灣正中央，是全國唯一不臨海的內陸縣。'
  },
  {
    category: '台灣地標',
    question: '台灣面積最大的縣市是哪一個？',
    options: ['花蓮縣', '南投縣', '台東縣', '高雄市'],
    answer: '花蓮縣',
    explain: '花蓮縣面積約 4,628 平方公里，居全台各縣市之冠。'
  },
  {
    category: '台灣地標',
    question: '著名的「女王頭」奇岩地形位於新北市哪個風景區？',
    options: ['野柳地質公園', '東北角鼻頭角', '淡水漁人碼頭', '十分瀑布'],
    answer: '野柳地質公園',
    explain: '野柳地質公園以海蝕奇岩聞名，女王頭是極具代表性的蕈狀岩。'
  },
  {
    category: '台灣地標',
    question: '連結台北市士林區與中山區的著名紅色鋼拱橋，也是夜間地標的是？',
    options: ['圓山橋／中山橋（大直橋）', '關渡大橋', '西螺大橋', '跨海大橋'],
    answer: '關渡大橋',
    explain: '題示紅拱橋在台灣多處可見，關渡大橋連接新北八里與淡水/北投，為經典紅色鋼拱橋。'
  },
  {
    category: '台灣地標',
    question: '台灣最早興建的地下鐵路系統是哪一條？',
    options: ['台北捷運木柵線（文湖線）', '高雄捷運紅線', '桃園機場捷運', '台中捷運綠線'],
    answer: '台北捷運木柵線（文湖線）',
    explain: '台北捷運木柵線於 1996 年通車，為台灣第一條捷運路線。'
  },
  // 台灣冷知識與文化
  {
    category: '台灣冷知識',
    question: '台灣垃圾車行駛時播放的經典鋼琴曲目，最常見的兩首是《給愛麗絲》與？',
    options: ['少女的祈禱', '小星星', '卡農', '命運交響曲'],
    answer: '少女的祈禱',
    explain: '聽到《少女的祈禱》或《給愛麗絲》，台灣人就會反射性提著垃圾袋衝出門！'
  },
  {
    category: '台灣冷知識',
    question: '台灣便利商店密度高居世界前茅，下列哪項服務「目前台灣超商還沒有」？',
    options: ['現場考汽車駕照', '繳納水電與停車費', '寄取網購包裹', '影印與列印文件'],
    answer: '現場考汽車駕照',
    explain: '台灣超商幾乎無所不能，但考駕照還是得去監理站或駕訓班喔！'
  },
  {
    category: '台灣冷知識',
    question: '台灣人說「我去 7-11 買個東西」，口語中常把 7-ELEVEN 簡稱為？',
    options: ['小七（7-11）', '大七', '七仔店', '阿七'],
    answer: '小七（7-11）',
    explain: '「去小七買咖啡」是台灣人最日常的口語說法。'
  },
  {
    category: '台灣冷知識',
    question: '每逢農曆七月台灣民間盛大舉辦的傳統祭典活動稱為？',
    options: ['中元普渡', '元宵燈會', '端午立蛋', '冬至搓湯圓'],
    answer: '中元普渡',
    explain: '農曆七月十五中元節前後，家戶與社區會擺出供品祭拜好兄弟，基隆中元祭更是百年民俗。'
  },
  {
    category: '台灣冷知識',
    question: '台灣統一發票每兩個月開獎一次，對獎日是單月幾號？',
    options: ['25 號', '1 號', '15 號', '30 號'],
    answer: '25 號',
    explain: '每逢 1、3、5、7、9、11 月的 25 號開獎，是台灣人兩個月一次的小確幸。'
  },
  {
    category: '台灣冷知識',
    question: '台灣高鐵最高營運時速可達多少公里？',
    options: ['時速 300 公里', '時速 180 公里', '時速 450 公里', '時速 120 公里'],
    answer: '時速 300 公里',
    explain: '台灣高鐵採用日本新幹線 700T 型列車，營運最高時速為 300 公里。'
  },
  {
    category: '台灣冷知識',
    question: '台灣人聊天時常說的「母湯」，源自台語的哪個意思？',
    options: ['不可以、不要', '很好吃', '馬上來', '沒關係'],
    answer: '不可以、不要',
    explain: '台語「毋通（m̄-thang）」音譯，意思是「不可以、不行」。'
  },
  {
    category: '台灣冷知識',
    question: '台北市立動物園的人氣明星「圓仔」是什麼動物？',
    options: ['大貓熊', '台灣黑熊', '無尾熊', '水豚'],
    answer: '大貓熊',
    explain: '圓仔是 2013 年在台灣出生的第一隻大貓熊。'
  }
];

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 組成一局 12 題的混合題組（7 題知識問答 + 5 題看圖猜店家）
 */
export function buildQuizDeck() {
  const triviaPool = shuffle(TRIVIA_QUESTIONS).slice(0, 7).map((q) => ({
    kind: 'trivia',
    category: q.category,
    question: q.question,
    options: shuffle(q.options),
    answer: q.answer,
    explain: q.explain
  }));

  const shopPool = shuffle(SHOP_ITEMS).slice(0, 5).map((s) => ({
    kind: 'shop',
    category: '看圖猜店家',
    question: '請問這個招牌配色與幾何特徵屬於哪一家連鎖店？',
    shop: s,
    options: shuffle(s.options),
    answer: s.answer,
    explain: s.hint
  }));

  return shuffle([...triviaPool, ...shopPool]);
}
