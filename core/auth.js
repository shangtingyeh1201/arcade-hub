import { getFirebaseServices } from './firebase.js';

const LOCAL_USERS_KEY = 'arcade_hub_users_v1';
const LOCAL_SESSION_KEY = 'arcade_hub_session_v1';
const LOCAL_CONFIG_KEY = 'arcade_hub_auth_config_v1';

export const ADMIN_ACCOUNT_KEY = 'admin';

export const AVATAR_CHOICES = [
  '🕹️', '👾', '🦊', '🐱', '🐼',
  '🐸', '🦄', '🚀', '⭐', '🍦'
];

export const DEFAULT_AVATAR = '🕹️';

export function sanitizeAvatar(raw) {
  const str = String(raw || '').trim();
  if (AVATAR_CHOICES.includes(str)) return str;
  return DEFAULT_AVATAR;
}

export function normalizeNickname(raw) {
  return String(raw || '').trim().normalize('NFKC');
}

export function nicknameToKey(nickname) {
  return normalizeNickname(nickname).toLowerCase();
}

export function isAdminUser(user) {
  return Boolean(user && (user.role === 'admin' || nicknameToKey(user.nickname) === ADMIN_ACCOUNT_KEY));
}

function toTimestampMs(val) {
  if (!val) return 0;
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val <= 0) return 0;
    return val < 1e11 ? Math.round(val * 1000) : val;
  }
  if (typeof val?.toMillis === 'function') {
    const ms = val.toMillis();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof val?.seconds === 'number') {
    return Math.round(val.seconds * 1000);
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function nicknameToEmail(nickname, authVersion = 0) {
  const key = nicknameToKey(nickname);
  const bytes = new TextEncoder().encode(key);
  let hex = '';
  for (const b of bytes) {
    hex += b.toString(16).padStart(2, '0');
  }
  return authVersion > 0
    ? `u_${hex}_v${authVersion}@arcade-hub.local`
    : `u_${hex}@arcade-hub.local`;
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

function readLocalConfig() {
  try {
    const raw = localStorage.getItem(LOCAL_CONFIG_KEY);
    if (!raw) return { allowSelfRegister: false };
    const parsed = JSON.parse(raw);
    return { allowSelfRegister: Boolean(parsed.allowSelfRegister) };
  } catch {
    return { allowSelfRegister: false };
  }
}

function writeLocalConfig(cfg) {
  try {
    localStorage.setItem(LOCAL_CONFIG_KEY, JSON.stringify(cfg));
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

// ==================== Crypto Helpers (Salted PBKDF2-SHA256) ====================
async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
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
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// ==================== Firestore Directory Helpers ====================
async function fetchCloudConfig(fb) {
  try {
    const ref = fb.fsMod.doc(fb.db, 'hub_config', 'auth');
    const snap = await fb.fsMod.getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return { allowSelfRegister: Boolean(data.allowSelfRegister) };
    }
  } catch {
    // Fallback if rules not yet deployed or offline
  }
  return { allowSelfRegister: false };
}

async function fetchCloudUser(fb, key) {
  try {
    const ref = fb.fsMod.doc(fb.db, 'hub_users', key);
    const snap = await fb.fsMod.getDoc(ref);
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
}

async function upsertCloudUser(fb, key, data) {
  const ref = fb.fsMod.doc(fb.db, 'hub_users', key);
  await fb.fsMod.setDoc(ref, data, { merge: true });
}

async function ensureFirebaseAuthSession(fb, nickname, password, authVersion = 0) {
  const email = nicknameToEmail(nickname, authVersion);
  const { auth, authMod } = fb;
  try {
    const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
    return cred.user;
  } catch (err) {
    if (
      err?.code === 'auth/user-not-found' ||
      err?.code === 'auth/invalid-credential'
    ) {
      // Admin-created account or reset authVersion: create its Firebase Auth mirror
      const cred = await authMod.createUserWithEmailAndPassword(auth, email, password);
      await authMod.updateProfile(cred.user, { displayName: nickname });
      return cred.user;
    }
    throw err;
  }
}

// ==================== Local Fallback Auth ====================
async function localLoginOrRegister(nickname, password, options = {}) {
  const { mode = 'auto', avatar } = options;
  const key = nicknameToKey(nickname);
  const users = readLocalUsers();
  const cfg = readLocalConfig();
  const existing = users[key];
  const now = Date.now();

  if (mode === 'register') {
    if (key === ADMIN_ACCOUNT_KEY) {
      throw new Error('admin 為系統保留帳號，請直接從登入分頁登入');
    }
    if (!cfg.allowSelfRegister) {
      throw new Error('目前尚未開放自由註冊，請聯繫系統管理員開通帳號');
    }
    if (existing && !existing.deleted) {
      throw new Error('此帳號／暱稱已被註冊，請直接登入或換一個名稱');
    }
    if (existing?.deleted) {
      throw new Error('此帳號已被系統管理員停用，請換一個名稱或聯繫管理員');
    }
  }

  if (!existing || existing.deleted) {
    if (existing?.deleted) {
      throw new Error('此帳號已被系統管理員刪除，請聯繫管理員');
    }
    if (mode === 'login' && key !== ADMIN_ACCOUNT_KEY) {
      throw new Error('查無此帳號，請確認拼字或切換至「註冊」建立新帳號');
    }
    if (key !== ADMIN_ACCOUNT_KEY && !cfg.allowSelfRegister) {
      throw new Error('目前僅限系統管理員建立帳號，請聯繫管理員開通');
    }
    const salt = randomSalt();
    const passwordHash = await hashPassword(password, salt);
    const uid = `local_${key}`;
    const role = key === ADMIN_ACCOUNT_KEY ? 'admin' : 'user';
    const chosenAvatar = sanitizeAvatar(avatar);
    users[key] = {
      key,
      uid,
      nickname,
      avatar: chosenAvatar,
      role,
      disabled: false,
      deleted: false,
      salt,
      passwordHash,
      hash: passwordHash,
      authVersion: 0,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now
    };
    writeLocalUsers(users);
    const user = { uid, nickname, avatar: chosenAvatar, role, mode: 'local' };
    saveSession(user);
    return { status: 'registered', user };
  }

  if (existing.disabled) {
    throw new Error('此帳號已被系統管理員停權，請聯繫管理員');
  }

  const storedHash = existing.passwordHash || existing.hash;
  const hash = await hashPassword(password, existing.salt);
  if (hash !== storedHash) {
    throw new Error('帳號或密碼錯誤，請重新確認');
  }

  existing.lastLoginAt = now;
  existing.role = existing.role || (key === ADMIN_ACCOUNT_KEY ? 'admin' : 'user');
  writeLocalUsers(users);
  const user = {
    uid: existing.uid,
    nickname: existing.nickname,
    avatar: sanitizeAvatar(existing.avatar),
    role: existing.role,
    mode: 'local'
  };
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

  isAdmin() {
    return isAdminUser(currentUser);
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
      fb.authMod.onAuthStateChanged(fb.auth, async (fbUser) => {
        if (fbUser) {
          const cached = readSession();
          const nickname = fbUser.displayName || cached?.nickname || '玩家';
          const key = nicknameToKey(nickname);
          const hubDoc = await fetchCloudUser(fb, key);

          if (hubDoc?.disabled || hubDoc?.deleted) {
            // Admin disabled or deleted this account -> force sign out
            try { await fb.authMod.signOut(fb.auth); } catch { /* ignore */ }
            currentUser = null;
            saveSession(null);
          } else {
            const role = hubDoc?.role || (key === ADMIN_ACCOUNT_KEY ? 'admin' : 'user');
            const now = Date.now();
            // 若為舊玩家（尚未寫入 hub_users）或管理員首次同步，自動補建雲端目錄資料
            if (!hubDoc) {
              try {
                await upsertCloudUser(fb, key, {
                  key,
                  uid: fbUser.uid,
                  nickname,
                  role,
                  disabled: false,
                  authVersion: 0,
                  createdAt: now,
                  updatedAt: now,
                  lastLoginAt: now
                });
              } catch {
                // ignore if rules not published yet
              }
            }
            currentUser = {
              uid: fbUser.uid,
              nickname: hubDoc?.nickname || nickname,
              avatar: sanitizeAvatar(hubDoc?.avatar || cached?.avatar),
              role,
              mode: 'cloud'
            };
            saveSession(currentUser);
          }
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

  async getAuthPolicy() {
    const fb = await getFirebaseServices();
    if (!fb.online) {
      return readLocalConfig();
    }
    const cfg = await fetchCloudConfig(fb);
    writeLocalConfig(cfg);
    return cfg;
  },

  async login(rawNickname, rawPassword) {
    return this.loginOrRegister(rawNickname, rawPassword, { mode: 'login' });
  },

  async register(rawNickname, rawPassword, options = {}) {
    return this.loginOrRegister(rawNickname, rawPassword, {
      mode: 'register',
      avatar: options.avatar
    });
  },

  async loginOrRegister(rawNickname, rawPassword, options = {}) {
    const { mode = 'auto', avatar } = options;
    const nickname = normalizeNickname(rawNickname);
    const password = String(rawPassword || '');
    const key = nicknameToKey(nickname);

    if (nickname.length < 2 || nickname.length > 16) {
      throw new Error('帳號／暱稱長度須為 2 至 16 個字元');
    }
    if (password.length < 6) {
      throw new Error('密碼長度至少須 6 個字元');
    }
    if (mode === 'register' && key === ADMIN_ACCOUNT_KEY) {
      throw new Error('admin 為系統保留帳號，請直接從登入分頁登入');
    }

    const fb = await getFirebaseServices();
    if (!fb.online) {
      const res = await localLoginOrRegister(nickname, password, { mode, avatar });
      currentUser = res.user;
      notifyListeners();
      return res;
    }

    const now = Date.now();
    const { auth, authMod } = fb;

    try {
      const hubDoc = await fetchCloudUser(fb, key);

      // 0) Explicit register mode: prevent overwriting existing accounts
      if (mode === 'register') {
        const cfg = await fetchCloudConfig(fb);
        writeLocalConfig(cfg);
        if (!cfg.allowSelfRegister) {
          throw new Error('目前尚未開放自由註冊，請聯繫系統管理員開通帳號');
        }
        if (hubDoc && !hubDoc.deleted) {
          throw new Error('此帳號／暱稱已被註冊，請直接登入或換一個名稱');
        }
        if (hubDoc?.deleted) {
          throw new Error('此帳號已被系統管理員停用，請換一個名稱或聯繫管理員');
        }

        const chosenAvatar = sanitizeAvatar(avatar);
        const legacyEmail = nicknameToEmail(nickname, 0);
        let cred;
        try {
          cred = await authMod.createUserWithEmailAndPassword(auth, legacyEmail, password);
        } catch (regErr) {
          if (regErr?.code === 'auth/email-already-in-use') {
            throw new Error('此帳號／暱稱已被註冊，請切換至「登入」分頁登入');
          }
          throw regErr;
        }
        await authMod.updateProfile(cred.user, { displayName: nickname });
        const salt = randomSalt();
        const passwordHash = await hashPassword(password, salt);
        try {
          await upsertCloudUser(fb, key, {
            key,
            uid: cred.user.uid,
            nickname,
            avatar: chosenAvatar,
            role: 'user',
            disabled: false,
            deleted: false,
            salt,
            passwordHash,
            authVersion: 0,
            createdAt: now,
            updatedAt: now,
            lastLoginAt: now
          });
        } catch {
          // ignore
        }
        currentUser = {
          uid: cred.user.uid,
          nickname,
          avatar: chosenAvatar,
          role: 'user',
          mode: 'cloud'
        };
        saveSession(currentUser);
        notifyListeners();
        return { status: 'registered', user: currentUser };
      }

      // 1) Existing managed record in hub_users
      if (hubDoc) {
        if (hubDoc.deleted) {
          throw new Error('此帳號已被系統管理員刪除，請聯繫管理員');
        }
        if (hubDoc.disabled) {
          throw new Error('此帳號已被系統管理員停權，請聯繫管理員');
        }
        if (hubDoc.passwordHash && hubDoc.salt) {
          const computed = await hashPassword(password, hubDoc.salt);
          if (computed !== hubDoc.passwordHash) {
            throw new Error('帳號或密碼錯誤，請重新確認');
          }
          const authVersion = Number(hubDoc.authVersion) || 0;
          const fbUser = await ensureFirebaseAuthSession(fb, hubDoc.nickname || nickname, password, authVersion);
          const role = hubDoc.role || (key === ADMIN_ACCOUNT_KEY ? 'admin' : 'user');
          try {
            await upsertCloudUser(fb, key, { uid: fbUser.uid, lastLoginAt: now, updatedAt: now });
          } catch {
            // ignore
          }
          currentUser = {
            uid: fbUser.uid,
            nickname: hubDoc.nickname || nickname,
            avatar: sanitizeAvatar(hubDoc.avatar),
            role,
            mode: 'cloud'
          };
          saveSession(currentUser);
          notifyListeners();
          return { status: 'logged-in', user: currentUser };
        }
        // Legacy auto-synced hub_users doc without passwordHash yet -> verify via Firebase Auth and backfill hash
        const legacyEmail = nicknameToEmail(hubDoc.nickname || nickname, 0);
        const cred = await authMod.signInWithEmailAndPassword(auth, legacyEmail, password);
        const salt = randomSalt();
        const passwordHash = await hashPassword(password, salt);
        const role = hubDoc.role || (key === ADMIN_ACCOUNT_KEY ? 'admin' : 'user');
        try {
          await upsertCloudUser(fb, key, {
            uid: cred.user.uid,
            salt,
            passwordHash,
            lastLoginAt: now,
            updatedAt: now
          });
        } catch {
          // ignore
        }
        currentUser = {
          uid: cred.user.uid,
          nickname: hubDoc.nickname || nickname,
          avatar: sanitizeAvatar(hubDoc.avatar),
          role,
          mode: 'cloud'
        };
        saveSession(currentUser);
        notifyListeners();
        return { status: 'logged-in', user: currentUser };
      }

      // 2) First-time System Admin activation (`admin`)
      if (key === ADMIN_ACCOUNT_KEY) {
        let fbUser;
        try {
          const cred = await authMod.createUserWithEmailAndPassword(auth, nicknameToEmail(nickname, 0), password);
          await authMod.updateProfile(cred.user, { displayName: nickname });
          fbUser = cred.user;
        } catch (err) {
          if (err?.code === 'auth/email-already-in-use') {
            const cred = await authMod.signInWithEmailAndPassword(auth, nicknameToEmail(nickname, 0), password);
            fbUser = cred.user;
          } else {
            throw err;
          }
        }
        const salt = randomSalt();
        const passwordHash = await hashPassword(password, salt);
        try {
          await upsertCloudUser(fb, key, {
            key,
            uid: fbUser.uid,
            nickname,
            avatar: '🛡️',
            role: 'admin',
            disabled: false,
            salt,
            passwordHash,
            authVersion: 0,
            createdAt: now,
            updatedAt: now,
            lastLoginAt: now
          });
          await fb.fsMod.setDoc(
            fb.fsMod.doc(fb.db, 'hub_config', 'auth'),
            { allowSelfRegister: false, updatedAt: now, updatedBy: key },
            { merge: true }
          );
        } catch {
          // Even if Firestore rules aren't deployed yet, allow admin login
        }
        currentUser = { uid: fbUser.uid, nickname, avatar: '🛡️', role: 'admin', mode: 'cloud' };
        saveSession(currentUser);
        notifyListeners();
        return { status: 'registered', user: currentUser };
      }

      // 3) Check if this is a legacy Firebase Auth user (registered before hub_users existed)
      const legacyEmail = nicknameToEmail(nickname, 0);
      try {
        const cred = await authMod.signInWithEmailAndPassword(auth, legacyEmail, password);
        const resolvedName = cred.user.displayName || nickname;
        const salt = randomSalt();
        const passwordHash = await hashPassword(password, salt);
        try {
          await upsertCloudUser(fb, key, {
            key,
            uid: cred.user.uid,
            nickname: resolvedName,
            avatar: DEFAULT_AVATAR,
            role: 'user',
            disabled: false,
            salt,
            passwordHash,
            authVersion: 0,
            createdAt: now,
            updatedAt: now,
            lastLoginAt: now
          });
        } catch {
          // ignore
        }
        currentUser = {
          uid: cred.user.uid,
          nickname: resolvedName,
          avatar: DEFAULT_AVATAR,
          role: 'user',
          mode: 'cloud'
        };
        saveSession(currentUser);
        notifyListeners();
        return { status: 'logged-in', user: currentUser };
      } catch (legacyErr) {
        if (legacyErr?.code === 'auth/wrong-password') {
          throw new Error('帳號或密碼錯誤，請重新確認');
        }
        // Not an existing legacy user -> handle login-only vs auto-register
      }

      if (mode === 'login') {
        throw new Error('查無此帳號，請確認拼字或切換至「註冊」建立新帳號');
      }

      // 4) Brand-new user (legacy auto mode): enforce allowSelfRegister policy
      const cfg = await fetchCloudConfig(fb);
      if (!cfg.allowSelfRegister) {
        throw new Error('目前僅限系統管理員建立帳號，請聯繫管理員開通');
      }

      const chosenAvatar = sanitizeAvatar(avatar);
      const cred = await authMod.createUserWithEmailAndPassword(auth, legacyEmail, password);
      await authMod.updateProfile(cred.user, { displayName: nickname });
      const salt = randomSalt();
      const passwordHash = await hashPassword(password, salt);
      try {
        await upsertCloudUser(fb, key, {
          key,
          uid: cred.user.uid,
          nickname,
          avatar: chosenAvatar,
          role: 'user',
          disabled: false,
          deleted: false,
          salt,
          passwordHash,
          authVersion: 0,
          createdAt: now,
          updatedAt: now,
          lastLoginAt: now
        });
      } catch {
        // ignore
      }
      currentUser = {
        uid: cred.user.uid,
        nickname,
        avatar: chosenAvatar,
        role: 'user',
        mode: 'cloud'
      };
      saveSession(currentUser);
      notifyListeners();
      return { status: 'registered', user: currentUser };
    } catch (err) {
      if (err?.code === 'auth/network-request-failed') {
        const res = await localLoginOrRegister(nickname, password, { mode, avatar });
        currentUser = res.user;
        notifyListeners();
        return res;
      }
      if (err?.code === 'auth/too-many-requests') {
        throw new Error('嘗試次數過多，請稍後再試');
      }
      if (err?.code === 'auth/invalid-credential' || err?.code === 'auth/wrong-password') {
        throw new Error('帳號或密碼錯誤，請重新確認');
      }
      throw err instanceof Error ? err : new Error('登入失敗，請稍後再試');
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

// ==================== Admin Management API ====================
function assertAdmin() {
  if (!isAdminUser(currentUser)) {
    throw new Error('權限不足：僅系統管理員（admin）可執行此操作');
  }
}

function wrapFirestoreError(err) {
  if (err?.code === 'permission-denied') {
    return new Error('雲端權限尚未更新：請先將最新 firestore.rules 發布至 Firebase Console！');
  }
  return err instanceof Error ? err : new Error('操作失敗，請稍後再試');
}

async function ensureAdminDoc(fb) {
  if (!fb.online || !fb.auth.currentUser) return;
  const existing = await fetchCloudUser(fb, ADMIN_ACCOUNT_KEY);
  if (!existing || existing.uid !== fb.auth.currentUser.uid) {
    const now = Date.now();
    await upsertCloudUser(fb, ADMIN_ACCOUNT_KEY, {
      key: ADMIN_ACCOUNT_KEY,
      uid: fb.auth.currentUser.uid,
      nickname: currentUser?.nickname || 'admin',
      role: 'admin',
      disabled: false,
      authVersion: Number(existing?.authVersion) || 0,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      lastLoginAt: now
    });
  }
}

export const adminService = {
  async getAuthConfig() {
    assertAdmin();
    const fb = await getFirebaseServices();
    if (!fb.online || currentUser?.mode === 'local') {
      return readLocalConfig();
    }
    return fetchCloudConfig(fb);
  },

  async setAllowSelfRegister(allowed) {
    assertAdmin();
    const allowSelfRegister = Boolean(allowed);
    const fb = await getFirebaseServices();
    if (!fb.online || currentUser?.mode === 'local') {
      writeLocalConfig({ allowSelfRegister });
      return { allowSelfRegister };
    }
    try {
      await ensureAdminDoc(fb);
      await fb.fsMod.setDoc(
        fb.fsMod.doc(fb.db, 'hub_config', 'auth'),
        { allowSelfRegister, updatedAt: Date.now(), updatedBy: currentUser.nickname },
        { merge: true }
      );
      return { allowSelfRegister };
    } catch (err) {
      throw wrapFirestoreError(err);
    }
  },

  async listUsers(gameIds = []) {
    assertAdmin();
    const fb = await getFirebaseServices();
    if (!fb.online || currentUser?.mode === 'local') {
      const users = readLocalUsers();
      return Object.values(users)
        .map((u) => ({
          key: u.key || nicknameToKey(u.nickname),
          uid: u.uid,
          nickname: u.nickname,
          role: u.role || (nicknameToKey(u.nickname) === ADMIN_ACCOUNT_KEY ? 'admin' : 'user'),
          disabled: Boolean(u.disabled),
          legacy: false,
          gamesPlayed: 0,
          totalScore: 0,
          createdAt: u.createdAt || 0,
          updatedAt: u.updatedAt || 0,
          lastLoginAt: u.lastLoginAt || 0
        }))
        .sort((a, b) => (b.role === 'admin') - (a.role === 'admin') || (b.lastLoginAt || 0) - (a.lastLoginAt || 0));
    }

    try {
      try { await ensureAdminDoc(fb); } catch { /* surface below if rules blocked */ }

      const map = new Map();
      const deletedKeys = new Set();

      // 1) Read managed accounts from hub_users
      const snap = await fb.fsMod.getDocs(fb.fsMod.collection(fb.db, 'hub_users'));
      snap.forEach((docSnap) => {
        const u = docSnap.data();
        const key = u.key || docSnap.id;
        if (u.deleted) {
          deletedKeys.add(key);
          return;
        }
        map.set(key, {
          key,
          uid: u.uid || '',
          nickname: u.nickname || docSnap.id,
          role: u.role || (docSnap.id === ADMIN_ACCOUNT_KEY ? 'admin' : 'user'),
          disabled: Boolean(u.disabled),
          legacy: !u.passwordHash,
          gamesPlayed: 0,
          totalScore: 0,
          createdAt: toTimestampMs(u.createdAt),
          updatedAt: toTimestampMs(u.updatedAt),
          lastLoginAt: toTimestampMs(u.lastLoginAt)
        });
      });

      // 2) Scan all game leaderboards to discover legacy players & aggregate stats
      if (Array.isArray(gameIds) && gameIds.length > 0) {
        const lbResults = await Promise.allSettled(
          gameIds.map((gid) => fb.fsMod.getDocs(fb.fsMod.collection(fb.db, 'leaderboards', gid, 'scores')))
        );
        for (const res of lbResults) {
          if (res.status !== 'fulfilled') continue;
          res.value.forEach((docSnap) => {
            const d = docSnap.data();
            const nick = normalizeNickname(d.nickname || '');
            if (!nick) return;
            const key = nicknameToKey(nick);
            if (deletedKeys.has(key)) return;
            const scoreVal = Math.max(0, Number(d.score) || 0);
            const ts = toTimestampMs(d.updatedAt);

            let entry = map.get(key);
            if (!entry) {
              entry = {
                key,
                uid: d.uid || docSnap.id,
                nickname: nick,
                role: key === ADMIN_ACCOUNT_KEY ? 'admin' : 'user',
                disabled: false,
                legacy: true,
                gamesPlayed: 0,
                totalScore: 0,
                createdAt: ts,
                updatedAt: ts,
                lastLoginAt: ts
              };
              map.set(key, entry);
            }
            entry.gamesPlayed += 1;
            entry.totalScore += scoreVal;
            if (!entry.uid && (d.uid || docSnap.id)) entry.uid = d.uid || docSnap.id;
            if (ts > (entry.lastLoginAt || 0)) entry.lastLoginAt = ts;
            if (!entry.createdAt || (ts > 0 && ts < entry.createdAt)) entry.createdAt = ts;
          });
        }
      }

      return Array.from(map.values()).sort(
        (a, b) =>
          (b.role === 'admin') - (a.role === 'admin') ||
          (b.lastLoginAt || 0) - (a.lastLoginAt || 0) ||
          (b.totalScore || 0) - (a.totalScore || 0)
      );
    } catch (err) {
      throw wrapFirestoreError(err);
    }
  },

  async createUser(rawNickname, rawPassword) {
    assertAdmin();
    const nickname = normalizeNickname(rawNickname);
    const password = String(rawPassword || '');
    const key = nicknameToKey(nickname);

    if (nickname.length < 2 || nickname.length > 16) {
      throw new Error('帳號／暱稱長度須為 2 至 16 個字元');
    }
    if (password.length < 6) {
      throw new Error('初始密碼長度至少須 6 個字元');
    }
    if (key === ADMIN_ACCOUNT_KEY) {
      throw new Error('無法重複建立系統管理員帳號');
    }

    const salt = randomSalt();
    const passwordHash = await hashPassword(password, salt);
    const now = Date.now();
    const record = {
      key,
      uid: `pending_${key}`,
      nickname,
      role: 'user',
      disabled: false,
      salt,
      passwordHash,
      authVersion: 1,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: 0
    };

    const fb = await getFirebaseServices();
    if (!fb.online || currentUser?.mode === 'local') {
      const users = readLocalUsers();
      if (users[key]) throw new Error(`帳號「${nickname}」已存在`);
      users[key] = { ...record, hash: passwordHash };
      writeLocalUsers(users);
      return record;
    }

    try {
      await ensureAdminDoc(fb);
      const existing = await fetchCloudUser(fb, key);
      if (existing && !existing.deleted) throw new Error(`帳號「${nickname}」已存在`);
      const nextVersion = (Number(existing?.authVersion) || 0) + 1;
      await upsertCloudUser(fb, key, {
        ...record,
        deleted: false,
        authVersion: nextVersion
      });
      return record;
    } catch (err) {
      throw wrapFirestoreError(err);
    }
  },

  async resetUserPassword(key, rawNewPassword, fallbackNickname = '') {
    assertAdmin();
    const password = String(rawNewPassword || '');
    if (password.length < 6) {
      throw new Error('新密碼長度至少須 6 個字元');
    }

    const salt = randomSalt();
    const passwordHash = await hashPassword(password, salt);
    const now = Date.now();

    const fb = await getFirebaseServices();
    if (!fb.online || currentUser?.mode === 'local') {
      const users = readLocalUsers();
      if (!users[key]) throw new Error('找不到該帳號');
      users[key].salt = salt;
      users[key].passwordHash = passwordHash;
      users[key].hash = passwordHash;
      users[key].authVersion = (Number(users[key].authVersion) || 0) + 1;
      users[key].updatedAt = now;
      writeLocalUsers(users);
      return true;
    }

    try {
      await ensureAdminDoc(fb);
      const existing = await fetchCloudUser(fb, key);
      const nextVersion = (Number(existing?.authVersion) || 0) + 1;
      await upsertCloudUser(fb, key, {
        key,
        nickname: existing?.nickname || fallbackNickname || key,
        role: existing?.role || (key === ADMIN_ACCOUNT_KEY ? 'admin' : 'user'),
        disabled: Boolean(existing?.disabled),
        uid: existing?.uid || `pending_${key}`,
        salt,
        passwordHash,
        authVersion: nextVersion,
        createdAt: existing?.createdAt || now,
        updatedAt: now
      });
      return true;
    } catch (err) {
      throw wrapFirestoreError(err);
    }
  },

  async setUserDisabled(key, disabled, fallbackNickname = '') {
    assertAdmin();
    if (key === ADMIN_ACCOUNT_KEY) {
      throw new Error('無法停權系統管理員帳號');
    }

    const fb = await getFirebaseServices();
    if (!fb.online || currentUser?.mode === 'local') {
      const users = readLocalUsers();
      if (!users[key]) throw new Error('找不到該帳號');
      users[key].disabled = Boolean(disabled);
      users[key].updatedAt = Date.now();
      writeLocalUsers(users);
      return true;
    }

    try {
      await ensureAdminDoc(fb);
      const existing = await fetchCloudUser(fb, key);
      const now = Date.now();
      await upsertCloudUser(fb, key, {
        key,
        nickname: existing?.nickname || fallbackNickname || key,
        role: existing?.role || 'user',
        disabled: Boolean(disabled),
        uid: existing?.uid || `pending_${key}`,
        authVersion: Number(existing?.authVersion) || 0,
        createdAt: existing?.createdAt || now,
        updatedAt: now
      });
      return true;
    } catch (err) {
      throw wrapFirestoreError(err);
    }
  },

  async deleteUser(key, fallbackNickname = '') {
    assertAdmin();
    if (key === ADMIN_ACCOUNT_KEY) {
      throw new Error('無法刪除系統管理員帳號');
    }

    const fb = await getFirebaseServices();
    if (!fb.online || currentUser?.mode === 'local') {
      const users = readLocalUsers();
      delete users[key];
      writeLocalUsers(users);
      return true;
    }

    try {
      await ensureAdminDoc(fb);
      const existing = await fetchCloudUser(fb, key);
      const now = Date.now();
      // 使用軟刪除標記（deleted: true, disabled: true），避免舊排行榜紀錄讓帳號復活，並徹底禁止舊帳密再登入
      await upsertCloudUser(fb, key, {
        key,
        nickname: existing?.nickname || fallbackNickname || key,
        role: 'user',
        disabled: true,
        deleted: true,
        deletedAt: now,
        updatedAt: now
      });
      return true;
    } catch (err) {
      throw wrapFirestoreError(err);
    }
  }
};
