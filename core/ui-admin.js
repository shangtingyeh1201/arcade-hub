import { adminService, authService } from './auth.js';
import { sound } from './sound.js';

function formatTime(ts, emptyText = '尚未登入') {
  if (!ts) return emptyText;
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return emptyText;
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return emptyText;
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function initAdminUI(games = []) {
  const gameIds = Array.isArray(games) ? games.map((g) => g.id).filter(Boolean) : [];
  const modal = document.getElementById('admin-modal');
  const btnOpen = document.getElementById('btn-open-admin');
  const btnClose = document.getElementById('btn-close-admin');
  const btnRefresh = document.getElementById('btn-admin-refresh');
  const toggleSelfReg = document.getElementById('admin-allow-register');
  const selfRegStatus = document.getElementById('admin-register-status');
  const createForm = document.getElementById('admin-create-form');
  const createNick = document.getElementById('admin-new-nick');
  const createPass = document.getElementById('admin-new-pass');
  const searchInput = document.getElementById('admin-user-search');
  const summaryEl = document.getElementById('admin-summary');
  const feedbackEl = document.getElementById('admin-feedback');
  const userListEl = document.getElementById('admin-user-list');

  let cachedUsers = [];
  let expandedResetKey = null;

  function showFeedback(msg, isError = false) {
    if (!feedbackEl) return;
    feedbackEl.textContent = msg;
    feedbackEl.classList.remove('hidden', 'is-error', 'is-ok');
    feedbackEl.classList.add(isError ? 'is-error' : 'is-ok');
  }

  function clearFeedback() {
    if (!feedbackEl) return;
    feedbackEl.textContent = '';
    feedbackEl.classList.add('hidden');
  }

  function syncAdminButtonVisibility() {
    if (!btnOpen) return;
    btnOpen.classList.toggle('hidden', !authService.isAdmin());
  }

  function renderUsers() {
    if (!userListEl) return;
    const q = (searchInput?.value || '').trim().toLowerCase();
    const filtered = cachedUsers.filter((u) => {
      if (!q) return true;
      return `${u.nickname} ${u.key} ${u.role}`.toLowerCase().includes(q);
    });

    const activeCount = cachedUsers.filter((u) => !u.disabled).length;
    const disabledCount = cachedUsers.length - activeCount;
    if (summaryEl) {
      summaryEl.textContent = `共 ${cachedUsers.length} 個帳號（正常 ${activeCount} · 停權 ${disabledCount}）`;
    }

    if (filtered.length === 0) {
      userListEl.innerHTML = '<li class="admin-empty">找不到符合條件的帳號。</li>';
      return;
    }

    userListEl.innerHTML = filtered
      .map((u) => {
        const isAdm = u.role === 'admin' || u.key === 'admin';
        const isResetOpen = expandedResetKey === u.key;
        return `
          <li class="admin-user-row ${u.disabled ? 'is-disabled' : ''}" data-key="${escapeHtml(u.key)}">
            <div class="admin-user-main">
              <div class="admin-user-title">
                <strong>${escapeHtml(u.nickname)}</strong>
                <span class="admin-badge ${isAdm ? 'badge-admin' : 'badge-user'}">${isAdm ? '🛡️ 管理員' : '👤 玩家'}</span>
                <span class="admin-badge ${u.disabled ? 'badge-off' : 'badge-ok'}">${u.disabled ? '已停權' : '正常'}</span>
                ${u.legacy && !isAdm ? '<span class="admin-badge badge-user">歷史帳號</span>' : ''}
                ${u.needsReset ? '<span class="admin-badge badge-off">請重設密碼</span>' : ''}
              </div>
              <div class="admin-user-meta">
                <span>遊戲：${u.gamesPlayed || 0} 款 · 總分 ${(u.totalScore || 0).toLocaleString()}</span>
                <span>${u.legacy ? '最早紀錄' : '建立'}：${formatTime(u.createdAt, '歷史帳號')}</span>
                <span>最後活躍：${formatTime(u.lastLoginAt, '尚未登入')}</span>
              </div>
            </div>
            <div class="admin-user-actions">
              <button type="button" class="admin-act-btn" data-action="toggle-reset">🔑 改密碼</button>
              ${
                isAdm
                  ? ''
                  : `<button type="button" class="admin-act-btn ${u.disabled ? 'act-ok' : 'act-warn'}" data-action="toggle-disable">${u.disabled ? '✅ 恢復' : '🚫 停權'}</button>
                     <button type="button" class="admin-act-btn act-danger" data-action="delete">🗑️ 刪除</button>`
              }
            </div>
            ${
              isResetOpen
                ? `<div class="admin-reset-box">
                     <input type="password" class="admin-reset-input" minlength="6" maxlength="32" placeholder="輸入新密碼（至少 6 碼）" autocomplete="new-password" />
                     <button type="button" class="admin-act-btn act-primary" data-action="confirm-reset">確認重設</button>
                     <button type="button" class="admin-act-btn" data-action="cancel-reset">取消</button>
                   </div>`
                : ''
            }
          </li>
        `;
      })
      .join('');
  }

  async function refreshAll() {
    clearFeedback();
    if (userListEl) {
      userListEl.innerHTML = '<li class="admin-empty">讀取帳號清單中...</li>';
    }
    try {
      const [cfg, users] = await Promise.all([
        adminService.getAuthConfig(),
        adminService.listUsers(gameIds)
      ]);
      if (toggleSelfReg) {
        toggleSelfReg.checked = Boolean(cfg.allowSelfRegister);
      }
      if (selfRegStatus) {
        selfRegStatus.textContent = cfg.allowSelfRegister
          ? '目前開放一般玩家自行註冊'
          : '已關閉自由註冊（僅限管理員開帳）';
      }
      cachedUsers = users;
      renderUsers();
    } catch (err) {
      showFeedback(err?.message || '無法讀取管理員資料', true);
      if (userListEl) {
        userListEl.innerHTML = '<li class="admin-empty">讀取失敗，請檢查網路或 Firestore 權限規則。</li>';
      }
    }
  }

  function open() {
    if (!authService.isAdmin() || !modal) return;
    expandedResetKey = null;
    modal.classList.remove('hidden');
    refreshAll();
  }

  function close() {
    if (!modal) return;
    expandedResetKey = null;
    modal.classList.add('hidden');
  }

  btnOpen?.addEventListener('click', () => {
    sound.playClick();
    open();
  });

  btnClose?.addEventListener('click', () => {
    sound.playClick();
    close();
  });

  btnRefresh?.addEventListener('click', () => {
    sound.playClick();
    refreshAll();
  });

  modal?.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });

  searchInput?.addEventListener('input', () => {
    renderUsers();
  });

  toggleSelfReg?.addEventListener('change', async () => {
    const next = toggleSelfReg.checked;
    try {
      await adminService.setAllowSelfRegister(next);
      sound.playScore();
      if (selfRegStatus) {
        selfRegStatus.textContent = next
          ? '目前開放一般玩家自行註冊'
          : '已關閉自由註冊（僅限管理員開帳）';
      }
      showFeedback(next ? '已切換為「開放自由註冊」' : '已切換為「僅限管理員建立帳號」');
    } catch (err) {
      toggleSelfReg.checked = !next;
      sound.playHit();
      showFeedback(err?.message || '更新設定失敗', true);
    }
  });

  createForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFeedback();
    const nick = createNick?.value || '';
    const pass = createPass?.value || '';
    try {
      await adminService.createUser(nick, pass);
      sound.playScore();
      if (createNick) createNick.value = '';
      if (createPass) createPass.value = '';
      showFeedback(`已成功建立帳號「${nick.trim()}」，玩家現在可以直接使用此帳密登入！`);
      await refreshAll();
    } catch (err) {
      sound.playHit();
      showFeedback(err?.message || '建立帳號失敗', true);
    }
  });

  userListEl?.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const row = btn.closest('.admin-user-row');
    const key = row?.dataset.key;
    if (!key) return;
    const user = cachedUsers.find((u) => u.key === key);
    const action = btn.dataset.action;

    if (action === 'toggle-reset') {
      sound.playClick();
      expandedResetKey = expandedResetKey === key ? null : key;
      renderUsers();
      return;
    }

    if (action === 'cancel-reset') {
      sound.playClick();
      expandedResetKey = null;
      renderUsers();
      return;
    }

    if (action === 'confirm-reset') {
      const input = row.querySelector('.admin-reset-input');
      const newPass = input?.value || '';
      try {
        await adminService.resetUserPassword(key, newPass, user?.nickname || key);
        sound.playScore();
        expandedResetKey = null;
        showFeedback(`已重設「${user?.nickname || key}」的密碼，下次登入立即生效！`);
        await refreshAll();
      } catch (err) {
        sound.playHit();
        showFeedback(err?.message || '重設密碼失敗', true);
      }
      return;
    }

    if (action === 'toggle-disable') {
      const nextDisabled = !user?.disabled;
      try {
        await adminService.setUserDisabled(key, nextDisabled, user?.nickname || key);
        sound.playScore();
        showFeedback(nextDisabled ? `已停權「${user?.nickname || key}」` : `已恢復「${user?.nickname || key}」登入權限`);
        await refreshAll();
      } catch (err) {
        sound.playHit();
        showFeedback(err?.message || '更新狀態失敗', true);
      }
      return;
    }

    if (action === 'delete') {
      const ok = window.confirm(`確定要刪除帳號「${user?.nickname || key}」嗎？刪除後該玩家將無法再登入。`);
      if (!ok) return;
      try {
        await adminService.deleteUser(key, user?.nickname || key);
        sound.playScore();
        showFeedback(`已刪除帳號「${user?.nickname || key}」`);
        await refreshAll();
      } catch (err) {
        sound.playHit();
        showFeedback(err?.message || '刪除帳號失敗', true);
      }
    }
  });

  authService.onChange(() => {
    syncAdminButtonVisibility();
    if (!authService.isAdmin()) close();
  });
  syncAdminButtonVisibility();

  return { open, close };
}
