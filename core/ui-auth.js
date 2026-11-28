import { authService } from './auth.js';
import { sound } from './sound.js';

export function initAuthUI({ onLoginSuccess }) {
  const modal = document.getElementById('auth-modal');
  const form = document.getElementById('auth-form');
  const inputNick = document.getElementById('auth-nickname');
  const inputPass = document.getElementById('auth-password');
  const errorEl = document.getElementById('auth-error');
  const submitBtn = document.getElementById('auth-submit');
  const cancelBtn = document.getElementById('auth-cancel');
  const userChip = document.getElementById('user-chip');
  const userNickEl = document.getElementById('user-nickname-label');
  const btnOpenLogin = document.getElementById('btn-open-login');
  const btnLogout = document.getElementById('btn-logout');

  let pendingCallback = null;

  function openModal(onDone = null) {
    pendingCallback = onDone;
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
    modal.classList.remove('hidden');
    setTimeout(() => inputNick.focus(), 50);
  }

  function closeModal() {
    modal.classList.add('hidden');
    pendingCallback = null;
  }

  function renderUser(user) {
    if (user) {
      userChip.classList.remove('hidden');
      userNickEl.textContent = user.nickname;
      btnOpenLogin.classList.add('hidden');
    } else {
      userChip.classList.add('hidden');
      userNickEl.textContent = '';
      btnOpenLogin.classList.remove('hidden');
    }
  }

  btnOpenLogin.addEventListener('click', () => {
    sound.playClick();
    openModal();
  });

  cancelBtn.addEventListener('click', () => {
    sound.playClick();
    closeModal();
  });

  btnLogout.addEventListener('click', async () => {
    sound.playClick();
    await authService.logout();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.classList.add('hidden');
    submitBtn.disabled = true;
    const origText = submitBtn.textContent;
    submitBtn.textContent = '驗證中...';

    try {
      const res = await authService.loginOrRegister(inputNick.value, inputPass.value);
      sound.playScore();
      inputPass.value = '';
      const cb = pendingCallback;
      closeModal();
      if (onLoginSuccess) onLoginSuccess(res);
      if (cb) cb(res.user);
    } catch (err) {
      sound.playHit();
      errorEl.textContent = err?.message || '登入失敗，請重試';
      errorEl.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = origText;
    }
  });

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
        openModal(onAuthed);
      }
    }
  };
}
