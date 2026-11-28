import { getFirebaseServices } from './firebase.js';
import { nicknameToKey } from './auth.js';

const LOCAL_LB_KEY = 'arcade_hub_leaderboard_v1';
const PENDING_SYNC_KEY = 'arcade_hub_pending_scores_v1';

function readLocalBoards() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_LB_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeLocalBoards(boards) {
  try {
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(boards));
  } catch {
    // ignore
  }
}

function upsertLocalScore(gameId, { uid, nickname, score, meta }) {
  const boards = readLocalBoards();
  if (!boards[gameId]) boards[gameId] = {};
  const key = nicknameToKey(nickname);
  const existing = boards[gameId][key];
  const safeScore = Math.max(0, Math.floor(Number(score) || 0));

  if (!existing || safeScore > existing.score) {
    boards[gameId][key] = {
      uid: uid || key,
      nickname,
      nicknameKey: key,
      score: safeScore,
      meta: meta || '',
      updatedAt: Date.now()
    };
  }
  writeLocalBoards(boards);
}

function getLocalTop(gameId, limitCount = 10) {
  const boards = readLocalBoards();
  const entries = Object.values(boards[gameId] || {});
  entries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.updatedAt || 0) - (b.updatedAt || 0);
  });
  return entries.slice(0, limitCount);
}

function queuePendingScore(item) {
  try {
    const list = JSON.parse(localStorage.getItem(PENDING_SYNC_KEY) || '[]');
    list.push(item);
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(list.slice(-50)));
  } catch {
    // ignore
  }
}

export const leaderboard = {
  /**
   * 寫入玩家在指定遊戲的分數（同暱稱只保留最高分）
   */
  async submitScore(gameId, user, score, meta = '') {
    if (!user || !user.nickname) return { synced: false };

    const safeScore = Math.max(0, Math.floor(Number(score) || 0));
    const entry = {
      uid: user.uid,
      nickname: user.nickname,
      nicknameKey: nicknameToKey(user.nickname),
      score: safeScore,
      meta: String(meta || ''),
      updatedAt: Date.now()
    };

    // 先寫入本機快取，確保即時顯示
    upsertLocalScore(gameId, entry);

    const fb = await getFirebaseServices();
    if (!fb.online || user.mode !== 'cloud' || !fb.auth.currentUser) {
      if (user.mode === 'cloud') queuePendingScore({ gameId, ...entry });
      return { synced: false };
    }

    try {
      const { db, fsMod } = fb;
      const docRef = fsMod.doc(db, 'leaderboards', gameId, 'scores', fb.auth.currentUser.uid);
      const snap = await fsMod.getDoc(docRef);
      const prevScore = snap.exists() ? Number(snap.data().score) || 0 : -1;

      if (safeScore >= prevScore) {
        await fsMod.setDoc(docRef, {
          uid: fb.auth.currentUser.uid,
          nickname: user.nickname,
          nicknameKey: entry.nicknameKey,
          score: safeScore,
          meta: entry.meta,
          updatedAt: fsMod.serverTimestamp()
        });
      }
      return { synced: true };
    } catch (err) {
      console.warn('[Leaderboard] 雲端寫入失敗，暫存本機:', err);
      queuePendingScore({ gameId, ...entry });
      return { synced: false };
    }
  },

  /**
   * 讀取指定遊戲的前 N 名排行榜
   */
  async getTop(gameId, limitCount = 10) {
    const fb = await getFirebaseServices();
    if (!fb.online) {
      return getLocalTop(gameId, limitCount);
    }

    try {
      const { db, fsMod } = fb;
      const colRef = fsMod.collection(db, 'leaderboards', gameId, 'scores');
      const q = fsMod.query(
        colRef,
        fsMod.orderBy('score', 'desc'),
        fsMod.limit(limitCount)
      );
      const snap = await fsMod.getDocs(q);
      const rows = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        rows.push({
          uid: d.uid || docSnap.id,
          nickname: d.nickname || '匿名玩家',
          nicknameKey: d.nicknameKey || nicknameToKey(d.nickname || ''),
          score: Number(d.score) || 0,
          meta: d.meta || '',
          updatedAt: d.updatedAt?.toMillis ? d.updatedAt.toMillis() : Date.now()
        });
      });

      // 合併本機尚未同步的最高分
      const localRows = getLocalTop(gameId, limitCount);
      const merged = new Map();
      for (const r of [...rows, ...localRows]) {
        const key = r.nicknameKey || nicknameToKey(r.nickname);
        const prev = merged.get(key);
        if (!prev || r.score > prev.score) {
          merged.set(key, r);
        }
      }
      return Array.from(merged.values())
        .sort((a, b) => b.score - a.score || (a.updatedAt || 0) - (b.updatedAt || 0))
        .slice(0, limitCount);
    } catch (err) {
      console.warn('[Leaderboard] 雲端讀取失敗，改用本機快取:', err);
      return getLocalTop(gameId, limitCount);
    }
  },

  async flushPending(user) {
    if (!user || user.mode !== 'cloud') return;
    let list = [];
    try {
      list = JSON.parse(localStorage.getItem(PENDING_SYNC_KEY) || '[]');
    } catch {
      return;
    }
    if (!list.length) return;

    const remaining = [];
    for (const item of list) {
      const res = await this.submitScore(item.gameId, user, item.score, item.meta);
      if (!res.synced) remaining.push(item);
    }
    try {
      localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(remaining));
    } catch {
      // ignore
    }
  }
};
