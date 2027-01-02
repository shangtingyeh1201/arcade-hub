import { getFirebaseServices } from '../../core/firebase.js';

/**
 * 連線。雲端（Firestore）只用來找房間和牽線，牌局資料盡量由玩家的裝置直接互傳，省雲端額度；
 * 有些網路不能直接互連，就自動改成透過雲端傳。
 *
 *   mj_rooms/{房主 uid}            房間：房號、幾個人、還開不開放
 *   mj_rooms/{房主 uid}/in/{uid}   玩家寫給房主
 *   mj_rooms/{房主 uid}/out/{uid}  房主寫給玩家（只有本人讀得到，所以看不到別人的牌）
 */
const COL = 'mj_rooms';
const LIFE = 10 * 60 * 1000; // 房主沒有續約，房間 10 分鐘後失效
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

export class NetError extends Error {}

const explain = (err) => {
  if (err instanceof NetError) return err;
  if (err?.code === 'permission-denied') return new NetError('連線對戰還沒開通，請站長更新雲端規則');
  if (err?.code === 'resource-exhausted') return new NetError('今天的雲端額度用完了，明天再來');
  return new NetError('連不上雲端，請檢查網路');
};

async function cloud() {
  const fb = await getFirebaseServices();
  if (!fb.online) throw new NetError('現在沒有網路，只能玩單機');
  await fb.auth.authStateReady?.();
  if (!fb.auth.currentUser) throw new NetError('請先回大廳登入雲端帳號');
  return { fb, fs: fb.fsMod, db: fb.db, uid: fb.auth.currentUser.uid };
}

/** 等網路路徑都找到，連線資料一次寫完，不用來回寫很多次雲端 */
const gathered = (pc) =>
  new Promise((done) => {
    if (pc.iceGatheringState === 'complete') return done();
    const timer = setTimeout(done, 2500);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        done();
      }
    });
  });

/** 目前開放的房間 */
export async function listRooms() {
  try {
    const { fs, db, uid } = await cloud();
    const got = await fs.getDocs(fs.query(fs.collection(db, COL), fs.where('until', '>', Date.now()), fs.limit(12)));
    return got.docs.map((d) => d.data()).filter((r) => r.open && r.host !== uid).slice(0, 4);
  } catch (err) {
    throw explain(err);
  }
}

/** 開房間。onMessage(uid, 內容) 收到玩家的訊息 */
export async function hostRoom({ name, onMessage, onError }) {
  try {
    const { fs, db, uid } = await cloud();
    const room = fs.doc(db, COL, uid);
    const rid = Math.random().toString(36).slice(2, 10);
    let code = '';
    for (let i = 0; i < 4 && !code; i++) {
      const c = String(1000 + Math.floor(Math.random() * 9000));
      const same = await fs.getDocs(fs.query(fs.collection(db, COL), fs.where('code', '==', c), fs.limit(1)));
      if (!same.docs.some((d) => d.data().until > Date.now() && d.id !== uid)) code = c;
    }
    if (!code) throw new NetError('房間太多了，請再試一次');
    const info = { host: uid, rid, code, name, n: 1, open: true, until: Date.now() + LIFE };
    await fs.setDoc(room, info);
    const peers = new Map();
    let closed = false;
    const fail = (err) => closed || onError?.(explain(err));
    const renew = setInterval(() => fs.updateDoc(room, { until: Date.now() + LIFE }).catch(fail), LIFE / 2);

    const byCloud = (id, p) => {
      if (closed) return;
      fs.setDoc(fs.doc(db, COL, uid, 'out', id), { rid, sid: p.sid, n: p.n, d: p.last || '', sdp: p.sdp || '' }).catch(fail);
    };
    const send = (id, msg) => {
      const p = peers.get(id);
      if (!p) return;
      p.n++;
      p.last = JSON.stringify(msg);
      if (p.dc?.readyState === 'open') p.dc.send(JSON.stringify({ n: p.n, d: p.last }));
      else byCloud(id, p);
    };
    const receive = (id, p, n, d) => {
      if (n <= p.seen || !d) return;
      p.seen = n;
      onMessage(id, JSON.parse(d));
    };
    async function answer(id, p, offer) {
      try {
        p.pc?.close();
        const pc = new RTCPeerConnection(ICE);
        p.pc = pc;
        pc.ondatachannel = ({ channel }) => {
          channel.onopen = () => {
            p.dc = channel;
          };
          channel.onmessage = (e) => {
            const q = JSON.parse(e.data);
            receive(id, p, q.n, q.d);
          };
          channel.onclose = () => {
            if (p.dc !== channel) return;
            p.dc = null;
            byCloud(id, p); // 直接連線斷了，改走雲端
          };
        };
        await pc.setRemoteDescription({ type: 'offer', sdp: offer });
        await pc.setLocalDescription(await pc.createAnswer());
        await gathered(pc);
        if (closed || p.pc !== pc) return;
        p.sdp = pc.localDescription.sdp;
        p.n++;
        byCloud(id, p);
      } catch {
        // 這個裝置不支援直接連線，就一直走雲端
      }
    }
    const stop = fs.onSnapshot(fs.collection(db, COL, uid, 'in'), (snap) => {
      for (const ch of snap.docChanges()) {
        const d = ch.doc.data();
        if (ch.type === 'removed' || d.rid !== rid) continue;
        const id = ch.doc.id;
        let p = peers.get(id);
        if (!p || p.sid !== d.sid) {
          p?.pc?.close();
          p = { sid: d.sid, seen: 0, n: p?.n || 0, last: '', dc: null, pc: null, sdp: '' };
          peers.set(id, p);
        }
        receive(id, p, d.n, d.d);
        if (d.sdp && p.offer !== d.sdp) {
          p.offer = d.sdp;
          answer(id, p, d.sdp);
        }
      }
    }, fail);

    const api = {
      uid,
      code,
      send,
      drop: (id) => {
        peers.get(id)?.pc?.close();
        peers.delete(id);
        fs.deleteDoc(fs.doc(db, COL, uid, 'in', id)).catch(() => {});
      },
      direct: () => [...peers.values()].filter((p) => p.dc).length,
      update: (n, open) => fs.updateDoc(room, { n, open, until: Date.now() + LIFE }).catch(fail),
      close() {
        if (closed) return;
        for (const id of peers.keys()) send(id, { t: 'closed' });
        closed = true;
        clearInterval(renew);
        window.removeEventListener('pagehide', api.close);
        stop();
        fs.deleteDoc(room).catch(() => {});
        const all = [...peers.entries()];
        // 留一點時間讓「房主離開」送出去，再收拾雲端
        setTimeout(() => {
          for (const [id, p] of all) {
            p.pc?.close();
            for (const box of ['in', 'out']) fs.deleteDoc(fs.doc(db, COL, uid, box, id)).catch(() => {});
          }
        }, 1500);
      }
    };
    window.addEventListener('pagehide', api.close);
    return api;
  } catch (err) {
    throw explain(err);
  }
}

