import { leaderboard } from './leaderboard.js';
import { nicknameToKey } from './auth.js';
import { sound } from './sound.js';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderLeaderboardRows(listEl, rows, currentNickname = '') {
  const meKey = currentNickname ? nicknameToKey(currentNickname) : '';
  if (!rows || rows.length === 0) {
    listEl.innerHTML = '<li class="lb-empty">目前還沒有紀錄，快來搶下第一名！</li>';
    return;
  }

  listEl.innerHTML = rows
    .map((r, i) => {
      const rank = i + 1;
      const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
      const isMe = meKey && (r.nicknameKey === meKey || nicknameToKey(r.nickname) === meKey);
      return `
        <li class="lb-row ${isMe ? 'lb-me' : ''}">
          <span class="lb-rank">${medal}</span>
          <span class="lb-name">${escapeHtml(r.nickname)}${isMe ? ' (你)' : ''}</span>
          <span class="lb-score">${Number(r.score).toLocaleString()}</span>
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

  selectEl.innerHTML = games
    .map((g) => `<option value="${g.id}">${g.icon} ${escapeHtml(g.title)}</option>`)
    .join('');

  async function loadGameBoard(gameId) {
    listEl.innerHTML = '<li class="lb-empty">載入排行榜中...</li>';
    const rows = await leaderboard.getTop(gameId, 10);
    const user = getCurrentUser();
    renderLeaderboardRows(listEl, rows, user?.nickname || '');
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

  selectEl.addEventListener('change', () => {
    sound.playClick();
    loadGameBoard(selectEl.value);
  });

  return { open, close };
}
