import {
  authService,
  AVATAR_CHOICES,
  DEFAULT_AVATAR,
  ADMIN_ACCOUNT_KEY,
  normalizeNickname,
  nicknameToKey
} from './auth.js';
import { sound } from './sound.js';

const AVATAR_LABELS = {
  '🕹️': '街機搖桿',
  '👾': '像素外星人',
  '🦊': '機靈小狐',
  '🐱': '街機貓咪',
  '🐼': '功夫熊貓',
  '🐸': '幸運青蛙',
  '🦄': '夢幻獨角獸',
  '🚀': '極速火箭',
  '⭐': '閃耀之星',
  '🍦': '霜淇淋大師'
};

function evaluatePasswordStrength(pw) {
  if (!pw) return { level: 0, label: '' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (pw.length < 6) return { level: 1, label: '太短（需 6 碼）' };
  if (score <= 1) return { level: 1, label: '偏弱' };
  if (score === 2) return { level: 2, label: '普通' };
  return { level: 3, label: '安全' };
}

export function initAuthUI({ onLoginSuccess }) {
  const modal = document.getElementById('auth-modal');
  const closeXBtn = document.getElementById('auth-close-x');
  const cancelBtn = document.getElementById('auth-cancel');

  const avatarPreview = document.getElementById('auth-avatar-preview');
  const modalTitle = document.getElementById('auth-modal-title');
  const modalSubtitle = document.getElementById('auth-modal-subtitle');

  const tabLogin = document.getElementById('auth-tab-login');
  const tabRegister = document.getElementById('auth-tab-register');
  const gotoRegisterBtn = document.getElementById('btn-goto-register');
  const gotoLoginBtn = document.getElementById('btn-goto-login');

  // Login form elements
  const loginForm = document.getElementById('auth-login-form');
  const loginNick = document.getElementById('auth-login-nick');
  const loginPass = document.getElementById('auth-login-pass');
  const loginError = document.getElementById('auth-login-error');
  const loginSubmit = document.getElementById('auth-login-submit');

  // Register form elements
  const regForm = document.getElementById('auth-register-form');
  const regPolicyBanner = document.getElementById('reg-policy-banner');
  const regFieldsWrap = document.getElementById('reg-fields-wrap');
  const regAvatarGrid = document.getElementById('reg-avatar-grid');
  const regAvatarName = document.getElementById('reg-avatar-name');
  const regNick = document.getElementById('auth-reg-nick');
  const regPass = document.getElementById('auth-reg-pass');
  const regConfirm = document.getElementById('auth-reg-confirm');
  const regNickStatus = document.getElementById('reg-nick-status');
  const regPassStatus = document.getElementById('reg-pass-status');
  const regConfirmStatus = document.getElementById('reg-confirm-status');
  const pwBar1 = document.getElementById('pw-bar-1');
  const pwBar2 = document.getElementById('pw-bar-2');
  const pwBar3 = document.getElementById('pw-bar-3');
  const pwStrengthLabel = document.getElementById('pw-strength-label');
  const regError = document.getElementById('auth-reg-error');
  const regSubmit = document.getElementById('auth-reg-submit');

  // Header user elements
  const userChip = document.getElementById('user-chip');
  const userAvatarEl = document.getElementById('user-avatar-label');
  const userNickEl = document.getElementById('user-nickname-label');
  const btnOpenLogin = document.getElementById('btn-open-login');
  const btnLogout = document.getElementById('btn-logout');

  let pendingCallback = null;
  let currentMode = 'login';
  let selectedAvatar = DEFAULT_AVATAR;
  let allowSelfRegister = null; // null = loading, boolean = loaded

  // ==================== Avatar Picker ====================
  function renderAvatarPicker() {
    if (!regAvatarGrid) return;
    regAvatarGrid.innerHTML = '';
    AVATAR_CHOICES.forEach((emoji) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `avatar-opt${emoji === selectedAvatar ? ' selected' : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', emoji === selectedAvatar ? 'true' : 'false');
      btn.setAttribute('aria-label', AVATAR_LABELS[emoji] || emoji);
      btn.title = AVATAR_LABELS[emoji] || emoji;
      btn.textContent = emoji;
      btn.addEventListener('click', () => {
        sound.playClick();
        selectedAvatar = emoji;
        updateAvatarSelection();
      });
      regAvatarGrid.appendChild(btn);
    });
    updateAvatarSelection();
  }

  function updateAvatarSelection() {
    if (regAvatarGrid) {
      regAvatarGrid.querySelectorAll('.avatar-opt').forEach((btn) => {
        const isSel = btn.textContent === selectedAvatar;
        btn.classList.toggle('selected', isSel);
        btn.setAttribute('aria-checked', isSel ? 'true' : 'false');
      });
    }
    if (regAvatarName) {
      regAvatarName.textContent = AVATAR_LABELS[selectedAvatar] || selectedAvatar;
    }
    if (currentMode === 'register' && avatarPreview) {
      avatarPreview.textContent = selectedAvatar;
    }
  }

  // ==================== Password Toggle ====================
  modal.querySelectorAll('.pw-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const input = document.getElementById(targetId);
      if (!input) return;
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.innerHTML = showing
        ? '<svg class="ic" aria-hidden="true"><use href="#i-eye"/></svg>'
        : '<svg class="ic" aria-hidden="true"><use href="#i-eye-off"/></svg>';
      btn.title = showing ? '顯示密碼' : '隱藏密碼';
      input.focus();
    });
  });

  function resetPasswordVisibility() {
    modal.querySelectorAll('.pw-toggle-btn').forEach((btn) => {
      const input = document.getElementById(btn.dataset.target);
      if (input) input.type = 'password';
      btn.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-eye"/></svg>';
      btn.title = '顯示密碼';
    });
  }

  // ==================== Real-time Register Validation ====================
  function setStatus(el, text, state = '') {
    if (!el) return;
    el.textContent = text;
    el.className = `field-check-status${state ? ` is-${state}` : ''}`;
  }

  function validateRegNick() {
    const val = normalizeNickname(regNick.value);
    if (!val) {
      setStatus(regNickStatus, '2–16 字元');
      return false;
    }
    if (nicknameToKey(val) === ADMIN_ACCOUNT_KEY) {
      setStatus(regNickStatus, '✕ 系統保留字', 'bad');
      return false;
    }
    if (val.length < 2) {
      setStatus(regNickStatus, '✕ 至少 2 個字元', 'bad');
      return false;
    }
    if (val.length > 16) {
      setStatus(regNickStatus, '✕ 最多 16 個字元', 'bad');
      return false;
    }
    setStatus(regNickStatus, '✓ 格式正確', 'ok');
    return true;
  }

  function validateRegPass() {
    const pw = regPass.value;
    const { level, label } = evaluatePasswordStrength(pw);

    [pwBar1, pwBar2, pwBar3].forEach((bar, idx) => {
      if (!bar) return;
      bar.className = 'pw-bar';
      if (level > idx) {
        bar.classList.add(`lvl-${level}`);
      }
    });
    if (pwStrengthLabel) {
      pwStrengthLabel.textContent = label;
      pwStrengthLabel.className = `pw-strength-label${level ? ` lvl-${level}` : ''}`;
    }

    if (!pw) {
      setStatus(regPassStatus, '至少 6 碼');
      return false;
    }
    if (pw.length < 6) {
      setStatus(regPassStatus, `✕ 還差 ${6 - pw.length} 碼`, 'bad');
      return false;
    }
    setStatus(regPassStatus, '✓ 密碼可用', 'ok');
    return true;
  }

  function validateRegConfirm() {
    const pw = regPass.value;
    const cf = regConfirm.value;
    if (!cf) {
      setStatus(regConfirmStatus, '再輸入一次');
      return false;
    }
    if (pw !== cf) {
      setStatus(regConfirmStatus, '✕ 兩次密碼不一致', 'bad');
      return false;
    }
    if (pw.length < 6) {
      setStatus(regConfirmStatus, '✕ 密碼須至少 6 碼', 'bad');
      return false;
    }
    setStatus(regConfirmStatus, '✓ 兩次密碼一致', 'ok');
    return true;
  }

  regNick.addEventListener('input', validateRegNick);
  regPass.addEventListener('input', () => {
    validateRegPass();
    if (regConfirm.value) validateRegConfirm();
  });
  regConfirm.addEventListener('input', validateRegConfirm);

  // ==================== Registration Policy Sync ====================
  function renderPolicyBanner() {
    if (!regPolicyBanner || !regFieldsWrap) return;
    if (allowSelfRegister === null) {
      regPolicyBanner.className = 'reg-policy-banner is-loading';
      regPolicyBanner.textContent = '⏳ 正在確認大廳註冊開放狀態...';
      regFieldsWrap.classList.remove('is-locked');
      regSubmit.disabled = true;
      return;
    }
    if (allowSelfRegister) {
      regPolicyBanner.className = 'reg-policy-banner is-open';
      regPolicyBanner.textContent = '✅ 自由註冊開放中！建立帳號即可同步成績並登上排行榜';
      regFieldsWrap.classList.remove('is-locked');
      regSubmit.disabled = false;
    } else {
      regPolicyBanner.className = 'reg-policy-banner is-closed';
      regPolicyBanner.innerHTML =
        '<strong>🔒 目前已關閉自由註冊</strong><span>系統管理員目前設定為「僅限管理員開帳」，請聯繫管理員開通帳號，或直接切換至登入。</span>';
      regFieldsWrap.classList.add('is-locked');
      regSubmit.disabled = true;
    }
  }

  async function refreshAuthPolicy() {
    allowSelfRegister = null;
    renderPolicyBanner();
    try {
      const cfg = await authService.getAuthPolicy();
      allowSelfRegister = Boolean(cfg.allowSelfRegister);
    } catch {
      allowSelfRegister = false;
    }
    renderPolicyBanner();
  }

  // ==================== Tab Switching ====================
  function setMode(mode, { focus = true } = {}) {
    currentMode = mode === 'register' ? 'register' : 'login';
    const isReg = currentMode === 'register';

    tabLogin.classList.toggle('active', !isReg);
    tabLogin.setAttribute('aria-selected', String(!isReg));
    tabRegister.classList.toggle('active', isReg);
    tabRegister.setAttribute('aria-selected', String(isReg));

    loginForm.classList.toggle('hidden', isReg);
    regForm.classList.toggle('hidden', !isReg);

    loginError.classList.add('hidden');
    regError.classList.add('hidden');

    if (isReg) {
      modalTitle.textContent = '建立新玩家帳號';
      modalSubtitle.textContent = '挑選專屬頭像，開始挑戰 26 款街機小遊戲！';
      avatarPreview.textContent = selectedAvatar;
      avatarPreview.classList.add('is-register');
      refreshAuthPolicy();
      if (focus) setTimeout(() => regNick.focus(), 60);
    } else {
      modalTitle.textContent = '歡迎回到 Arcade Hub';
      modalSubtitle.textContent = '登入帳號同步雲端成績與全站排行榜';
      avatarPreview.textContent = '🕹️';
      avatarPreview.classList.remove('is-register');
      if (focus) setTimeout(() => loginNick.focus(), 60);
    }
  }

  tabLogin.addEventListener('click', () => {
    if (currentMode === 'login') return;
    sound.playClick();
    setMode('login');
  });

  tabRegister.addEventListener('click', () => {
    if (currentMode === 'register') return;
    sound.playClick();
    setMode('register');
  });

  gotoRegisterBtn.addEventListener('click', () => {
    sound.playClick();
    setMode('register');
  });

  gotoLoginBtn.addEventListener('click', () => {
    sound.playClick();
    setMode('login');
  });

  // ==================== Open / Close Modal ====================
  function openModal(onDone = null, initialMode = 'login') {
    pendingCallback = onDone;
    loginError.textContent = '';
    loginError.classList.add('hidden');
    regError.textContent = '';
    regError.classList.add('hidden');
    resetPasswordVisibility();
    modal.classList.remove('hidden');
    setMode(initialMode, { focus: true });
  }

  function closeModal() {
    modal.classList.add('hidden');
    pendingCallback = null;
    resetPasswordVisibility();
  }

  function renderUser(user) {
    if (user) {
      userChip.classList.remove('hidden');
      userNickEl.textContent = user.nickname;
      if (userAvatarEl) {
        userAvatarEl.textContent = user.avatar || (user.role === 'admin' ? '🛡️' : DEFAULT_AVATAR);
      }
      btnOpenLogin.classList.add('hidden');
    } else {
      userChip.classList.add('hidden');
      userNickEl.textContent = '';
      if (userAvatarEl) userAvatarEl.textContent = DEFAULT_AVATAR;
      btnOpenLogin.classList.remove('hidden');
    }
  }

  btnOpenLogin.addEventListener('click', () => {
    sound.playClick();
    openModal(null, 'login');
  });

  closeXBtn.addEventListener('click', () => {
    sound.playClick();
    closeModal();
  });

  cancelBtn.addEventListener('click', () => {
    sound.playClick();
    closeModal();
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      sound.playClick();
      closeModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
      closeModal();
    }
  });

  btnLogout.addEventListener('click', async () => {
    sound.playClick();
    await authService.logout();
  });

  // ==================== Submit: Login ====================
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');

    const nick = normalizeNickname(loginNick.value);
    const pass = loginPass.value;
    if (nick.length < 2 || nick.length > 16) {
      loginError.textContent = '帳號／暱稱長度須為 2 至 16 個字元';
      loginError.classList.remove('hidden');
      loginNick.focus();
      return;
    }
    if (pass.length < 6) {
      loginError.textContent = '密碼長度至少須 6 個字元';
      loginError.classList.remove('hidden');
      loginPass.focus();
      return;
    }

    loginSubmit.disabled = true;
    const origText = loginSubmit.textContent;
    loginSubmit.textContent = '驗證登入中...';

    try {
      const res = await authService.login(nick, pass);
      sound.playScore();
      loginPass.value = '';
      const cb = pendingCallback;
      closeModal();
      if (onLoginSuccess) onLoginSuccess(res);
      if (cb) cb(res.user);
    } catch (err) {
      sound.playHit();
      loginError.textContent = err?.message || '登入失敗，請重試';
      loginError.classList.remove('hidden');
    } finally {
      loginSubmit.disabled = false;
      loginSubmit.textContent = origText;
    }
  });

  // ==================== Submit: Register ====================
  regForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    regError.classList.add('hidden');

    if (allowSelfRegister === false) {
      regError.textContent = '目前尚未開放自由註冊，請聯繫系統管理員開通帳號';
      regError.classList.remove('hidden');
      return;
    }

    const okNick = validateRegNick();
    const okPass = validateRegPass();
    const okConfirm = validateRegConfirm();
    if (!okNick) {
      regError.textContent = '請檢查帳號／暱稱格式（2–16 字元，且不可為 admin）';
      regError.classList.remove('hidden');
      regNick.focus();
      return;
    }
    if (!okPass) {
      regError.textContent = '密碼長度至少須 6 個字元';
      regError.classList.remove('hidden');
      regPass.focus();
      return;
    }
    if (!okConfirm) {
      regError.textContent = '兩次輸入的密碼不一致，請重新確認';
      regError.classList.remove('hidden');
      regConfirm.focus();
      return;
    }

    regSubmit.disabled = true;
    const origText = regSubmit.textContent;
    regSubmit.textContent = '建立帳號中...';

    try {
      const res = await authService.register(regNick.value, regPass.value, {
        avatar: selectedAvatar
      });
      sound.playScore();
      regPass.value = '';
      regConfirm.value = '';
      validateRegPass();
      validateRegConfirm();
      const cb = pendingCallback;
      closeModal();
      if (onLoginSuccess) onLoginSuccess(res);
      if (cb) cb(res.user);
    } catch (err) {
      sound.playHit();
      regError.textContent = err?.message || '註冊失敗，請重試';
      regError.classList.remove('hidden');
    } finally {
      regSubmit.disabled = allowSelfRegister === false;
      regSubmit.textContent = origText;
    }
  });

  renderAvatarPicker();
  authService.onChange(renderUser);
  renderUser(authService.getCurrentUser());

  return {
    openModal,
    closeModal,
    requireAuth(onAuthed) {
      const user = authService.getCurrentUser();
      if (user) {
        onAuthed(user);
      } else {
        openModal(onAuthed, 'login');
      }
    }
  };
}
