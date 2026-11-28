# Arcade Hub — 個人復古小遊戲大廳 PWA

這是一個零建置依賴（純 HTML5 / CSS / ES Modules）的 **PWA 小遊戲大廳**，串接 **Firebase Authentication + Firestore 雲端排行榜**（離線時自動降級為本機模式），可直接部署到 GitHub Pages 並在手機／電腦上遊玩。

## 收錄遊戲（共 12 款）

- **🕹️ 紅白機經典**
  1. 🫧 **泡泡龍** (`bubble-bobble`)：六角網格三消、牆壁反射瞄準、懸空掉落加分
  2. 📍 **復古彈珠檯** (`retro-pinball`)：雙側擋板物理彈射、保險桿連擊、2X 加倍通道
  3. 🎖️ **坦克大戰** (`battle-city`)：磚牆鋼板地形、保護老鷹基地、多波次敵坦 AI
  4. 🛸 **復古打磚塊** (`arkanoid`)：多層彩磚、加長／多球分裂／雷射道具
  5. 🟡 **小精靈迷宮** (`pac-maze`)：能量豆、大力丸反擊幽靈連擊加分
  6. 👾 **太空侵略者** (`space-invaders`)：編隊推進俯衝射擊、可損毀掩體、神祕飛碟
  7. 🐍 **霓虹貪食蛇** (`snake`)
  8. 🧱 **霓虹打磚塊** (`brick-breaker`)
- **⚡ 反應競速**
  9. ⚡ **極速反應王** (`reflex-duel`)：綠燈搶拍、閃現目標、假動作防誤觸
  10. 🏃 **手速極限衝刺賽** (`speed-mash`)：20 秒極限連打／交替衝刺與電腦競速
  11. 🏎️ **公路賽車競速** (`road-fighter`)：高速閃避車流與油漬、搶吃燃料罐
- **🇹🇼 台灣知識**
  12. 🧋 **台灣小知識＆看圖猜店家** (`taiwan-trivia`)：夜市美食／地標冷知識＋自繪 SVG 看圖猜連鎖店

## 本機啟動與檢查

```powershell
# 語法與 12 款遊戲介面驗證
npm run check

# 啟動本地伺服器
npm run dev
# 或使用 Python：python -m http.server 8080
```

## Firebase Firestore 安全規則

專案根目錄附有 [`firestore.rules`](./firestore.rules)，請至 Firebase Console → **Firestore Database** → **規則（Rules）** 貼上發布，以保護排行榜只能由本人寫入且分數不可倒退。
