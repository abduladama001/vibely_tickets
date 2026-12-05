import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  User,
  UserPlus,
} from 'lucide-react';
import { useVibely } from '../lib/store';

interface AuthFormProps {
  onNavigate: (path: string) => void;
  variant?: 'landing' | 'page';
}

export const AuthForm: React.FC<AuthFormProps> = ({
  onNavigate,
  variant = 'page',
}) => {
  const { signIn, signUp } = useVibely();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirm, setSignupConfirm] = useState('');
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [showSignupConfirm, setShowSignupConfirm] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isLanding = variant === 'landing';

  const getPostSignInPath = (role: string | undefined) => {
    if (role === 'administrator') return '/staff/admin';
    if (role === 'organizer') return '/staff';
    if (role === 'inspector') return '/staff/check-in';
    return isLanding ? '/demo' : '/my-tickets';
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await signIn(loginEmail, loginPassword);
      if (!res.ok || !res.data) {
        setError(res.error ?? 'Unable to sign in.');
        return;
      }
      onNavigate(getPostSignInPath(res.data.role));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await signUp(signupName, signupEmail, signupPassword, signupConfirm);
      if (!res.ok) {
        setError(res.error ?? 'Unable to create account.');
        return;
      }
      onNavigate('/demo');
    } finally {
      setSubmitting(false);
    }
  };

  const idPrefix = isLanding ? 'landing' : 'auth';

  return (
    <div className="flex-1 flex flex-col justify-between">
      <div>
        <div
          className={`grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] ${
            isLanding ? 'mb-4' : 'mb-7'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError('');
            }}
            className={`relative inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              isLanding ? 'py-1.5 min-h-[36px]' : 'py-2.5 min-h-[40px] font-bold'
            } ${
              mode === 'signin'
                ? 'text-[var(--v-primary-ink)]'
                : 'text-[var(--v-muted)] hover:text-[var(--v-text)]'
            }`}
          >
            {mode === 'signin' && (
              <motion.span
                layoutId={`${idPrefix}-auth-mode-pill`}
                transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                className="absolute inset-0 rounded-lg bg-[var(--v-primary)]"
              />
            )}
            <LogIn className="w-3.5 h-3.5 relative z-10" aria-hidden="true" />
            <span className="relative z-10">Sign in</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
            }}
            className={`relative inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              isLanding ? 'py-1.5 min-h-[36px]' : 'py-2.5 min-h-[40px] font-bold'
            } ${
              mode === 'signup'
                ? 'text-[var(--v-primary-ink)]'
                : 'text-[var(--v-muted)] hover:text-[var(--v-text)]'
            }`}
          >
            {mode === 'signup' && (
              <motion.span
                layoutId={`${idPrefix}-auth-mode-pill`}
                transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                className="absolute inset-0 rounded-lg bg-[var(--v-primary)]"
              />
            )}
            <UserPlus className="w-3.5 h-3.5 relative z-10" aria-hidden="true" />
            <span className="relative z-10">Create account</span>
          </button>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {mode === 'signin' ? (
            <motion.form
              key={`${idPrefix}-signin`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleSignIn}
              className={isLanding ? 'space-y-3' : 'space-y-5'}
            >
              <div>
                {isLanding ? (
                  <>
                    <h2 className="font-display text-lg font-bold tracking-tight text-[var(--v-text)]">
                      Sign in to Vibely
                    </h2>
                    <p className="text-xs text-[var(--v-muted)] mt-0.5">
                      Access your saved passes or staff console.
                    </p>
                  </>
                ) : (
                  <>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--v-text)]">
                      Welcome back to Vibely
                    </h1>
                    <p className="text-sm text-[var(--v-muted)] mt-1">
                      Sign in to access your QR passes or staff workspace.
                    </p>
                  </>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${idPrefix}-login-email`}
                  className="block text-xs font-medium text-[var(--v-muted)] mb-1"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[var(--v-primary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id={`${idPrefix}-login-email`}
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="ada@example.com"
                    className={`w-full pl-9 pr-3 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] ${
                      isLanding ? 'py-2' : 'py-3'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={`${idPrefix}-login-password`}
                  className="block text-xs font-medium text-[var(--v-muted)] mb-1"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[var(--v-primary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id={`${idPrefix}-login-password`}
                    type={showLoginPw ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    className={`w-full pl-9 pr-10 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] ${
                      isLanding ? 'py-2' : 'py-3'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPw((v) => !v)}
                    aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--v-muted)] hover:text-[var(--v-text)] cursor-pointer"
                  >
                    {showLoginPw ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[#B91C1C] bg-[#FEE2E2] px-3.5 py-2.5 rounded-xl"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-semibold hover:bg-[var(--v-primary-hover)] disabled:opacity-60 transition-colors cursor-pointer hibiscus-focus ${
                  isLanding ? 'py-2.5 min-h-[44px]' : 'py-3.5 min-h-[48px] font-bold'
                }`}
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
              </button>

              {!isLanding && (
                <div className="pt-4 border-t border-[var(--v-hairline)] flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--v-muted)]">
                    <KeyRound className="w-3.5 h-3.5 text-[var(--v-primary)]" aria-hidden="true" />
                    Seed password:{' '}
                    <code className="font-mono font-semibold text-[var(--v-text)]">vibely2026</code>
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('/roles')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--v-primary)] hover:underline cursor-pointer"
                  >
                    Open role portals
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </motion.form>
          ) : (
            <motion.form
              key={`${idPrefix}-signup`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleSignUp}
              className={isLanding ? 'space-y-2.5' : 'space-y-5'}
            >
              <div>
                {isLanding ? (
                  <>
                    <h2 className="font-display text-lg font-bold tracking-tight text-[var(--v-text)]">
                      Create customer account
                    </h2>
                    <p className="text-xs text-[var(--v-muted)] mt-0.5">
                      Book events across Nigeria and keep your QR tickets together.
                    </p>
                  </>
                ) : (
                  <>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--v-text)]">
                      Find your moment
                    </h1>
                    <p className="text-sm text-[var(--v-muted)] mt-1">
                      Create a customer account to book events and manage your tickets.
                    </p>
                  </>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${idPrefix}-signup-name`}
                  className="block text-xs font-medium text-[var(--v-muted)] mb-1"
                >
                  Full name
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-[var(--v-primary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id={`${idPrefix}-signup-name`}
                    type="text"
                    required
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="Chinedu Okeke"
                    className={`w-full pl-9 pr-3 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] ${
                      isLanding ? 'py-2' : 'py-3'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={`${idPrefix}-signup-email`}
                  className="block text-xs font-medium text-[var(--v-muted)] mb-1"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[var(--v-primary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id={`${idPrefix}-signup-email`}
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={`w-full pl-9 pr-3 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] ${
                      isLanding ? 'py-2' : 'py-3'
                    }`}
                  />
                </div>
              </div>

              <div className={isLanding ? 'grid grid-cols-1 sm:grid-cols-2 gap-2' : 'space-y-4'}>
                <div>
                  <label
                    htmlFor={`${idPrefix}-signup-pw`}
                    className="block text-xs font-medium text-[var(--v-muted)] mb-1"
                  >
                    Password
                  </label>
                  <div className="relative">
                    {!isLanding && (
                      <Lock
                        className="w-4 h-4 text-[var(--v-primary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                    )}
                    <input
                      id={`${idPrefix}-signup-pw`}
                      type={showSignupPw ? 'text' : 'password'}
                      required
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder={isLanding ? '6+ chars' : 'At least 6 characters'}
                      className={`w-full pr-10 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] ${
                        isLanding ? 'pl-3 py-2' : 'pl-9 py-3'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPw((v) => !v)}
                      aria-label={showSignupPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--v-muted)] hover:text-[var(--v-text)] cursor-pointer"
                    >
                      {showSignupPw ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor={`${idPrefix}-signup-confirm`}
                    className="block text-xs font-medium text-[var(--v-muted)] mb-1"
                  >
                    {isLanding ? 'Confirm' : 'Confirm password'}
                  </label>
                  <div className="relative">
                    {!isLanding && (
                      <Lock
                        className="w-4 h-4 text-[var(--v-primary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                    )}
                    <input
                      id={`${idPrefix}-signup-confirm`}
                      type={showSignupConfirm ? 'text' : 'password'}
                      required
                      value={signupConfirm}
                      onChange={(e) => setSignupConfirm(e.target.value)}
                      placeholder={isLanding ? 'Repeat' : 'Re-enter password'}
                      className={`w-full pr-10 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] ${
                        isLanding ? 'pl-3 py-2' : 'pl-9 py-3'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupConfirm((v) => !v)}
                      aria-label={
                        showSignupConfirm ? 'Hide confirmation password' : 'Show confirmation password'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--v-muted)] hover:text-[var(--v-text)] cursor-pointer"
                    >
                      {showSignupConfirm ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[#B91C1C] bg-[#FEE2E2] px-3.5 py-2.5 rounded-xl"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-semibold hover:bg-[var(--v-primary-hover)] disabled:opacity-60 transition-colors cursor-pointer hibiscus-focus ${
                  isLanding ? 'py-2.5 min-h-[44px]' : 'py-3.5 min-h-[48px] font-bold'
                }`}
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Creating account…' : 'Create account'}</span>
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>

      {isLanding && (
        <div className="pt-3 mt-4 border-t border-[var(--v-hairline)] flex items-center justify-between gap-3 text-xs">
          <span className="text-[var(--v-muted)]">Testing staff or customer roles?</span>
          <button
            type="button"
            onClick={() => onNavigate('/roles')}
            className="inline-flex items-center gap-1 font-semibold text-[var(--v-primary)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open role portals</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
