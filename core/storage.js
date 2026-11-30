const STORAGE_KEY = 'arcade_hub_save_v1';

const defaultState = {
  soundEnabled: true,
  games: {} // { [gameId]: { highScore: number, playCount: number, lastPlayed: number } }
};

function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    return {
      soundEnabled: parsed.soundEnabled !== false,
      games: parsed.games && typeof parsed.games === 'object' ? parsed.games : {},
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : []
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function writeState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 忽略隱私模式或空間不足錯誤
  }
}

export const storage = {
  isSoundEnabled() {
    return readState().soundEnabled;
  },

  setSoundEnabled(enabled) {
    const state = readState();
    state.soundEnabled = Boolean(enabled);
    writeState(state);
  },

  getGameStats(gameId) {
    const state = readState();
    return state.games[gameId] || { highScore: 0, playCount: 0, lastPlayed: 0 };
  },

  recordPlay(gameId) {
    const state = readState();
    const current = state.games[gameId] || { highScore: 0, playCount: 0, lastPlayed: 0 };
    current.playCount += 1;
    current.lastPlayed = Date.now();
    state.games[gameId] = current;
    writeState(state);
    return current;
  },

  /**
   * 紀錄結束分數，並回傳是否刷新最高分
   */
  recordScore(gameId, score) {
    const safeScore = Math.max(0, Math.floor(Number(score) || 0));
    const state = readState();
    const current = state.games[gameId] || { highScore: 0, playCount: 0, lastPlayed: 0 };
    const isNewRecord = safeScore > current.highScore;
    if (isNewRecord) {
      current.highScore = safeScore;
    }
    current.lastPlayed = Date.now();
    state.games[gameId] = current;
    writeState(state);
    return {
      highScore: current.highScore,
      isNewRecord
    };
  },

  getFavorites() {
    return readState().favorites || [];
  },

  isFavorite(gameId) {
    return (readState().favorites || []).includes(gameId);
  },

  toggleFavorite(gameId) {
    const state = readState();
    const set = new Set(state.favorites || []);
    if (set.has(gameId)) set.delete(gameId);
    else set.add(gameId);
    state.favorites = Array.from(set);
    writeState(state);
    return set.has(gameId);
  },

  getSummary(gameIds) {
    const state = readState();
    let totalPlays = 0;
    let totalHighScore = 0;
    for (const id of gameIds) {
      const stats = state.games[id];
      if (stats) {
        totalPlays += stats.playCount || 0;
        totalHighScore += stats.highScore || 0;
      }
    }
    return { totalPlays, totalHighScore };
  }
};
