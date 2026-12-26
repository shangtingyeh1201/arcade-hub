import { leaderboard } from './leaderboard.js';
import { nicknameToKey, isAdminUser } from './auth.js';
import { sound } from './sound.js';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderLeaderboardRows(listEl, rows, currentNickname = '', { canDelete = false } = {}) {
  const meKey = currentNickname ? nicknameToKey(currentNickname) : '';
  if (!rows || rows.length === 0) {
    listEl.innerHTML = '<li class="lb-empty">目前還沒有紀錄，快來搶下第一名！</li>';
    return;
  }

  listEl.innerHTML = rows
    .map((r, i) => {
      const rank = i + 1;
      const key = r.nicknameKey || nicknameToKey(r.nickname);
      const isMe = meKey && key === meKey;
      return `
        <li class="lb-row ${isMe ? 'lb-me' : ''}">
          <span class="lb-rank" data-rank="${rank}">${rank}</span>
          <span class="lb-name">${escapeHtml(r.nickname)}${isMe ? ' (你)' : ''}</span>
          <span class="lb-score">${Number(r.score).toLocaleString()}</span>
          ${
            canDelete
              ? `<button type="button" class="lb-del-btn" data-doc-id="${escapeHtml(r.docId || '')}" data-uid="${escapeHtml(r.uid || '')}" data-key="${escapeHtml(key)}" data-nick="${escapeHtml(r.nickname)}" title="刪除此排行紀錄" aria-label="刪除 ${escapeHtml(r.nickname)}">🗑️</button>`
              : ''
          }
        </li>
      `;
    })
    .join('');
}

export function initLeaderboardModal(games, getCurrentUser) {
  const modal = document.getElementById('leaderboard-modal');
  const selectEl = document.getElementById('lb-game-select');
  const listEl = document.getElementById('lb-modal-list');
  const btnOpen = document.getElementById('btn-open-leaderboard');
  const btnClose = document.getElementById('lb-close');

  // 水族箱在自己的頁面計分，不會有大廳的排行榜，不列進選單
  selectEl.innerHTML = games
    .filter((g) => !g.externalUrl)
    .map((g) => `<option value="${g.id}">${escapeHtml(g.title)}</option>`)
    .join('');

  let boardSeq = 0; // 快速切換遊戲時，只顯示最後選的那一款

  async function loadGameBoard(gameId) {
    const seq = ++boardSeq;
    listEl.innerHTML = '<li class="lb-empty">載入排行榜中...</li>';
    const rows = await leaderboard.getTop(gameId, 10);
    if (seq !== boardSeq) return;
    const user = getCurrentUser();
    renderLeaderboardRows(listEl, rows, user?.nickname || '', { canDelete: isAdminUser(user) });
  }

  function open(gameId = games[0]?.id) {
    if (gameId) selectEl.value = gameId;
    modal.classList.remove('hidden');
    loadGameBoard(selectEl.value);
  }

  function close() {
    modal.classList.add('hidden');
  }

  btnOpen.addEventListener('click', () => {
    sound.playClick();
    open();
  });

  btnClose.addEventListener('click', () => {
    sound.playClick();
    close();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) close();
  });

  selectEl.addEventListener('change', () => {
    sound.playClick();
    loadGameBoard(selectEl.value);
  });

  listEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('.lb-del-btn');
    if (!btn) return;
    const user = getCurrentUser();
    if (!isAdminUser(user)) return;

    const nick = btn.dataset.nick || '該玩家';
    const ok = window.confirm(`確定要從此遊戲排行榜移除「${nick}」的分數紀錄嗎？`);
    if (!ok) return;

    btn.disabled = true;
    try {
      await leaderboard.deleteScore(selectEl.value, {
        docId: btn.dataset.docId,
        uid: btn.dataset.uid,
        nicknameKey: btn.dataset.key,
        nickname: btn.dataset.nick
      });
      sound.playScore();
      await loadGameBoard(selectEl.value);
    } catch (err) {
      sound.playHit();
      window.alert(err?.message || '刪除失敗，請稍後再試');
      btn.disabled = false;
    }
  });

  return { open, close };
}
