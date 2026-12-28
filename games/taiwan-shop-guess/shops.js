/**
 * 店家資料。goods 前兩樣放在下層（鐵捲門一開就看得到），後三樣放上層，越後面越好認。
 * 招牌只用店面的主要顏色畫成色塊，不畫真的商標；look 沒寫的就是普通招牌，不拿來考顏色。
 * hue：招牌題的四塊招牌不能撞色，用它來分。
 */
export const GROUPS = { market: '便利商店和賣場', drink: '飲料和咖啡', fast: '速食和披薩', eat: '小吃餐廳', life: '生活用品', old: '巷口老店' };

export const SHOPS = [
  // ---------- 便利商店、賣場 ----------
  { id: 'seven', name: '7-ELEVEN', group: 'market', hue: 'stripe', goods: ['onigiri', 'coffee', 'teaegg', 'hotdog', 'slushie'], look: { base: '#fffdf6', rows: [['#fffdf6', 7.5], ['#f58a2c', 2], ['#fffdf6', 0.7], ['#1f8a4c', 2], ['#fffdf6', 0.7], ['#e0322e', 2], ['#fffdf6', 1.6]], ink: '#1f7a45', inkY: 0.25 }, hint: '綽號「小七」，思樂冰和大亨堡在這裡買', why: '1980 年在台灣開出第一批門市，現在全台灣有超過 7,000 家。' },
  { id: 'family', name: '全家便利商店', group: 'market', hue: 'greenblue', goods: ['coffee', 'teaegg', 'onigiri', 'sweetpotato', 'icecream'], look: { rows: [['#1fa05a', 2.4], ['#ffffff', 5], ['#1f6fc4', 2.4]], ink: '#1f6fc4' }, hint: '霜淇淋和夯番薯很有名，開門有叮咚音樂', why: '1988 年來到台灣，進門的叮咚音樂很多人一聽就認得。' },
  { id: 'hilife', name: '萊爾富', group: 'market', hue: 'redwhite', goods: ['onigiri', 'teaegg', 'hotdog', 'coffee', 'milk'], look: { rows: [['#e0323a', 2.4], ['#fff6f6', 5], ['#e0323a', 2.4]], ink: '#d0242e', heart: '#ff8aa0' }, hint: '光泉牛奶的家族開的便利商店', why: '光泉在 1989 年創立，是台灣自己的便利商店品牌。' },
  { id: 'pxmart', name: '全聯福利中心', group: 'market', hue: 'blue', goods: ['tissue', 'milk', 'rice', 'cake', 'vegetable'], look: { rows: [['#1b4fa8', 1]], ink: '#ffffff', frame: '#6fa4f0' }, hint: '巷子裡買菜最方便，前身是軍公教福利中心', why: '前身是軍公教福利中心，1998 年變成現在的全聯。' },
  { id: 'rtmart', name: '大全聯', group: 'market', hue: 'red', goods: ['tissue', 'detergent', 'pineapple', 'tv', 'cart'], look: { rows: [['#e2202c', 1]], ink: '#ffffff', frame: '#ff8a8a' }, hint: '大賣場，以前叫做大潤發', why: '就是以前的大潤發，2025 年起陸續換上新招牌。' },
  { id: 'wjf', name: '萬家福', group: 'market', hue: 'bluered', goods: ['shampoo', 'tissue', 'watermelon', 'bread', 'cart'], look: { rows: [['#ffffff', 1]], ink: '#1f4fa8', side: ['#1f5fc4', '#f0552c'] }, hint: '大賣場，2026 年 7 月以前叫做家樂福', why: '就是以前的家樂福，2026 年 7 月 1 日改名；超市則改叫樂家康。' },
  { id: 'costco', name: '好市多', group: 'market', hue: 'whiteblue', goods: ['tissue', 'bread', 'teddy', 'pizza', 'cart'], look: { rows: [['#ffffff', 5], ['#1f5fae', 0.8], ['#ffffff', 0.6], ['#1f5fae', 0.8], ['#ffffff', 0.6], ['#1f5fae', 0.8], ['#ffffff', 1]], ink: '#e0242e', inkY: 0.31 }, hint: '東西都超大包，要有會員卡才能進去', why: '台灣第一家店 1997 年開在高雄，每樣東西都是大包裝。' },

  // ---------- 飲料、咖啡 ----------
  { id: 'fifty', name: '50嵐', group: 'drink', hue: 'yellow', goods: ['redtea', 'greentea', 'passion', 'icecream', 'bubbletea'], look: { rows: [['#ffd21f', 1]], ink: '#1f4fa8', frame: '#1f4fa8' }, hint: '飲料有編號，「1 號」是四季春加珍波椰', why: '從台南的小店起家，紅茶上面放冰淇淋也很有名。' },
  { id: 'chingshin', name: '清心福全', group: 'drink', hue: 'green', goods: ['redtea', 'bubbletea', 'fruittea', 'milk', 'greentea'], look: { rows: [['#0f6b3f', 1]], ink: '#ffffff', frame: '#8fd0a4', heart: '#f0555a' }, hint: '優多綠茶是很多人的學生回憶', why: '從台南起家，三十多年的老牌手搖飲料店。' },
  { id: 'coco', name: 'CoCo都可', group: 'drink', hue: 'orange', goods: ['greentea', 'redtea', 'bubbletea', 'fruittea', 'passion'], look: { rows: [['#f47a20', 1]], ink: '#ffffff', frame: '#ffc08a' }, hint: '百香雙響炮和奶茶三兄弟是招牌', why: '1997 年從淡水起家，現在很多國家都喝得到。' },
  { id: 'milksha', name: '迷客夏', group: 'drink', goods: ['greentea', 'redtea', 'bubbletea', 'tarolatte', 'milk'], hint: '用自家牧場的鮮奶，不加奶精', why: '從台南的牧場起家，芋頭鮮奶是人氣第一名。' },
  { id: 'kebuke', name: '可不可熟成紅茶', group: 'drink', hue: 'navy', goods: ['bubbletea', 'greentea', 'milk', 'tealeaf', 'redtea'], look: { rows: [['#24466b', 1]], ink: '#f4e3b8', frame: '#d8c08a' }, hint: '復古英倫風，專賣熟成紅茶', why: '2008 年從台中起家，店面像復古的英國小店。' },
  { id: 'starbucks', name: '星巴克', group: 'drink', hue: 'green', goods: ['bread', 'cake', 'toast', 'coffee', 'tumbler'], look: { rows: [['#0b6b46', 1]], ink: '#ffffff', frame: '#bfe0cf' }, hint: '來自美國，常常推出城市隨行杯', why: '台灣第一家店 1998 年開在台北天母。' },
  { id: 'louisa', name: '路易莎咖啡', group: 'drink', hue: 'orange', goods: ['cake', 'bread', 'milk', 'toast', 'coffee'], look: { rows: [['#f47b2c', 1]], ink: '#241c18', frame: '#241c18' }, hint: '台灣自己的咖啡連鎖店，平價又好找', why: '2006 年從台北的小店起家，是台灣人開的咖啡連鎖店。' },
  { id: 'c85', name: '85度C', group: 'drink', hue: 'red', goods: ['bread', 'toast', 'eggtart', 'coffee', 'cake'], look: { rows: [['#d8202c', 1]], ink: '#ffffff', frame: '#ffb0b0' }, hint: '咖啡加蛋糕，店名是一個溫度', why: '店名的意思是：咖啡在 85 度的時候最好喝。' },

  // ---------- 速食、披薩 ----------
  { id: 'mcd', name: '麥當勞', group: 'fast', hue: 'redyellow', goods: ['redtea', 'icecream', 'nuggets', 'fries', 'burger'], look: { rows: [['#d9202a', 6], ['#ffc62e', 1.8]], ink: '#ffd23b', inkY: 0.42 }, hint: '大麥克、麥克雞塊，還有得來速', why: '台灣第一家店 1984 年開在台北民生東路。' },
  { id: 'kfc', name: '肯德基', group: 'fast', hue: 'redstripe', goods: ['fries', 'redtea', 'burger', 'eggtart', 'bucket'], look: { cols: [['#d8202c', 1], ['#ffffff', 1]], times: 6, plate: '#ffffff', ink: '#d8202c' }, hint: '炸雞用桶裝，蛋撻也很有名', why: '1985 年來到台灣，很多人專程去買蛋撻。' },
  { id: 'mos', name: '摩斯漢堡', group: 'fast', hue: 'red', goods: ['fries', 'redtea', 'coffee', 'burger', 'riceburger'], look: { rows: [['#c8252c', 1]], ink: '#ffffff', frame: '#f0a0a0' }, hint: '把白飯壓成圓餅，夾成米漢堡', why: '來自日本，1991 年引進台灣，點餐之後才現做。' },
  { id: 'dandan', name: '丹丹漢堡', group: 'fast', goods: ['fries', 'redtea', 'burger', 'chickencutlet', 'noodles'], hint: '只有南部才有，漢堡配麵線羹', why: '只有台南、高雄、屏東吃得到，吉祥物是一隻鵜鶘。' },
  { id: 'pizzahut', name: '必勝客', group: 'fast', hue: 'redblack', goods: ['redtea', 'fries', 'chickencutlet', 'eggtart', 'pizza'], look: { rows: [['#e0242e', 6], ['#26201e', 1.6]], ink: '#ffffff', inkY: 0.42 }, hint: '紅色的披薩店，英文名字裡有「小屋」', why: '來自美國，英文名字裡的 Hut 就是「小屋」的意思。' },
  { id: 'dominos', name: '達美樂', group: 'fast', hue: 'blue', goods: ['redtea', 'fries', 'nuggets', 'helmet', 'pizza'], look: { rows: [['#1f62a8', 1]], ink: '#ffffff', side: ['#e0323a', '#1f62a8'] }, hint: '標誌是一張骨牌，廣告詞是「打了沒」', why: '來自美國的外送披薩店，店名就是「骨牌」的意思。' },

  // ---------- 小吃餐廳 ----------
  { id: 'bafang', name: '八方雲集', group: 'eat', goods: ['soymilk', 'soysauce', 'beefnoodle', 'vegetable', 'potsticker'], look: { rows: [['#4a3226', 1]], ink: '#fff6e4', frame: '#a8845c' }, hint: '鍋貼、水餃配玉米濃湯', why: '1998 年從淡水起家，鍋貼店開到全台灣。' },
  { id: 'dtf', name: '鼎泰豐', group: 'eat', goods: ['tealeaf', 'vegetable', 'shrimp', 'beefnoodle', 'xlb'], look: { rows: [['#b51f2c', 1]], ink: '#ffffff', frame: '#e8b0a8' }, hint: '小籠包有 18 個摺，外國人也排隊', why: '1958 年開店時賣的是油，後來改賣小籠包才紅到國外。' },
  { id: 'formosachang', name: '鬍鬚張', group: 'eat', goods: ['vegetable', 'tofu', 'teaegg', 'gongwan', 'braisedrice'], look: { rows: [['#ffcb1f', 1]], ink: '#c8201f', frame: '#c8201f' }, hint: '賣滷肉飯，招牌上有一個大鬍子', why: '從台北的路邊攤起家，老闆忙到沒空刮鬍子，就成了招牌。' },
  { id: 'sanshang', name: '三商巧福', group: 'eat', goods: ['redtea', 'tofu', 'vegetable', 'chickencutlet', 'beefnoodle'], hint: '平價牛肉麵，酸菜自己加', why: '很多人上班上學的午餐，就是這裡的牛肉麵。' },
  { id: 'breakfast', name: '早餐店', group: 'eat', old: true, goods: ['redtea', 'burger', 'riceburger', 'toast', 'eggpancake'], hint: '老闆娘看到誰都叫帥哥美女', why: '蛋餅、大冰奶和鐵板麵，是台灣人的早餐三寶。' },
  { id: 'soymilkshop', name: '豆漿店', group: 'eat', old: true, goods: ['onigiri', 'xlb', 'pepperbun', 'eggpancake', 'soymilk'], hint: '半夜也有人來吃燒餅油條', why: '很多店開整晚，半夜肚子餓也有熱的可以喝。' },
  { id: 'stirfry', name: '熱炒店', group: 'eat', old: true, goods: ['tofu', 'vegetable', 'shrimp', 'beer', 'wok'], hint: '100 元一盤，大家圍著圓桌聊天', why: '火要很大、動作要快，炒出來才有「鑊氣」。' },
  { id: 'friedchicken', name: '鹽酥雞攤', group: 'eat', old: true, goods: ['tofu', 'sweetpotato', 'skewer', 'nuggets', 'chickencutlet'], hint: '自己夾到籃子裡，記得加九層塔', why: '老闆一定會問：「要不要辣？」最後撒上炸過的九層塔。' },
  { id: 'iceshop', name: '冰果室', group: 'eat', old: true, goods: ['milk', 'strawberry', 'watermelon', 'mango', 'shavedice'], hint: '夏天來一盤，上面堆滿水果', why: '以前沒有冷氣，冰果室是大家約會聊天的地方。' },
  { id: 'nightmarket', name: '蚵仔煎攤', group: 'eat', old: true, goods: ['teaegg', 'vegetable', 'shrimp', 'gongwan', 'oyster'], hint: '大鐵板上滋滋響，最後淋上紅醬', why: '蚵仔、雞蛋、青菜加地瓜粉漿，是夜市的招牌小吃。' },

  // ---------- 生活用品 ----------
  { id: 'watsons', name: '屈臣氏', group: 'life', hue: 'teal', goods: ['tissue', 'shampoo', 'mask', 'lipstick', 'pills'], look: { rows: [['#0fa6b4', 1]], ink: '#ffffff', frame: '#a8ecf0' }, hint: '藥妝店，廣告最愛說「我發誓我最便宜」', why: '1987 年來到台灣，藥品、保養品和彩妝都有。' },
  { id: 'cosmed', name: '康是美', group: 'life', hue: 'orange', goods: ['tissue', 'mask', 'shampoo', 'lipstick', 'pills'], look: { rows: [['#f0581e', 1]], ink: '#ffffff', frame: '#ffc4a0' }, hint: '藥妝店，和 7-ELEVEN 是同一個集團', why: '1995 年成立，和 7-ELEVEN 都是統一集團的。' },
  { id: 'poya', name: '寶雅', group: 'life', hue: 'pink', goods: ['pail', 'tissue', 'candyjar', 'mask', 'lipstick'], look: { rows: [['#e0197d', 1]], ink: '#ffffff', frame: '#ffb0d8' }, hint: '美妝、零食、襪子都有，一逛就很久', why: '從台南起家，很多人說「進去買一樣，出來一大袋」。' },
  { id: 'ikea', name: 'IKEA', group: 'life', hue: 'blueyellow', goods: ['icecream', 'teddy', 'lamp', 'armchair', 'meatballs'], look: { rows: [['#1a56a8', 1]], ink: '#ffd21f', frame: '#ffd21f' }, hint: '來自瑞典，家具要自己組裝', why: '來自瑞典的家具店，逛完一定要吃肉丸和霜淇淋。' },
  { id: 'tsannkuen', name: '燦坤', group: 'life', hue: 'yellow', goods: ['phone', 'hairdryer', 'washer', 'fan', 'tv'], look: { rows: [['#ffd21f', 1]], ink: '#2a2420', frame: '#f0a01e' }, hint: '賣 3C 和家電，黃色招牌很顯眼', why: '從台南起家，最早其實是做電熨斗的工廠。' },
  { id: 'elife', name: '全國電子', group: 'life', hue: 'redyellow', goods: ['phone', 'fan', 'hairdryer', 'tv', 'washer'], look: { rows: [['#e0202c', 1]], ink: '#ffffff', side: ['#ffd21f', '#e0202c'] }, hint: '賣家電，廣告金句是「足感心ㄟ」', why: '溫馨的廣告和「足感心」三個字，是很多人的共同回憶。' },
  { id: 'showba', name: '小北百貨', group: 'life', hue: 'yellow', goods: ['tissue', 'detergent', 'hammer', 'broom', 'pail'], look: { rows: [['#ffc81f', 1]], ink: '#2a2f6a', frame: '#e0322e' }, hint: '24 小時不打烊，半夜也能買拖把', why: '半夜燈泡壞了、馬桶塞住，來這裡都買得到。' },
  { id: 'post', name: '郵局', group: 'life', hue: 'green', goods: ['coins', 'pencil', 'parcel', 'envelope', 'mailbox'], look: { rows: [['#0f8a4a', 1]], ink: '#ffffff', frame: '#a8e0b8' }, hint: '寄信、寄包裹，還可以存錢', why: '最早的郵差要翻山越嶺送信，所以叫「綠衣天使」。' },
  { id: 'eslite', name: '誠品書店', group: 'life', goods: ['coffee', 'pencil', 'lamp', 'bag', 'books'], hint: '曾經 24 小時不打烊，坐在地上看書也可以', why: '1989 年在台北仁愛路開第一家店，後來變成觀光景點。' },

  // ---------- 巷口老店 ----------
  { id: 'lottery', name: '彩券行', group: 'old', old: true, goods: ['redenvelope', 'star', 'coins', 'scratch', 'lottery'], hint: '有人在門口刮個不停', why: '過年時刮刮樂賣得最好，大家都想試試新年手氣。' },
  { id: 'claw', name: '夾娃娃機店', group: 'old', old: true, goods: ['tissue', 'balloon', 'coins', 'teddy', 'claw'], hint: '沒有店員，只有一整排機台', why: '機台上常寫「保證取物」，投到那個金額就一定拿得到。' },
  { id: 'laundry', name: '自助洗衣店', group: 'old', old: true, goods: ['clock', 'coins', 'detergent', 'basket', 'washer'], hint: '投幣就能用，下雨天生意最好', why: '梅雨季衣服曬不乾，烘衣機前面常常要排隊。' },
  { id: 'joss', name: '金紙店', group: 'old', old: true, goods: ['pineapple', 'lantern', 'firecracker', 'incense', 'josspaper'], hint: '初二、十六和中元節前最忙', why: '做生意的人農曆初二、十六會拜拜，叫做「做牙」。' },
  { id: 'hardware', name: '五金行', group: 'old', old: true, goods: ['plug', 'pail', 'oil', 'broom', 'hammer'], hint: '螺絲、水管、燈泡，老闆馬上找得到', why: '店裡塞得滿滿的，只有老闆知道東西放在哪裡。' },
  { id: 'herbal', name: '中藥行', group: 'old', old: true, goods: ['tealeaf', 'soymilk', 'incense', 'herbs', 'drawers'], hint: '一進門就有藥材香，牆上都是小抽屜', why: '一格一格的大木櫃叫「百子櫃」，每格放不同的藥材。' },
  { id: 'herbtea', name: '青草茶店', group: 'old', old: true, goods: ['sugarapple', 'herbs', 'aiyu', 'tealeaf', 'greentea'], hint: '夏天喝一杯退火，苦苦涼涼的', why: '用好多種草藥熬成，台北萬華還有一條青草巷。' },
  { id: 'shrimping', name: '釣蝦場', group: 'old', old: true, goods: ['beer', 'clock', 'grill', 'shrimp', 'rod'], hint: '坐在水池邊，釣到就當場烤來吃', why: '釣到的蝦串起來抹鹽烤，是台灣很特別的休閒活動。' },
  { id: 'motor', name: '機車行', group: 'old', old: true, goods: ['fan', 'hammer', 'oil', 'tire', 'scooter'], hint: '換機油、補輪胎，師傅滿手黑', why: '台灣有一千四百多萬輛機車，幾乎每條街都有一家。' },
  { id: 'barber', name: '理髮廳', group: 'old', old: true, goods: ['armchair', 'shampoo', 'hairdryer', 'scissors', 'barberpole'], hint: '門口有紅藍白的燈筒一直轉', why: '轉個不停的三色燈筒，就是「這裡可以剪頭髮」的意思。' },
  { id: 'grocery', name: '柑仔店', group: 'old', old: true, goods: ['soysauce', 'chips', 'guaiguai', 'ramune', 'candyjar'], hint: '小時候拿十塊錢就能買一堆零食', why: '台語的雜貨店，抽糖果、彈珠汽水都是童年回憶。' },
  { id: 'stationery', name: '文具行', group: 'old', old: true, goods: ['balloon', 'scissors', 'envelope', 'books', 'pencil'], hint: '開學前擠滿學生，在試寫紙上亂畫', why: '試寫筆的小紙片上，永遠有人寫自己的名字。' },
  { id: 'ktv', name: 'KTV', group: 'old', old: true, goods: ['beefnoodle', 'beer', 'armchair', 'tv', 'mic'], hint: '一個房間一群人，搶著要唱歌', why: '台灣 KTV 的牛肉麵很有名，有人是專程去吃麵的。' },
  { id: 'fruit', name: '水果行', group: 'old', old: true, goods: ['parcel', 'watermelon', 'banana', 'pineapple', 'mango'], hint: '老闆會用手指敲一敲，挑甜的給你', why: '台灣一年四季都有好吃的水果，所以叫「水果王國」。' }
];

