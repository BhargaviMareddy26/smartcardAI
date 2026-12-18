import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
} from 'lucide-react';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';
import { LanguageCode, PageId } from '../types/card';

interface LoginPageProps {
  language: LanguageCode;
  guestMessagesCount: number;
  guestFavouritesCount: number;
  onNavigate: (page: PageId) => void;
  onLoginSuccess: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const LoginPage: React.FC<LoginPageProps> = ({
  language,
  guestMessagesCount,
  guestFavouritesCount,
  onNavigate,
  onLoginSuccess,
}) => {
  const isTe = language === 'te';
  const { loginWithEmail, loginWithGoogle, sendResetEmail } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const hasGuestData = guestMessagesCount > 0 || guestFavouritesCount > 0;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg(
        isTe
          ? 'దయచేసి సరైన ఇమెయిల్ చిరునామాను నమోదు చేయండి.'
          : 'Please enter a valid email address.'
      );
      return;
    }
    if (!password) {
      setErrorMsg(isTe ? 'దయచేసి పాస్‌వర్డ్ నమోదు చేయండి.' : 'Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await loginWithEmail({ email, password });
      onLoginSuccess();
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err, language));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResetSuccess(null);

    const targetEmail = resetEmail.trim() || email.trim();
    if (!EMAIL_REGEX.test(targetEmail)) {
      setErrorMsg(
        isTe
          ? 'పాస్‌వర్డ్ రీసెట్ లింక్ కోసం సరైన ఇమెయిల్ నమోదు చేయండి.'
          : 'Please enter a valid email address to receive a password reset link.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await sendResetEmail(targetEmail);
      setResetSuccess(
        isTe
          ? `${targetEmail} కు పాస్‌వర్డ్ రీసెట్ ఇమెయిల్ పంపబడింది. మీ ఇన్‌బాక్స్ లేదా స్పామ్ ఫోల్డర్ చూడండి.`
          : `Password reset email sent to ${targetEmail}. Check your inbox (and spam folder) to choose a new password.`
      );
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err, language));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
      onLoginSuccess();
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err, language));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#0A192F] text-white">
            <CreditCard className="h-5 w-5" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            {forgotMode
              ? isTe
                ? 'పాస్‌వర్డ్ రీసెట్ చేయండి'
                : 'Reset Your Password'
              : isTe
                ? 'SmartCard AI లో లాగిన్ చేయండి'
                : 'Log In to SmartCard AI'}
          </h1>
          <p className="text-xs text-slate-600">
            {forgotMode
              ? isTe
                ? 'మీ నమోదిత ఇమెయిల్ చిరునామాను నమోదు చేస్తే రీసెట్ లింక్ పంపుతాము.'
                : 'Enter your registered email address and we will send you a password reset link.'
              : isTe
                ? 'మీ సేవ్ చేసిన సంభాషణలు, ఇష్టమైన కార్డులు మరియు వ్యక్తిగత డాష్‌బోర్డ్‌ను పొందండి.'
                : 'Access your saved AI conversations, favourite cards, and personal dashboard across devices.'}
          </p>
        </div>

        {hasGuestData && !forgotMode && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900">
            {isTe
              ? `మీరు లాగిన్ అయిన వెంటనే ప్రస్తుత గెస్ట్ చాట్ (${guestMessagesCount} సందేశాలు) మరియు ${guestFavouritesCount} ఇష్టమైన కార్డులు మీ ఖాతాకు సేవ్ అవుతాయి.`
              : `Your current guest session (${guestMessagesCount} messages, ${guestFavouritesCount} favourite cards) will be saved to your account as soon as you sign in.`}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {resetSuccess && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{resetSuccess}</span>
          </div>
        )}

        {forgotMode ? (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reset-email"
                className="block text-xs font-semibold text-[#0A192F]"
              >
                {isTe ? 'ఇమెయిల్ చిరునామా' : 'Email Address'}
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  value={resetEmail || email}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
            >
              <KeyRound className="h-4 w-4" />
              <span>
                {submitting
                  ? isTe
                    ? 'పంపుతోంది...'
                    : 'Sending Reset Link...'
                  : isTe
                    ? 'రీసెట్ లింక్ పంపండి'
                    : 'Send Password Reset Link'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setErrorMsg(null);
                setResetSuccess(null);
              }}
              className="w-full text-center text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              {isTe ? '← తిరిగి లాగిన్ పేజీకి వెళ్ళండి' : '← Back to Login'}
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#0A192F]"
                >
                  {isTe ? 'ఇమెయిల్ చిరునామా' : 'Email Address'}
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-[#0A192F]"
                  >
                    {isTe ? 'పాస్‌వర్డ్' : 'Password'}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setResetEmail(email);
                      setErrorMsg(null);
                      setResetSuccess(null);
                    }}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    {isTe ? 'పాస్‌వర్డ్ మర్చిపోయారా?' : 'Forgot Password?'}
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {submitting
                    ? isTe
                      ? 'లాగిన్ అవుతోంది...'
                      : 'Logging In...'
                    : isTe
                      ? 'లాగిన్'
                      : 'Login'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200" />
              <span className="mx-3 shrink text-[11px] font-medium text-slate-400">
                {isTe ? 'లేదా' : 'OR'}
              </span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogleSignIn()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0A192F] hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <span>{isTe ? 'Google తో కొనసాగండి' : 'Continue with Google'}</span>
            </button>

            <div className="space-y-2 border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
              <div>
                {isTe ? 'ఖాతా లేదా?' : "Don't have an account?"}{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  {isTe ? 'కొత్త ఖాతా సృష్టించండి' : 'Register here'}
                </button>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onNavigate('advisor')}
                  className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  {isTe ? 'గెస్ట్ మోడ్‌లో కొనసాగండి' : 'Continue exploring in Guest Mode'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