/** 用房號加入。onMessage(內容) 收到房主的訊息 */
export async function joinRoom({ code, hello, onMessage, onError }) {
  try {
    const { fs, db, uid } = await cloud();
    const got = await fs.getDocs(fs.query(fs.collection(db, COL), fs.where('code', '==', code), fs.limit(3)));
    const room = got.docs.map((d) => d.data()).find((r) => r.until > Date.now());
    if (!room) throw new NetError('找不到這個房間');
    if (room.host === uid) throw new NetError('這是你自己開的房間');
    const inbox = fs.doc(db, COL, room.host, 'in', uid);
    const sid = Math.random().toString(36).slice(2, 10);
    let n = 0;
    let seen = -1;
    let dc = null;
    let sdp = '';
    let closed = false;
    const fail = (err) => closed || onError?.(explain(err));
    const byCloud = (d) => fs.setDoc(inbox, { rid: room.rid, sid, n, d, sdp }).catch(fail);
    const send = (msg) => {
      if (closed) return;
      n++;
      const d = JSON.stringify(msg);
      if (dc?.readyState === 'open') dc.send(JSON.stringify({ n, d }));
      else byCloud(d);
    };
    const receive = (k, d) => {
      if (k <= seen || !d || closed) return;
      seen = k;
      onMessage(JSON.parse(d));
    };
    let pc = null;
    try {
      pc = new RTCPeerConnection(ICE);
      const ch = pc.createDataChannel('mj');
      ch.onopen = () => {
        dc = ch;
      };
      ch.onmessage = (e) => {
        const q = JSON.parse(e.data);
        receive(q.n, q.d);
      };
      ch.onclose = () => {
        if (dc !== ch) return;
        dc = null;
        send({ t: 'hello', ...hello });
      };
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc);
      sdp = pc.localDescription.sdp;
    } catch {
      pc = null;
    }
    let answered = false;
    // 先登記再聽：房主回覆的文件要等登記之後才有
    n++;
    await fs.setDoc(inbox, { rid: room.rid, sid, n, d: JSON.stringify({ t: 'hello', ...hello }), sdp });
    const stop = fs.onSnapshot(fs.doc(db, COL, room.host, 'out', uid), (snap) => {
      const d = snap.data();
      if (!d || d.rid !== room.rid || d.sid !== sid) return; // 上一次連線留下的不算
      if (d.sdp && pc && !answered) {
        answered = true;
        pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }).catch(() => {});
      }
      receive(d.n, d.d);
    }, fail);
    const api = {
      uid,
      send,
      direct: () => Boolean(dc),
      close() {
        if (closed) return;
        send({ t: 'bye' });
        closed = true;
        window.removeEventListener('pagehide', api.close);
        stop();
        setTimeout(() => pc?.close(), 800);
      }
    };
    window.addEventListener('pagehide', api.close);
    return api;
  } catch (err) {
    throw explain(err);
  }
}
