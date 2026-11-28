import { createSnakeGame } from './snake/index.js';
import { createBrickBreakerGame } from './brick-breaker/index.js';
import { createTetrisGame } from './tetris/index.js';
import { createFcBubbleBobbleGame } from './fc-bubble-bobble/index.js';
import { createBubbleBobbleGame } from './bubble-bobble/index.js';
import { createRetroPinballGame } from './retro-pinball/index.js';
import { createBattleCityGame } from './battle-city/index.js';
import { createArkanoidGame } from './arkanoid/index.js';
import { createPacMazeGame } from './pac-maze/index.js';
import { createSpaceInvadersGame } from './space-invaders/index.js';
import { createReflexDuelGame } from './reflex-duel/index.js';
import { createSpeedMashGame } from './speed-mash/index.js';
import { createRoadFighterGame } from './road-fighter/index.js';
import { createTaiwanTriviaGame } from './taiwan-trivia/index.js';
import { createTaiwanShopGuessGame } from './taiwan-shop-guess/index.js';

/**
 * 遊戲註冊清單 (Game Registry)
 * category: 'retro' (紅白機經典) | 'reflex' (反應競速) | 'trivia' (台灣知識)
 */
export const GAMES = [
  {
    id: 'tetris',
    title: '經典俄羅斯方塊',
    category: 'retro',
    description: '7-Bag 公平隨機、幽靈落點預覽、Hold 暫存與消行加速挑戰！',
    icon: '🧩',
    theme: 'linear-gradient(135deg, #3b82f6, #a855f7)',
    orientation: 'portrait',
    controls: 'tetris',
    nativeGestures: true,
    hint: '手機：點一下旋轉、左右拖移動、下拖軟降、快速下滑硬降、上滑暫存；鍵盤：←→↓、↑旋轉、空白硬降、C 暫存。',
    create: createTetrisGame
  },
  {
    id: 'fc-bubble-bobble',
    title: 'FC 泡泡龍大冒險',
    category: 'retro',
    description: '經典紅白機 8-bit 橫向平台動作！吐泡困敵、踩泡高跳與連鎖爆破 8 大關卡。',
    icon: '🐲',
    theme: 'linear-gradient(135deg, #22c55e, #0284c7)',
    orientation: 'any',
    controls: 'platformer',
    hint: '方向鍵/WASD 移動與跳躍（按住跳躍踩空泡可高跳），Z/空白鍵/🫧 吐泡泡困敵！',
    create: createFcBubbleBobbleGame
  },
  {
    id: 'bubble-bobble',
    title: '泡泡龍',
    category: 'retro',
    description: '水晶泡泡三消、6 大特製關卡、炸彈/閃電/彩虹泡泡，支援晶透與復古雙風格切換！',
    icon: '🫧',
    theme: 'linear-gradient(135deg, #06b6d4, #3b82f6)',
    orientation: 'portrait',
    controls: 'lr',
    hint: '點擊畫面瞄準發射；按 C 或點擊左下角小泡泡可交換泡泡，右上角可切換晶透／復古風！',
    create: createBubbleBobbleGame
  },
  {
    id: 'retro-pinball',
    title: '復古彈珠檯',
    category: 'retro',
    description: '雙側擋板物理彈射、高分保險桿連擊與 2X 加倍通道。',
    icon: '📍',
    theme: 'linear-gradient(135deg, #f59e0b, #ef4444)',
    orientation: 'portrait',
    controls: 'lr',
    hint: '按住空白鍵/動作鍵蓄力發射彈珠；左右方向鍵或點擊螢幕左右半側控制擋板。',
    create: createRetroPinballGame
  },
  {
    id: 'battle-city',
    title: '坦克大戰',
    category: 'retro',
    description: '磚牆與鋼板地形戰、保護底部老鷹基地與多波次敵坦 AI。',
    icon: '🎖️',
    theme: 'linear-gradient(135deg, #ca8a04, #16a34a)',
    orientation: 'any',
    controls: 'dpad-action',
    hint: 'WASD / 方向鍵移動戰車，空白鍵 / A 鍵開火；撿取星星可升級砲彈擊穿鋼板！',
    create: createBattleCityGame
  },
  {
    id: 'arkanoid',
    title: '復古打磚塊',
    category: 'retro',
    description: 'FC 像素多層彩磚關卡，掉落加長、多球分裂與雷射道具。',
    icon: '🛸',
    theme: 'linear-gradient(135deg, #ec4899, #6366f1)',
    orientation: 'portrait',
    controls: 'lr',
    hint: '左右鍵或滑鼠/手指拖曳滑板接球，空白鍵/點擊發球或發射雷射。',
    create: createArkanoidGame
  },
  {
    id: 'pac-maze',
    title: '小精靈迷宮',
    category: 'retro',
    description: '經典點陣迷宮吃豆，吞下大力丸反擊巡邏幽靈連擊加分。',
    icon: '🟡',
    theme: 'linear-gradient(135deg, #eab308, #2563eb)',
    orientation: 'any',
    controls: 'dpad',
    hint: '方向鍵、WASD、十字鍵或直接滑動螢幕控制轉向，善用左右通道躲避幽靈！',
    create: createPacMazeGame
  },
  {
    id: 'space-invaders',
    title: '太空侵略者',
    category: 'retro',
    description: '外星編隊推進與俯衝射擊、可損毀像素掩體與神祕飛碟。',
    icon: '👾',
    theme: 'linear-gradient(135deg, #10b981, #1d4ed8)',
    orientation: 'portrait',
    controls: 'lr',
    hint: '左右鍵或拖曳移動戰機，空白鍵或點擊發射雷射，擊落俯衝敵機可得雙倍分數！',
    create: createSpaceInvadersGame
  },
  {
    id: 'reflex-duel',
    title: '極速反應王',
    category: 'reflex',
    description: '綠燈搶拍、閃現目標點擊與假動作防誤觸，測驗神經反應毫秒！',
    icon: '⚡',
    theme: 'linear-gradient(135deg, #22c55e, #0d9488)',
    orientation: 'any',
    controls: 'none',
    hint: '看到綠燈或藍色目標立刻點擊（或按空白鍵），遇到紅色「✕ 假動作」千萬別點！',
    create: createReflexDuelGame
  },
  {
    id: 'speed-mash',
    title: '手速極限衝刺賽',
    category: 'reflex',
    description: '限時 20 秒極限連打與左右交替衝刺，挑戰超越電腦跑者！',
    icon: '🏃',
    theme: 'linear-gradient(135deg, #f97316, #db2777)',
    orientation: 'portrait',
    controls: 'lr',
    hint: '快速交替點擊左右踏板（或 ←/→ 鍵）可獲得加速加成，也能連打空白鍵衝刺！',
    create: createSpeedMashGame
  },
  {
    id: 'road-fighter',
    title: '公路賽車競速',
    category: 'reflex',
    description: '俯視角高速閃避車流與油漬，搶吃燃料罐挑戰最遠行駛距離。',
    icon: '🏎️',
    theme: 'linear-gradient(135deg, #ef4444, #f59e0b)',
    orientation: 'portrait',
    controls: 'dpad-action',
    hint: '左右鍵或拖曳閃避車輛與油漬，按住「上 / 動作鍵」渦輪加速，記得吃綠色 F 燃料罐！',
    create: createRoadFighterGame
  },
  {
    id: 'taiwan-trivia',
    title: '台灣小知識大挑戰',
    category: 'trivia',
    description: '夜市美食、台灣地標與在地冷知識 30 題隨機抽考，限時 15 秒搶答！',
    icon: '🧋',
    theme: 'linear-gradient(135deg, #14b8a6, #6366f1)',
    orientation: 'any',
    controls: 'none',
    hint: '每題限時 15 秒，可用滑鼠點擊或鍵盤 1–4 作答，連對可累積倍率加分！',
    create: createTaiwanTriviaGame
  },
  {
    id: 'taiwan-shop-guess',
    title: '看圖猜台灣店家',
    category: 'trivia',
    description: '20 家台灣經典連鎖店自繪招牌幾何配色，3 階段逐步揭曉搶答！',
    icon: '🏪',
    theme: 'linear-gradient(135deg, #f59e0b, #ec4899)',
    orientation: 'any',
    controls: 'none',
    hint: '觀察招牌配色與幾何特徵，越早階段猜對加分越多，可用滑鼠點擊或鍵盤 1–4 作答！',
    create: createTaiwanShopGuessGame
  },
  {
    id: 'snake',
    title: '霓虹貪食蛇',
    category: 'retro',
    description: '經典街機貪食蛇，支援觸控滑動與虛擬方向鍵。',
    icon: '🐍',
    theme: 'linear-gradient(135deg, #0ea5e9, #22c55e)',
    orientation: 'portrait',
    controls: 'dpad',
    hint: '使用方向鍵、底部十字鍵或直接在畫面上滑動控制方向。',
    create: createSnakeGame
  },
  {
    id: 'brick-breaker',
    title: '霓虹打磚塊',
    category: 'retro',
    description: '接住光球擊碎所有磚塊，支援直接手指拖曳與左右鍵。',
    icon: '🧱',
    theme: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
    orientation: 'portrait',
    controls: 'lr',
    hint: '點擊畫面或按發球鍵開始，可用手指直接在畫面上左右拖曳滑板。',
    create: createBrickBreakerGame
  }
];
