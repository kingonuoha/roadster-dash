import {
  measurePasswordStrength,
  storyAuthService,
  validateCallsignInput,
  validateEmailInput,
  validatePasswordInput
} from '../services/storyAuthService';
import { gameStore } from '../state/gameStore';
import type { StoryAuthUser } from '../types/game';

const CHAPTER_LABELS = [
  'ACT I · STARPORT IGNITION',
  'ACT II · PACIFIC OVERPASS',
  'ACT III · WHITEOUT BASIN',
  'ACT IV · NEON BLACKOUT',
  'ACT V · ORBITAL SKYWAY'
] as const;

type AuthTab = 'signup' | 'login';

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

export function initStoryAuthModal(): void {
  const authModal = byId('story-auth-modal');
  const hubModal = byId('story-hub-modal');
  if (!authModal || !hubModal) return;

  const authContext = byId('story-auth-context');
  const tabSignup = byId<HTMLButtonElement>('story-tab-signup');
  const tabLogin = byId<HTMLButtonElement>('story-tab-login');
  const signupForm = byId<HTMLFormElement>('story-signup-form');
  const loginForm = byId<HTMLFormElement>('story-login-form');

  const signupCallsign = byId<HTMLInputElement>('story-signup-callsign');
  const signupEmail = byId<HTMLInputElement>('story-signup-email');
  const signupPassword = byId<HTMLInputElement>('story-signup-password');
  const signupConfirm = byId<HTMLInputElement>('story-signup-confirm');
  const signupMsg = byId('story-signup-msg');
  const signupSubmit = byId<HTMLButtonElement>('story-signup-submit');

  const strengthFill = byId('story-pass-strength-fill');
  const strengthLabel = byId('story-pass-strength-label');

  const loginId = byId<HTMLInputElement>('story-login-id');
  const loginPassword = byId<HTMLInputElement>('story-login-password');
  const loginMsg = byId('story-login-msg');
  const loginSubmit = byId<HTMLButtonElement>('story-login-submit');

  const storyBtn = byId<HTMLButtonElement>('story-btn');
  const storyBtnTag = byId('story-btn-tag');
  const pilotBar = byId('story-pilot-bar');
  const pilotBadge = byId('story-pilot-badge');
  const openAuthBtn = byId<HTMLButtonElement>('story-auth-open-btn');
  const signOutBtn = byId<HTMLButtonElement>('story-signout-btn');

  const hubCallsign = byId('story-hub-callsign');
  const hubEmail = byId('story-hub-email');
  const hubChapter = byId('story-hub-chapter');
  const hubKeys = byId('story-hub-keys');

  let activeTab: AuthTab = 'signup';
  let pendingStoryOpen = false;
  let submitting = false;

  const setMessage = (el: HTMLElement | null, text: string, kind: 'error' | 'ok' | '' = ''): void => {
    if (!el) return;
    el.textContent = text;
    el.classList.remove('is-error', 'is-ok');
    if (kind === 'error') el.classList.add('is-error');
    else if (kind === 'ok') el.classList.add('is-ok');
  };

  const setTab = (tab: AuthTab): void => {
    activeTab = tab;
    const isSignup = tab === 'signup';
    tabSignup?.classList.toggle('on', isSignup);
    tabLogin?.classList.toggle('on', !isSignup);
    tabSignup?.setAttribute('aria-selected', String(isSignup));
    tabLogin?.setAttribute('aria-selected', String(!isSignup));
    signupForm?.classList.toggle('hidden', !isSignup);
    loginForm?.classList.toggle('hidden', isSignup);
    setMessage(signupMsg, '');
    setMessage(loginMsg, '');
  };

  const updateStrengthUi = (): void => {
    const val = signupPassword?.value || '';
    const { score, label } = measurePasswordStrength(val);
    if (strengthFill) {
      strengthFill.style.width = `${score * 25}%`;
      strengthFill.dataset.score = String(score);
    }
    if (strengthLabel) {
      strengthLabel.textContent = label;
    }
  };

  const renderUserState = (user: StoryAuthUser | null): void => {
    if (pilotBar) pilotBar.classList.toggle('is-authenticated', Boolean(user));
    if (pilotBadge) {
      pilotBadge.textContent = user ? `STORY PILOT · ${user.callsign}` : 'ARCADE GUEST';
    }
    openAuthBtn?.classList.toggle('hidden', Boolean(user));
    signOutBtn?.classList.toggle('hidden', !user);

    const chapterIdx = Math.max(0, Math.min(4, (user?.storyProgress?.unlockedChapter || 1) - 1));
    const actRoman = ['I', 'II', 'III', 'IV', 'V'][chapterIdx];
    if (storyBtn) storyBtn.classList.toggle('is-unlocked', Boolean(user));
    if (storyBtnTag) {
      storyBtnTag.textContent = user ? `ACT ${actRoman} · READY` : 'SIGN UP';
    }

    if (user) {
      if (hubCallsign) hubCallsign.textContent = user.callsign;
      if (hubEmail) hubEmail.textContent = user.email;
      if (hubChapter) hubChapter.textContent = CHAPTER_LABELS[chapterIdx];
      if (hubKeys) hubKeys.textContent = `${user.storyProgress?.keys?.length ?? 0} / 5`;
    }
  };

  const closeAuthModal = (): void => {
    authModal.classList.add('hidden');
    pendingStoryOpen = false;
  };

  const closeHubModal = (): void => {
    hubModal.classList.add('hidden');
  };

  const openAuthModal = (tab: AuthTab = 'signup', fromStoryButton = false): void => {
    pendingStoryOpen = fromStoryButton;
    closeHubModal();
    setTab(tab);
    if (authContext) {
      authContext.textContent = fromStoryButton
        ? 'Sign up or sign in to unlock Project Overdrive Story Mode and save your progress.'
        : 'Create or sign into your Pilot Account to sync Story Mode progress across sessions.';
    }
    authModal.classList.remove('hidden');
    setTimeout(() => {
      if (tab === 'signup') signupCallsign?.focus();
      else loginId?.focus();
    }, 20);
  };

  const openHubModal = (): void => {
    const user = gameStore.storyUser;
    if (!user) {
      openAuthModal('signup', true);
      return;
    }
    renderUserState(user);
    closeAuthModal();
    hubModal.classList.remove('hidden');
    byId('story-hub-arcade-btn')?.focus();
  };

  // Show/hide password buttons
  authModal.querySelectorAll<HTMLButtonElement>('[data-toggle-pass]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.togglePass;
      const input = targetId ? byId<HTMLInputElement>(targetId) : null;
      if (!input) return;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      btn.textContent = reveal ? 'HIDE' : 'SHOW';
      btn.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
    });
  });

  // Prevent keyboard shortcuts (Space, M, Arrow keys) from bleeding to canvas while typing
  for (const modal of [authModal, hubModal]) {
    modal.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (modal === authModal) closeAuthModal();
        else closeHubModal();
        return;
      }
      e.stopPropagation();
    });
    modal.addEventListener('keyup', (e) => e.stopPropagation());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        if (modal === authModal) closeAuthModal();
        else closeHubModal();
      }
    });
  }

  tabSignup?.addEventListener('click', () => setTab('signup'));
  tabLogin?.addEventListener('click', () => setTab('login'));
  signupPassword?.addEventListener('input', updateStrengthUi);

  byId('story-auth-x')?.addEventListener('click', closeAuthModal);
  byId('story-auth-guest-btn')?.addEventListener('click', closeAuthModal);
  byId('story-hub-x')?.addEventListener('click', closeHubModal);
  byId('story-hub-close-btn')?.addEventListener('click', closeHubModal);

  byId('story-hub-arcade-btn')?.addEventListener('click', () => {
    closeHubModal();
    byId<HTMLButtonElement>('play-btn')?.click();
  });

  openAuthBtn?.addEventListener('click', () => openAuthModal('signup', false));
  storyBtn?.addEventListener('click', () => {
    if (gameStore.isStoryAuthenticated) {
      openHubModal();
    } else {
      openAuthModal('signup', true);
    }
  });

  const handleSignOut = async (): Promise<void> => {
    await storyAuthService.signOut();
    closeHubModal();
  };
  signOutBtn?.addEventListener('click', () => void handleSignOut());
  byId('story-hub-signout-btn')?.addEventListener('click', () => void handleSignOut());

  signupForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitting || activeTab !== 'signup') return;
    const callsign = signupCallsign?.value || '';
    const email = signupEmail?.value || '';
    const password = signupPassword?.value || '';
    const confirm = signupConfirm?.value || '';

    const cErr = validateCallsignInput(callsign);
    if (cErr) return setMessage(signupMsg, cErr, 'error');
    const eErr = validateEmailInput(email);
    if (eErr) return setMessage(signupMsg, eErr, 'error');
    const pErr = validatePasswordInput(password);
    if (pErr) return setMessage(signupMsg, pErr, 'error');
    if (password !== confirm) return setMessage(signupMsg, 'Passwords do not match.', 'error');

    submitting = true;
    if (signupSubmit) {
      signupSubmit.disabled = true;
      signupSubmit.textContent = 'CREATING ACCOUNT…';
    }
    setMessage(signupMsg, 'Encrypting pilot credentials…', '');
    try {
      const user = await storyAuthService.signUp({ callsign, email, password });
      if (signupPassword) signupPassword.value = '';
      if (signupConfirm) signupConfirm.value = '';
      updateStrengthUi();
      const shouldOpenHub = pendingStoryOpen;
      closeAuthModal();
      if (shouldOpenHub) openHubModal();
      else setMessage(signupMsg, `Welcome, ${user.callsign}!`, 'ok');
    } catch (err: any) {
      setMessage(signupMsg, err?.message || 'Could not create account.', 'error');
    } finally {
      submitting = false;
      if (signupSubmit) {
        signupSubmit.disabled = false;
        signupSubmit.textContent = 'CREATE STORY ACCOUNT';
      }
    }
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitting || activeTab !== 'login') return;
    const identifier = loginId?.value || '';
    const password = loginPassword?.value || '';
    if (!identifier.trim()) return setMessage(loginMsg, 'Enter your email or callsign.', 'error');
    if (!password) return setMessage(loginMsg, 'Enter your password.', 'error');

    submitting = true;
    if (loginSubmit) {
      loginSubmit.disabled = true;
      loginSubmit.textContent = 'VERIFYING PILOT…';
    }
    setMessage(loginMsg, 'Verifying session credentials…', '');
    try {
      await storyAuthService.signIn({ identifier, password });
      if (loginPassword) loginPassword.value = '';
      const shouldOpenHub = pendingStoryOpen;
      closeAuthModal();
      if (shouldOpenHub) openHubModal();
    } catch (err: any) {
      setMessage(loginMsg, err?.message || 'Sign-in failed.', 'error');
    } finally {
      submitting = false;
      if (loginSubmit) {
        loginSubmit.disabled = false;
        loginSubmit.textContent = 'SIGN IN TO STORY MODE';
      }
    }
  });

  gameStore.events.on('story:authChanged', ({ user }) => {
    renderUserState(user);
  });

  renderUserState(gameStore.storyUser);
  void storyAuthService.hydrateSession();
}
