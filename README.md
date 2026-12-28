# Arcade Hub — 個人復古小遊戲大廳 PWA

這是一個零建置依賴（純 HTML5 / CSS / ES Modules）的 **PWA 小遊戲大廳**，串接 **Firebase Authentication + Firestore 雲端排行榜**（離線時自動降級為本機模式），可直接部署到 GitHub Pages 並在手機／電腦上遊玩。

## 收錄遊戲（共 60 款）

- **🕹️ 紅白機經典**
  - 🪜 小朋友上下樓梯 (`ns-stairs`)
  - 🧩 經典俄羅斯方塊 (`tetris`)
  - 🐲 FC 泡泡龍大冒險 (`fc-bubble-bobble`)
  - 🫧 泡泡龍 (`bubble-bobble`)
  - 📍 紅白機彈珠檯 (`retro-pinball`)
  - 🎖️ 坦克大戰 (`battle-city`)
  - 🟡 小精靈迷宮 (`pac-maze`)
  - 👾 太空侵略者 (`space-invaders`)
  - 🐍 霓虹貪食蛇 (`snake`)
  - 🧱 霓虹打磚塊 (`brick-breaker`)
- **🍬 休閒小品**
  - 🦟 夏夜蚊子大作戰 (`mosquito-defense`)
  - ⛏️ 九份黃金礦工 (`gold-miner`)
  - 🎳 保齡球 3D (`bowling`)
  - 🚛 垃圾車讓一讓 (`alley-cars`)
  - 🎱 撞球高手 (`billiards`)
  - 🍢 夜市連連看 (`snack-link`)
  - 💣 踩地雷 高級版 (`minesweeper`)
  - 🀄 麻將合合樂 (`mahjong-merge`)
  - 🚰 水管接接樂 (`pipe-garden`)
  - 🐑 睡前數羊 (`sheep-count`)
  - 🎯 夜市橡皮筋 (`rubber-band`)
  - 💰 夜市推幣機 (`coin-pusher`)
  - 🫧 捏捏泡泡紙 (`bubble-wrap`)
  - 🧋 擺盪球投杯 (`pendulum-cup`)
  - 🧸 夜市夾娃娃機 (`claw-machine`)
  - 🥞 蔥油餅平分 (`pancake-cut`)
  - 🧋 珍奶合成杯 (`boba-merge`)
  - 🐠 開心水族箱 3D (`happy-aquarium`)
  - 🍦 擠冰淇淋大師 (`soft-serve`)
  - 🍬 糖果消消樂 (`candy-crush`)
  - 🏀 夜市投籃機 (`arcade-hoops`)
  - 🍔 疊疊漢堡塔 (`burger-stack`)
  - 🕳️ 吞噬黑洞 (`snack-hole`)
- **⚡ 反應競速**
  - 🚂 阿里山小火車 (`alishan-train`)
  - 🦐 釣蝦達人 (`shrimp-pond`)
  - ⚾ 全壘打大賽 (`home-run`)
  - 🍉 水果切切樂 (`fruit-slice`)
  - 🐔 母雞帶小雞 (`chick-home`)
  - 🚦 路口小交警 (`traffic-police`)
  - 🐒 獼猴盪盪盪 (`monkey-swing`)
  - 🐈 貓咪甩魚丸 (`fishball-spin`)
  - 🐙 章魚燒翻翻 (`takoyaki-flip`)
  - 🐭 夜市抓偷吃鼠 (`night-mouse`)
  - ⚡ 極速反應王 (`reflex-duel`)
  - 🏃 手速極限衝刺賽 (`speed-mash`)
  - 🏎️ 公路賽車競速 (`road-fighter`)
- **🧋 台灣特色**
  - 🃏 過年大老二 (`big-two`)
  - ♟️ 台灣暗棋 (`dark-chess`)
  - 🎆 跨年煙火 101 (`new-year-fireworks`)
  - 🥁 廟會打鼓 (`temple-drum`)
  - 🏮 平溪天燈 (`sky-lantern`)
  - 🍱 便當夾菜王 (`bento-rush`)
  - 💰 夜市找零王 (`night-change`)
  - 🚇 辛亥隧道：無盡的出口 (`xinhai-tunnel`)
  - 🛗 深夜電梯守則 (`night-elevator`)
  - 🎣 夜市撈金魚 (`goldfish-scoop`)
  - 🏙️ 台北街頭 3D (`taipei-street`)
  - 🛵 台北通勤機車 (`taipei-commute`)
  - 🧋 台灣小知識大挑戰 (`taiwan-trivia`)
  - 🏪 看圖猜台灣店家 (`taiwan-shop-guess`)

