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

let sdkPromise = null;

export async function getFirebaseServices() {
  if (!sdkPromise) {
    sdkPromise = (async () => {
      try {
        const [appMod, authMod, fsMod] = await Promise.all([
          import(`${SDK_BASE}/firebase-app.js`),
          import(`${SDK_BASE}/firebase-auth.js`),
          import(`${SDK_BASE}/firebase-firestore.js`)
        ]);

        const app = appMod.getApps().length
          ? appMod.getApp()
          : appMod.initializeApp(FIREBASE_CONFIG);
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
