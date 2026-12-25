/**
 * Firebase 初始化與延遲載入模組
 * 使用官方 ES Module CDN，離線或受限環境下會優雅降級為本機模式。
 */

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCH6vmeavAtgxuSJBv4J1ridyQhMMTGiz8',
  authDomain: 'my-mini-arcade.firebaseapp.com',
  projectId: 'my-mini-arcade',
  storageBucket: 'my-mini-arcade.firebasestorage.app',
  messagingSenderId: '208860033345',
  appId: '1:208860033345:web:95b74487bac22353e2f1c0',
  measurementId: 'G-XFM4380YZM'
};

const SDK_BASE = 'https://www.gstatic.com/firebasejs/11.0.2';

// 瀏覽器依 app 名稱分開存登入。同網址的開心水族箱用的是預設名稱，
// 大廳要有自己的名稱，兩邊的登入才不會互相蓋掉。
const HUB_APP_NAME = 'arcade-hub';

let sdkPromise = null;

const loginKey = (appName) => `firebase:authUser:${FIREBASE_CONFIG.apiKey}:${appName}`;

const idbResult = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/**
 * 大廳以前也用預設名稱。把已登入的大廳玩家搬到新位置，更新後不必重新登入；水族箱帳號不動。
 *
 * 直接搬 SDK 存在 IndexedDB 的紀錄，不啟動預設 app 來搬：SDK 一啟動就會重新驗證裡面的帳號，
 * 伺服器暫時出錯時會把它登出，等於大廳又影響到水族箱。
 */
async function moveLegacyLogin() {
  const open = indexedDB.open('firebaseLocalStorageDb');
  open.onupgradeneeded = () => {
    // 這個瀏覽器還沒登入過：建立和 SDK 相同的結構
    open.result.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' });
  };
  const db = await idbResult(open);
  try {
    const store = db.transaction('firebaseLocalStorage', 'readwrite').objectStore('firebaseLocalStorage');
    const legacy = await idbResult(store.get(loginKey('[DEFAULT]')));
    // 大廳帳號的格式見 auth.js 的 nicknameToEmail；水族箱是 …@aquarium.arcade-hub.local
    if (!legacy?.value?.email?.endsWith('@arcade-hub.local')) return;
    const current = await idbResult(store.get(loginKey(HUB_APP_NAME)));
    if (!current) store.put({ ...legacy, fbase_key: loginKey(HUB_APP_NAME) });
    store.delete(legacy.fbase_key);
  } finally {
    db.close();
  }
}

export async function getFirebaseServices() {
  if (!sdkPromise) {
    sdkPromise = (async () => {
      try {
        const [appMod, authMod, fsMod] = await Promise.all([
          import(`${SDK_BASE}/firebase-app.js`),
          import(`${SDK_BASE}/firebase-auth.js`),
          import(`${SDK_BASE}/firebase-firestore.js`)
        ]);

        // getAuth 一啟動就會讀取登入紀錄，要先搬完
        await moveLegacyLogin().catch((err) => {
          console.warn('[Firebase] 舊的大廳登入沒有搬成功，下次開啟會再試:', err);
        });

        const app = appMod.initializeApp(FIREBASE_CONFIG, HUB_APP_NAME);
        const auth = authMod.getAuth(app);
        const db = fsMod.getFirestore(app);

        return {
          online: true,
          app,
          auth,
          db,
          appMod,
          authMod,
          fsMod
        };
      } catch (err) {
        console.warn('[Firebase] 無法載入雲端 SDK，切換為本機離線模式:', err);
        return { online: false };
      }
    })();
  }
  return sdkPromise;
}