/** 一塊招牌：w×h 的色塊；word 有給才寫字 */
export function sign(shop, w, h, word = '') {
  const k = shop.look || (shop.old ? OLD_LOOKS[shop.id.length % OLD_LOOKS.length] : { rows: [['#fff6e0', 1]], ink: '#4a3226', frame: '#c9a878' });
  let s = '';
  if (k.cols) {
    const total = k.cols.reduce((a, c) => a + c[1], 0) * k.times + k.cols[0][1];
    let x = 0;
    for (let i = 0; i < k.times * k.cols.length + 1; i++) {
      const [f, n] = k.cols[i % k.cols.length];
      const q = (n / total) * w;
      s += `<rect x="${x.toFixed(1)}" width="${(q + 0.4).toFixed(1)}" height="${h}" fill="${f}"/>`;
      x += q;
    }
  } else {
    const total = k.rows.reduce((a, c) => a + c[1], 0);
    let y = 0;
    for (const [f, n] of k.rows) {
      const q = (n / total) * h;
      s += `<rect y="${y.toFixed(1)}" width="${w}" height="${(q + 0.4).toFixed(1)}" fill="${f}"/>`;
      y += q;
    }
  }
  if (k.side) s += `<path d="M0 0H${w * 0.15}L${w * 0.1} ${h}H0z" fill="${k.side[0]}"/><path d="M${w} 0H${w * 0.9}L${w * 0.85} ${h}H${w}z" fill="${k.side[1]}"/>`;
  if (k.frame) s += `<rect x="5" y="5" width="${w - 10}" height="${h - 10}" rx="4" fill="none" stroke="${k.frame}" stroke-width="2"/>`;
  if (k.heart) s += `<path transform="translate(${w * 0.075} ${h / 2}) scale(${h / 62})" d="M0 14C-24-3-13-20 0-7 13-20 24-3 0 14z" fill="${k.heart}"/><path transform="translate(${w * 0.925} ${h / 2}) scale(${h / 62})" d="M0 14C-24-3-13-20 0-7 13-20 24-3 0 14z" fill="${k.heart}"/>`;
  if (word) {
    const n = [...word].reduce((a, c) => a + (c.charCodeAt(0) < 256 ? 0.62 : 1), 0);
    const size = Math.min(h * (k.inkY ? (k.inkY < 0.4 ? 0.42 : 0.54) : 0.66), (w * (k.side ? 0.66 : 0.8)) / n);
    if (k.plate) s += `<rect x="${w / 2 - n * size * 0.62}" y="${h * 0.12}" width="${n * size * 1.24}" height="${h * 0.76}" rx="6" fill="${k.plate}"/>`;
    s += `<text x="${w / 2}" y="${(h * (k.inkY || 0.5) + size * 0.36).toFixed(1)}" font-size="${size.toFixed(1)}" font-weight="900" text-anchor="middle" fill="${k.ink}" letter-spacing="${(size * 0.05).toFixed(1)}">${word}</text>`;
  }
  return s;
}
const OLD_LOOKS = [
  { rows: [['#c4302b', 1]], ink: '#ffe066', frame: '#ffd23b' },
  { rows: [['#1f6a5a', 1]], ink: '#fff3d0', frame: '#e8c878' },
  { rows: [['#fff3d0', 1]], ink: '#b5301f', frame: '#c4302b' },
  { rows: [['#2f4f9a', 1]], ink: '#fff', frame: '#ffd23b' },
  { rows: [['#8a4a1f', 1]], ink: '#ffe6b0', frame: '#e0a860' }
];

