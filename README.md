# Arcade Hub — 個人復古小遊戲大廳 PWA

這是一個零建置依賴（純 HTML5 / CSS / ES Modules）的 **PWA 小遊戲大廳**，串接 **Firebase Authentication + Firestore 雲端排行榜**（離線時自動降級為本機模式），可直接部署到 GitHub Pages 並在手機／電腦上遊玩。

## 收錄遊戲（共 26 款）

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
  - 🧋 珍奶合成杯 (`boba-merge`)
  - 🐠 開心水族箱 3D (`happy-aquarium`)
  - 🍦 擠冰淇淋大師 (`soft-serve`)
  - 🍬 糖果消消樂 (`candy-crush`)
  - 🏀 夜市投籃機 (`arcade-hoops`)
  - 🍔 疊疊漢堡塔 (`burger-stack`)
  - 🕳️ 吞噬黑洞 (`snack-hole`)
- **⚡ 反應競速**
  - 🐭 夜市抓偷吃鼠 (`night-mouse`)
  - ⚡ 極速反應王 (`reflex-duel`)
  - 🏃 手速極限衝刺賽 (`speed-mash`)
  - 🏎️ 公路賽車競速 (`road-fighter`)
- **🧋 台灣特色**
  - 🛗 深夜電梯守則 (`night-elevator`)
  - 🎣 夜市撈金魚 (`goldfish-scoop`)
  - 🛵 台北機車瀑布 (`scooter-rush`)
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

## Firebase Firestore 安全規則

專案根目錄附有 [`firestore.rules`](./firestore.rules)，請至 Firebase Console → **Firestore Database** → **規則（Rules）** 貼上發布，以保護排行榜只能由本人寫入且分數不可倒退。
