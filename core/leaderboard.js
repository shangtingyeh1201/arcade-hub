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

function readPendingScores() {
  try {
    const list = JSON.parse(localStorage.getItem(PENDING_SYNC_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** 從待上傳清單移除一筆；每次都重讀清單，上傳途中新加入的紀錄才不會被蓋掉 */
function removePendingScore(item) {
  const list = readPendingScores();
  const same = JSON.stringify(item);
  const at = list.findIndex((x) => JSON.stringify(x) === same);
  if (at < 0) return;
  list.splice(at, 1);
  try {
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

/** 同一台裝置可能有很多人玩：待上傳的分數只能記在原本那位玩家名下 */
function isOwnScore(item, user) {
  if (item?.uid && item.uid === user.uid) return true;
  const key = item?.nicknameKey || nicknameToKey(item?.nickname || '');
  return Boolean(key) && key === nicknameToKey(user.nickname || '');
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
          docId: docSnap.id,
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

  /**
   * 管理員刪除指定遊戲排行榜上的某筆紀錄（同步清除雲端所有同暱稱/UID 文件與本機快取）
   */
  async deleteScore(gameId, { docId = '', uid = '', nicknameKey = '', nickname = '' } = {}) {
    const targetKey = nicknameKey || (nickname ? nicknameToKey(nickname) : '');

    // 1) 移除本機排行榜快取（比對 key、暱稱與 uid）
    const boards = readLocalBoards();
    if (boards[gameId]) {
      for (const [k, v] of Object.entries(boards[gameId])) {
        const vKey = v?.nicknameKey || nicknameToKey(v?.nickname || k);
        if (
          (targetKey && (k === targetKey || vKey === targetKey)) ||
          (uid && v?.uid === uid) ||
          (docId && v?.uid === docId)
        ) {
          delete boards[gameId][k];
        }
      }
      writeLocalBoards(boards);
    }

    // 2) 同步移除待上傳佇列中的同款紀錄
    try {
      const pending = JSON.parse(localStorage.getItem(PENDING_SYNC_KEY) || '[]');
      if (Array.isArray(pending) && pending.length > 0) {
        const filtered = pending.filter((item) => {
          if (item.gameId !== gameId) return true;
          const iKey = item.nicknameKey || nicknameToKey(item.nickname || '');
          if (targetKey && iKey === targetKey) return false;
          if (uid && item.uid === uid) return false;
          return true;
        });
        localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(filtered));
      }
    } catch {
      // ignore
    }

    // 3) 刪除雲端 Firestore 紀錄（含同暱稱的多筆不同 UID 文件）
    const fb = await getFirebaseServices();
    if (!fb.online || !fb.auth.currentUser) return { synced: false };

    try {
      const colRef = fb.fsMod.collection(fb.db, 'leaderboards', gameId, 'scores');
      const idsToDelete = new Set();
      if (docId) idsToDelete.add(docId);
      if (uid) idsToDelete.add(uid);

      // 掃描該遊戲排行榜找出所有同暱稱的文件一併刪除（避免不同 UID 重複殘留）
      if (targetKey) {
        const snap = await fb.fsMod.getDocs(colRef);
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const dKey = d.nicknameKey || nicknameToKey(d.nickname || '');
          if (dKey === targetKey) {
            idsToDelete.add(docSnap.id);
          }
        });
      }

      for (const id of idsToDelete) {
        await fb.fsMod.deleteDoc(fb.fsMod.doc(fb.db, 'leaderboards', gameId, 'scores', id));
      }
      return { synced: true, deletedCount: idsToDelete.size };
    } catch (err) {
      if (err?.code === 'permission-denied') {
        throw new Error('雲端權限不足：請先將含 allow delete 的最新 firestore.rules 發布至 Firebase Console！');
      }
      throw err instanceof Error ? err : new Error('刪除排行榜紀錄失敗');
    }
  },

  async flushPending(user) {
    if (!user || user.mode !== 'cloud') return;
    for (const item of readPendingScores().filter((x) => isOwnScore(x, user))) {
      // 送不出去時 submitScore 會自己放回清單，所以原本那筆一律拿掉
      await this.submitScore(item.gameId, user, item.score, item.meta);
      removePendingScore(item);
    }
  }
};