const shuffle = (a) => {
  const c = [...a];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
};

/** 看店面猜名字：同一類的店放在一起當選項 */
export function shopQuestion(shop) {
  const mates = shuffle(SHOPS.filter((s) => s.group === shop.group && s !== shop)).slice(0, 3);
  const mix = shuffle([shop, ...mates]);
  return { type: 'shop', shop, key: shop.id, name: shop.name, tag: GROUPS[shop.group], ask: '鐵門後面是哪一家店？', options: mix.map((s) => ({ label: s.name })), answer: mix.indexOf(shop), why: shop.why };
}

/** 招牌題：給店名，找出它的招牌；四塊顏色都不一樣 */
export function signQuestion(shop) {
  const picked = [shop];
  for (const s of shuffle(SHOPS.filter((x) => x.group === shop.group && x.hue))) if (picked.length < 4 && picked.every((p) => p.hue !== s.hue)) picked.push(s);
  if (picked.length < 4) return null;
  const mix = shuffle(picked);
  return {
    type: 'sign', flat: true, shop, key: `sign-${shop.id}`, name: shop.name, tag: '招牌掉了', ask: `哪一塊是「${shop.name}」的招牌顏色？`,
    options: mix.map((s) => ({ label: s.name, pic: `<svg viewBox="-4 -4 208 80" xmlns="http://www.w3.org/2000/svg"><rect x="-3" y="-3" width="206" height="78" rx="8" fill="#6a4a34"/><svg width="200" height="72" viewBox="0 0 200 72">${sign(s, 200, 72)}</svg></svg>` })),
    answer: mix.indexOf(shop), why: shop.why
  };
}

