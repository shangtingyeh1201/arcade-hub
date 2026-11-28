/**
 * 台灣經典連鎖店家「配色與幾何特徵」內嵌 SVG 生成器（共 20 家）
 * 支援 3 階段逐步揭曉（0: 局部馬賽克遮罩 -> 1: 幾何輪廓線索 -> 2: 完整配色與提示）
 * 全程使用內嵌 SVG，不依賴任何外部圖片網址
 */

export const SHOP_ITEMS = [
  {
    id: '7eleven',
    answer: '7-ELEVEN',
    options: ['7-ELEVEN', '全家便利商店', '萊爾富', 'OK超商'],
    hint: '24 小時營業、經典橘綠紅三色條紋看板、思樂冰與關東煮。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#f8fafc"/>
      <rect x="0" y="18" width="200" height="22" fill="#f97316"/>
      <rect x="0" y="48" width="200" height="24" fill="#16a34a"/>
      <rect x="0" y="80" width="200" height="22" fill="#dc2626"/>
      <circle cx="100" cy="60" r="26" fill="#f8fafc" stroke="#16a34a" stroke-width="4"/>
    `
  },
  {
    id: 'familymart',
    answer: '全家便利商店',
    options: ['全家便利商店', '7-ELEVEN', '美廉社', '全聯福利中心'],
    hint: '藍綠雙色橫條看板，招牌霜淇淋與「就是你家」門鈴聲。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#f8fafc"/>
      <rect x="0" y="0" width="200" height="36" fill="#0284c7"/>
      <rect x="0" y="36" width="200" height="48" fill="#f8fafc"/>
      <rect x="0" y="84" width="200" height="36" fill="#16a34a"/>
      <rect x="28" y="48" width="144" height="24" rx="12" fill="#0284c7" opacity="0.22"/>
    `
  },
  {
    id: 'hilife',
    answer: '萊爾富',
    options: ['萊爾富', 'OK超商', '7-ELEVEN', '家樂福超市'],
    hint: '本土起家的便利商店，紅藍雙色方塊看板，咖啡品牌 Hi Café。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#dc2626"/>
      <rect x="16" y="16" width="168" height="88" rx="10" fill="#f8fafc"/>
      <rect x="26" y="26" width="74" height="68" rx="8" fill="#dc2626"/>
      <rect x="108" y="26" width="66" height="68" rx="8" fill="#1d4ed8"/>
      <circle cx="63" cy="60" r="16" fill="#f8fafc"/>
    `
  },
  {
    id: 'okmart',
    answer: 'OK超商',
    options: ['OK超商', '萊爾富', '全家便利商店', '美廉社'],
    hint: '鮮紅底色搭配大圓形標誌，常見「迷你店」與蝦皮店到店合作。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#dc2626"/>
      <circle cx="100" cy="60" r="42" fill="#f8fafc"/>
      <circle cx="76" cy="60" r="16" fill="none" stroke="#dc2626" stroke-width="8"/>
      <path d="M108 38 V82 M108 60 L132 38 M116 53 L134 82" stroke="#dc2626" stroke-width="8" stroke-linecap="round"/>
    `
  },
  {
    id: 'pxmart',
    answer: '全聯福利中心',
    options: ['全聯福利中心', '美廉社', '家樂福', '大潤發'],
    hint: '深藍底色搭配紅色愛心與白色條紋，台灣密度最高的連鎖超市。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#1e3a8a"/>
      <rect x="16" y="18" width="168" height="84" rx="10" fill="#ffffff" opacity="0.1"/>
      <circle cx="78" cy="54" r="22" fill="#dc2626"/>
      <circle cx="122" cy="54" r="22" fill="#dc2626"/>
      <polygon points="58,64 142,64 100,100" fill="#dc2626"/>
      <rect x="74" y="48" width="52" height="10" rx="5" fill="#f8fafc"/>
    `
  },
  {
    id: 'carrefour',
    answer: '家樂福',
    options: ['家樂福', '大潤發', '全聯福利中心', '愛買'],
    hint: '紅藍箭頭往左右張開、中間藏著白色菱形幾何的大型量販／超市。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#f8fafc"/>
      <polygon points="36,60 88,22 88,98" fill="#dc2626"/>
      <polygon points="164,60 112,22 112,98" fill="#1d4ed8"/>
      <polygon points="100,28 128,60 100,92 72,60" fill="#f8fafc"/>
    `
  },
  {
    id: 'mcdonalds',
    answer: '麥當勞',
    options: ['麥當勞', '漢堡王', '摩斯漢堡', '肯德基'],
    hint: '正紅底色加上醒目金黃色雙拱門造型，大麥克與薯條聞名。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#dc2626"/>
      <path d="M44 96 C44 32, 92 32, 100 84 C108 32, 156 32, 156 96" fill="none" stroke="#facc15" stroke-width="14" stroke-linecap="round"/>
    `
  },
  {
    id: 'kfc',
    answer: '肯德基',
    options: ['肯德基', '麥當勞', '頂呱呱', '胖老爹'],
    hint: '紅白直條紋招牌配色，被網友戲稱「被炸雞耽誤的蛋撻店」。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#f8fafc"/>
      <rect x="16" y="0" width="34" height="120" fill="#dc2626"/>
      <rect x="83" y="0" width="34" height="120" fill="#dc2626"/>
      <rect x="150" y="0" width="34" height="120" fill="#dc2626"/>
      <circle cx="100" cy="60" r="28" fill="#f8fafc" stroke="#1e293b" stroke-width="4"/>
    `
  },
  {
    id: 'mos',
    answer: '摩斯漢堡',
    options: ['摩斯漢堡', '麥當勞', '頂呱呱', '丹丹漢堡'],
    hint: '米白底搭配鮮紅圓形與綠葉幾何山峰，主打米漢堡與紅茶。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#fef3c7"/>
      <circle cx="100" cy="60" r="42" fill="#dc2626"/>
      <path d="M62 82 L88 42 L106 66 L122 46 L138 82 Z" fill="#16a34a"/>
      <circle cx="100" cy="34" r="8" fill="#fef3c7"/>
    `
  },
  {
    id: 'dandan',
    answer: '丹丹漢堡',
    options: ['丹丹漢堡', '頂呱呱', '摩斯漢堡', '肯德基'],
    hint: '南台灣限定速食霸主！紅黃藍復古配色，麵線羹配炸雞是經典套餐。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#facc15"/>
      <rect x="12" y="12" width="176" height="96" rx="12" fill="#dc2626"/>
      <circle cx="100" cy="60" r="34" fill="#facc15"/>
      <path d="M74 60 Q100 32 126 60 Q100 88 74 60 Z" fill="#1d4ed8"/>
    `
  },
  {
    id: '50lan',
    answer: '50嵐',
    options: ['50嵐', '清心福全', 'CoCo都可', '麻古茶坊'],
    hint: '亮黃底色搭配寶藍色方框，波霸奶茶與四季春珍波椰是經典。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#facc15"/>
      <rect x="26" y="22" width="148" height="76" rx="10" fill="#1d4ed8"/>
      <circle cx="66" cy="60" r="20" fill="#facc15"/>
      <rect x="98" y="42" width="58" height="36" rx="6" fill="#f8fafc"/>
    `
  },
  {
    id: 'chingshin',
    answer: '清心福全',
    options: ['清心福全', '50嵐', '迷客夏', '龜記茗品'],
    hint: '翠綠底色配紅色愛心圖樣，招牌烏龍綠與優多綠茶。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#15803d"/>
      <circle cx="100" cy="60" r="38" fill="#f8fafc"/>
      <circle cx="88" cy="54" r="14" fill="#dc2626"/>
      <circle cx="112" cy="54" r="14" fill="#dc2626"/>
      <polygon points="75,60 125,60 100,88" fill="#dc2626"/>
    `
  },
  {
    id: 'coco',
    answer: 'CoCo都可',
    options: ['CoCo都可', '50嵐', '大苑子', '一芳水果茶'],
    hint: '活力亮橘色底色與雙圓幾何造型，百香雙響炮超人氣。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#f97316"/>
      <circle cx="74" cy="60" r="26" fill="#f8fafc"/>
      <circle cx="126" cy="60" r="26" fill="#f8fafc"/>
      <circle cx="74" cy="60" r="12" fill="#f97316"/>
      <circle cx="126" cy="60" r="12" fill="#f97316"/>
    `
  },
  {
    id: 'milksha',
    answer: '迷客夏',
    options: ['迷客夏', '可不可熟成紅茶', '得正', '清心福全'],
    hint: '白底搭配森林綠與乳牛斑點元素，主打自家牧場鮮奶與珍珠紅茶拿鐵。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#f8fafc"/>
      <rect x="0" y="0" width="200" height="24" fill="#166534"/>
      <rect x="0" y="96" width="200" height="24" fill="#166534"/>
      <ellipse cx="62" cy="56" rx="20" ry="14" fill="#1e293b"/>
      <ellipse cx="132" cy="68" rx="22" ry="15" fill="#1e293b"/>
      <ellipse cx="100" cy="44" rx="12" ry="9" fill="#166534"/>
    `
  },
  {
    id: 'kebuke',
    answer: '可不可熟成紅茶',
    options: ['可不可熟成紅茶', '迷客夏', '龜記茗品', '50嵐'],
    hint: '深靛藍底色搭配復古金色雙層邊框，主打熟成紅茶與白玉歐蕾。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#0f2942"/>
      <rect x="16" y="14" width="168" height="92" rx="6" fill="none" stroke="#eab308" stroke-width="4"/>
      <rect x="24" y="22" width="152" height="76" rx="4" fill="none" stroke="#eab308" stroke-width="1.5"/>
      <circle cx="100" cy="60" r="22" fill="none" stroke="#eab308" stroke-width="4"/>
      <rect x="96" y="34" width="8" height="52" fill="#eab308"/>
    `
  },
  {
    id: 'louisa',
    answer: '路易莎咖啡',
    options: ['路易莎咖啡', '星巴克', 'cama café', '85度C'],
    hint: '台灣平價連鎖咖啡霸主，橘底搭配經典黑色女神頭像剪影圓章。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#ea580c"/>
      <circle cx="100" cy="60" r="40" fill="#f8fafc"/>
      <circle cx="100" cy="56" r="22" fill="#1e293b"/>
      <path d="M78 86 Q100 68 122 86" fill="#1e293b"/>
    `
  },
  {
    id: 'starbucks',
    answer: '星巴克',
    options: ['星巴克', '路易莎咖啡', '伯朗咖啡', '丹堤咖啡'],
    hint: '經典墨綠色圓形標誌與白色同心圓幾何，買一送一時總是大排長龍。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#f8fafc"/>
      <circle cx="100" cy="60" r="46" fill="#047857"/>
      <circle cx="100" cy="60" r="34" fill="none" stroke="#f8fafc" stroke-width="3"/>
      <polygon points="100,32 106,44 118,44 108,52 112,64 100,56 88,64 92,52 82,44 94,44" fill="#f8fafc"/>
    `
  },
  {
    id: 'baban',
    answer: '八方雲集',
    options: ['八方雲集', '四海遊龍', '鼎泰豐', '鬍鬚張'],
    hint: '紅底金色八邊形意象，台灣國民鍋貼、水餃與玉米濃湯連鎖店。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#b91c1c"/>
      <polygon points="82,20 118,20 144,44 144,76 118,100 82,100 56,76 56,44" fill="#facc15"/>
      <polygon points="86,30 114,30 132,48 132,72 114,90 86,90 68,72 68,48" fill="#b91c1c"/>
      <circle cx="100" cy="60" r="14" fill="#f8fafc"/>
    `
  },
  {
    id: 'watsons',
    answer: '屈臣氏',
    options: ['屈臣氏', '康是美', '寶雅', '日藥本舖'],
    hint: '經典湖水藍綠底色搭配白色方框，台灣大街小巷常見的連鎖藥妝店。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#0d9488"/>
      <rect x="24" y="28" width="152" height="64" rx="8" fill="#f8fafc"/>
      <rect x="34" y="38" width="132" height="44" rx="4" fill="#0d9488"/>
      <circle cx="62" cy="60" r="12" fill="#f8fafc"/>
      <rect x="84" y="52" width="68" height="16" rx="4" fill="#f8fafc"/>
    `
  },
  {
    id: 'poya',
    answer: '寶雅 POYA',
    options: ['寶雅 POYA', '屈臣氏', '康是美', '光南大批發'],
    hint: '桃紅色底色搭配白色圓點幾何，走進去沒逛一小時出不來的生活美妝百貨。',
    svgBody: `
      <rect width="200" height="120" rx="12" fill="#db2777"/>
      <circle cx="52" cy="60" r="20" fill="#f8fafc"/>
      <circle cx="100" cy="60" r="20" fill="#f8fafc"/>
      <circle cx="148" cy="60" r="20" fill="#f8fafc"/>
      <circle cx="100" cy="60" r="9" fill="#db2777"/>
    `
  }
];

/**
 * 依據揭曉階段 (0, 1, 2) 產生內嵌 SVG 字串
 */
export function renderShopClueSvg(shop, stage = 0) {
  let maskOverlay = '';
  if (stage === 0) {
    maskOverlay = `
      <rect x="0" y="0" width="66" height="120" fill="#1e293b"/>
      <rect x="134" y="0" width="66" height="120" fill="#1e293b"/>
      <rect x="66" y="0" width="68" height="36" fill="#1e293b"/>
      <rect x="66" y="84" width="68" height="36" fill="#1e293b"/>
      <rect x="66" y="36" width="68" height="48" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 3"/>
    `;
  } else if (stage === 1) {
    maskOverlay = `
      <rect x="0" y="0" width="52" height="42" fill="#1e293b" opacity="0.92"/>
      <rect x="148" y="0" width="52" height="42" fill="#1e293b" opacity="0.92"/>
      <rect x="0" y="78" width="52" height="42" fill="#1e293b" opacity="0.92"/>
      <rect x="148" y="78" width="52" height="42" fill="#1e293b" opacity="0.92"/>
    `;
  }

  return `
    <svg viewBox="0 0 200 120" width="230" height="138" xmlns="http://www.w3.org/2000/svg" style="border-radius:12px;border:2px solid rgba(148,163,184,0.35);display:block;margin:0 auto;">
      ${shop.svgBody}
      ${maskOverlay}
    </svg>
  `;
}