> 完整說明以 [`games/registry.js`](./games/registry.js) 為準。新增遊戲時，請一併更新 `core/thumbnails.js` 縮圖與 `sw.js` 快取清單／版本號。

## 本機啟動與檢查

```powershell
# 語法與所有遊戲的介面驗證
npm run check

# 啟動本地伺服器
npm run dev
# 或使用 Python：python -m http.server 8080
```

## 辛亥隧道的原始碼

`games/xinhai-tunnel/game.js` 是建置後的檔案，請不要直接修改。原始碼是另一個專案（桌面的「恐怖遊戲」資料夾），改完後在那裡執行 `npm run build:hub`，再把 `dist-hub/game.js` 複製過來，並更新 `sw.js` 的版本號。3D 引擎共用大廳的 `vendor/three.module.min.js`。

## 台北通勤機車的路網資料

遊戲一律先用內建快照開局，離線也能玩，不需要任何 API Key。路網與建物來自 OpenStreetMap（© OpenStreetMap contributors，[ODbL](https://www.openstreetmap.org/copyright)）。

```powershell
# 重新下載並產生 games/taipei-commute/data/ 內的快照（約 5 分鐘）
npm run snapshot:taipei

# 模擬測試：交通規則、碰撞與三條路線的自動騎乘
npm run test:taipei
```

- 擴充區域：在 `games/taipei-commute/config.js` 的 `SNAPSHOT_REGIONS` 加入 `[南, 西, 北, 東]`，再重新產生快照。
- 改用其他 Overpass 伺服器：把 `.env.example` 複製成 `.env`，修改 `OVERPASS_ENDPOINTS`（只影響快照腳本）。

## 台北街頭 3D

第一人稱自由城市，與通勤機車共用同一份路網快照、尋路、號誌與車流 AI，並加上永和、中和路網（`data/south-*.json`，`npm run snapshot:south` 更新）。OSM 沒有的沿街店面、人行道與高架坡度由程式推算，店名與位置取自 OSM 店家快照（`npm run snapshot:shops` 更新，不需 API Key），會掛到同一條路最近的店面，位置為近似值；沒有資料的店面使用通用招牌。捷運高架軌道取自 OSM（`data/metro.json`，`npm run snapshot:metro` 更新），站體、橋墩、出入口與列車由程式生成；車站位置來自人工整理的近似座標表，出入口並非實際位置。例外是東區忠孝復興：站體、月台與五個出口依 OSM 的位置與實景照片製作（`city/sites.js`、`view/fuxing.js`），周邊約 0.8 平方公里的建物輪廓全部取自 OSM（`data/real.json`，`npm run snapshot:real` 更新），約四成沒有標樓層的建物為推估值。

- `city/`：高度、街廓生成與碰撞；`sim/`：步行、駕駛、行人、警察與任務（不碰 DOM）；`view/`：three.js 畫面與介面。
- 3D 引擎為 `vendor/three.module.min.js`（three.js 0.187.0，MIT），以 esbuild 由 npm 官方套件打包成單一檔案，離線可用、不依賴 CDN。
- `view/post.js`：電腦版「高畫質」的接觸陰影、光暈與調色，跑不動時會自動降級；`view/grime.js`：水痕與污漬；`view/trees.js`：行道樹。
- `sim/makes.js`：車款規格（廠牌只用文字，不放商標）；`sim/drive.js`：四輪車抓地力、甩尾與變速箱；`view/cockpit.js`：駕駛艙。
- `npm run test:street`：無畫面模擬測試。

## Firebase Firestore 安全規則

專案根目錄附有 [`firestore.rules`](./firestore.rules)，請至 Firebase Console → **Firestore Database** → **規則（Rules）** 貼上發布，以保護排行榜只能由本人寫入且分數不可倒退。