/** 一局 10 題：第 4、8 題考招牌，其他看店面；連鎖店和巷口老店混著出，不重複 */
export function buildDeck(seen = []) {
  const old = new Map(seen.map((k, i) => [k, i + 1]));
  const order = (list, name) => shuffle(list).sort((a, b) => (old.get(name(a)) || 0) - (old.get(name(b)) || 0));
  const signs = order(SHOPS.filter((s) => s.hue), (s) => `sign-${s.id}`);
  const rest = order(SHOPS, (s) => s.id);
  const used = new Set();
  const take = (list, ok) => {
    const s = list.find((x) => !used.has(x.id) && ok(x)) || list.find((x) => !used.has(x.id));
    used.add(s.id);
    return s;
  };
  const plan = shuffle(['old', 'old', 'old', 'chain', 'chain', 'chain', 'chain', 'chain']);
  const out = [];
  for (let i = 0; i < 10; i++) {
    let q = null;
    if (i === 3 || i === 7) {
      const s = signs.find((x) => !used.has(x.id) && signQuestion(x));
      used.add(s.id);
      q = signQuestion(s);
      while (!q) q = signQuestion(s);
    } else {
      const kind = plan.pop();
      const lastGroup = out.at(-1)?.shop.group;
      q = shopQuestion(take(rest, (s) => (kind === 'old') === !!s.old && s.group !== lastGroup));
    }
    out.push(q);
  }
  return out;
}

/** 換一題：給一家這局沒出現過的店 */
export function spareQuestion(deck) {
  const used = new Set(deck.map((q) => q.shop.id));
  const s = shuffle(SHOPS.filter((x) => !used.has(x.id)))[0];
  return s ? shopQuestion(s) : null;
}
