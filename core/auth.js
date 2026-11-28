import { getFirebaseServices } from './firebase.js';

const LOCAL_USERS_KEY = 'arcade_hub_users_v1';
const LOCAL_SESSION_KEY = 'arcade_hub_session_v1';

export function normalizeNickname(raw) {
  return String(raw || '').trim().normalize('NFKC');
}

export function nicknameToKey(nickname) {
  return normalizeNickname(nickname).toLowerCase();
}

function nicknameToEmail(nickname) {
  const key = nicknameToKey(nickname);
  const bytes = new TextEncoder().encode(key);
  let hex = '';
  for (const b of bytes) {
    hex += b.toString(16).padStart(2, '0');
  }
  return `u_${hex}@arcade-hub.local`;
}

// ==================== Local Fallback Helpers ====================
function readLocalUsers() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeLocalUsers(users) {
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore
  }
}

function saveSession(session) {
  try {
    if (session) {
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(LOCAL_SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

function readSession() {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  if (window.crypto?.subtle) {
    const keyMat = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(saltHex),
        iterations: 50000,
        hash: 'SHA-256'
      },
      keyMat,
      256
    );
    return Array.from(new Uint8Array(bits))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback simple hash if subtle unavailable
  let h = 2166136261;
  const str = `${saltHex}:${password}`;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function randomSalt() {
  const arr = new Uint8Array(12);
  if (window.crypto?.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function localLoginOrRegister(nickname, password) {
  const key = nicknameToKey(nickname);
  const users = readLocalUsers();
  const existing = users[key];

  if (!existing) {
    const salt = randomSalt();
    const hash = await hashPassword(password, salt);
    const uid = `local_${key}`;
    users[key] = { uid, nickname, salt, hash, createdAt: Date.now() };
    writeLocalUsers(users);
    const user = { uid, nickname, mode: 'local' };
    saveSession(user);
    return { status: 'registered', user };
  }

  const hash = await hashPassword(password, existing.salt);
  if (hash !== existing.hash) {
    throw new Error('暱稱已被使用，請輸入正確密碼或更換暱稱');
  }

  const user = { uid: existing.uid, nickname: existing.nickname, mode: 'local' };
  saveSession(user);
  return { status: 'logged-in', user };
}

// ==================== Public Auth API ====================
let currentUser = readSession();
let authListeners = [];

function notifyListeners() {
  for (const cb of authListeners) {
    try {
      cb(currentUser);
    } catch {
      // ignore
    }
  }
}

export const authService = {
  getCurrentUser() {
    return currentUser;
  },

  onChange(cb) {
    authListeners.push(cb);
    return () => {
      authListeners = authListeners.filter((fn) => fn !== cb);
    };
  },

  async init() {
    const fb = await getFirebaseServices();
    if (!fb.online) return currentUser;

    return new Promise((resolve) => {
      let settled = false;
      fb.authMod.onAuthStateChanged(fb.auth, (fbUser) => {
        if (fbUser) {
          const cached = readSession();
          const nickname =
            fbUser.displayName || cached?.nickname || '玩家';
          currentUser = {
            uid: fbUser.uid,
            nickname,
            mode: 'cloud'
          };
          saveSession(currentUser);
        } else if (currentUser?.mode === 'cloud') {
          currentUser = null;
          saveSession(null);
        }
        notifyListeners();
        if (!settled) {
          settled = true;
          resolve(currentUser);
        }
      });
    });
  },

  async loginOrRegister(rawNickname, rawPassword) {
    const nickname = normalizeNickname(rawNickname);
    const password = String(rawPassword || '');

    if (nickname.length < 2 || nickname.length > 16) {
      throw new Error('暱稱長度須為 2 至 16 個字元');
    }
    if (password.length < 6) {
      throw new Error('密碼長度至少須 6 個字元');
    }

    const fb = await getFirebaseServices();
    if (!fb.online) {
      const res = await localLoginOrRegister(nickname, password);
      currentUser = res.user;
      notifyListeners();
      return res;
    }

    const email = nicknameToEmail(nickname);
    const { auth, authMod } = fb;

    try {
      // 先嘗試註冊：若暱稱未被使用，直接建立帳號並自動登入
      const cred = await authMod.createUserWithEmailAndPassword(auth, email, password);
      await authMod.updateProfile(cred.user, { displayName: nickname });
      currentUser = { uid: cred.user.uid, nickname, mode: 'cloud' };
      saveSession(currentUser);
      notifyListeners();
      return { status: 'registered', user: currentUser };
    } catch (err) {
      if (err?.code === 'auth/email-already-in-use') {
        // 暱稱已存在 -> 嘗試以密碼登入
        try {
          const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
          const resolvedName = cred.user.displayName || nickname;
          currentUser = { uid: cred.user.uid, nickname: resolvedName, mode: 'cloud' };
          saveSession(currentUser);
          notifyListeners();
          return { status: 'logged-in', user: currentUser };
        } catch (signInErr) {
          if (
            signInErr?.code === 'auth/wrong-password' ||
            signInErr?.code === 'auth/invalid-credential'
          ) {
            throw new Error('暱稱已被使用，請輸入正確密碼或更換暱稱');
          }
          if (signInErr?.code === 'auth/too-many-requests') {
            throw new Error('嘗試次數過多，請稍後再試');
          }
          throw new Error(`登入失敗：${signInErr?.message || '請稍後再試'}`);
        }
      }

      if (err?.code === 'auth/network-request-failed') {
        // 離線狀態降級使用本機帳號驗證
        const res = await localLoginOrRegister(nickname, password);
        currentUser = res.user;
        notifyListeners();
        return res;
      }

      throw new Error(`註冊失敗：${err?.message || '請稍後再試'}`);
    }
  },

  async logout() {
    const fb = await getFirebaseServices();
    if (fb.online) {
      try {
        await fb.authMod.signOut(fb.auth);
      } catch {
        // ignore
      }
    }
    currentUser = null;
    saveSession(null);
    notifyListeners();
  }
};
