import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';
import { LanguageCode, PageId } from '../types/card';

interface RegisterPageProps {
  language: LanguageCode;
  guestMessagesCount: number;
  guestFavouritesCount: number;
  onNavigate: (page: PageId) => void;
  onRegisterSuccess: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const RegisterPage: React.FC<RegisterPageProps> = ({
  language,
  guestMessagesCount,
  guestFavouritesCount,
  onNavigate,
  onRegisterSuccess,
}) => {
  const isTe = language === 'te';
  const { registerWithEmail, loginWithGoogle } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hasGuestData = guestMessagesCount > 0 || guestFavouritesCount > 0;

  const passwordChecks = useMemo(() => {
    return {
      minLength: password.length >= 8,
      hasUpper: /[A-Z]/.test(password),
      hasLower: /[a-z]/.test(password),
      hasNumber: /\d/.test(password),
    };
  }, [password]);

  const strengthScore =
    Number(passwordChecks.minLength) +
    Number(passwordChecks.hasUpper) +
    Number(passwordChecks.hasLower) +
    Number(passwordChecks.hasNumber);

  const isPasswordStrong =
    passwordChecks.minLength &&
    passwordChecks.hasUpper &&
    passwordChecks.hasLower &&
    passwordChecks.hasNumber;

  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (fullName.trim().length < 2) {
      setErrorMsg(
        isTe
          ? 'దయచేసి కనీసం 2 అక్షరాలతో మీ పూర్తి పేరు నమోదు చేయండి.'
          : 'Please enter your full name (at least 2 characters).'
      );
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg(
        isTe
          ? 'దయచేసి సరైన ఇమెయిల్ చిరునామాను నమోదు చేయండి.'
          : 'Please enter a valid email address.'
      );
      return;
    }
    if (!isPasswordStrong) {
      setErrorMsg(
        isTe
          ? 'పాస్‌వర్డ్‌లో కనీసం 8 అక్షరాలు, ఒక పెద్ద అక్షరం (A-Z), ఒక చిన్న అక్షరం (a-z) మరియు ఒక సంఖ్య (0-9) ఉండాలి.'
          : 'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.'
      );
      return;
    }
    if (!passwordsMatch) {
      setErrorMsg(
        isTe
          ? 'పాస్‌వర్డ్ మరియు నిర్ధారణ పాస్‌వర్డ్ సరిపోలడం లేదు.'
          : 'Password and Confirm Password do not match.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await registerWithEmail({
        fullName,
        email,
        password,
        preferredLanguage: language,
      });
      onRegisterSuccess();
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err, language));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
      onRegisterSuccess();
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
            {isTe ? 'కొత్త ఖాతా సృష్టించండి' : 'Create Your SmartCard AI Account'}
          </h1>
          <p className="text-xs text-slate-600">
            {isTe
              ? 'మీ AI కార్డ్ సంభాషణలు, ఇష్టమైన కార్డులు మరియు వ్యక్తిగత సిఫార్సులను ఎప్పుడైనా పొందేలా ఖాతా తెరవండి.'
              : 'Save your AI advisor conversations, favourite cards, and recommendations securely across devices.'}
          </p>
        </div>

        {hasGuestData && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900">
            {isTe
              ? `మీ ప్రస్తుత గెస్ట్ చాట్ (${guestMessagesCount} సందేశాలు) మరియు ${guestFavouritesCount} ఇష్టమైన కార్డులు ఖాతా సృష్టించిన వెంటనే ఆటోమేటిక్‌గా సేవ్ చేయబడతాయి.`
              : `Your current guest session (${guestMessagesCount} messages, ${guestFavouritesCount} favourite cards) will automatically transfer into your new account.`}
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

        <form onSubmit={handleRegisterSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="register-fullname"
              className="block text-xs font-semibold text-[#0A192F]"
            >
              {isTe ? 'పూర్తి పేరు' : 'Full Name'}
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="register-fullname"
                type="text"
                autoComplete="name"
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={isTe ? 'ఉదా: రమేష్ కుమార్' : 'e.g., Ramesh Kumar'}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-semibold text-[#0A192F]"
            >
              {isTe ? 'ఇమెయిల్ చిరునామా' : 'Email Address'}
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="register-email"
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
            <label
              htmlFor="register-password"
              className="block text-xs font-semibold text-[#0A192F]"
            >
              {isTe ? 'పాస్‌వర్డ్' : 'Password'}
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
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

            {/* Password Strength Bar & Checklist */}
            <div className="mt-2 space-y-1.5">
              <div className="grid grid-cols-4 gap-1">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-1 rounded-full transition-colors ${
                      strengthScore >= step
                        ? strengthScore === 4
                          ? 'bg-emerald-600'
                          : strengthScore >= 2
                            ? 'bg-blue-600'
                            : 'bg-amber-500'
                        : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-500">
                <span className={`inline-flex items-center gap-1 ${passwordChecks.minLength ? 'text-emerald-700 font-medium' : ''}`}>
                  <Check className="h-3 w-3" /> {isTe ? 'కనీసం 8 అక్షరాలు' : '8+ characters'}
                </span>
                <span className={`inline-flex items-center gap-1 ${passwordChecks.hasUpper ? 'text-emerald-700 font-medium' : ''}`}>
                  <Check className="h-3 w-3" /> {isTe ? 'పెద్ద అక్షరం (A-Z)' : 'Uppercase (A-Z)'}
                </span>
                <span className={`inline-flex items-center gap-1 ${passwordChecks.hasLower ? 'text-emerald-700 font-medium' : ''}`}>
                  <Check className="h-3 w-3" /> {isTe ? 'చిన్న అక్షరం (a-z)' : 'Lowercase (a-z)'}
                </span>
                <span className={`inline-flex items-center gap-1 ${passwordChecks.hasNumber ? 'text-emerald-700 font-medium' : ''}`}>
                  <Check className="h-3 w-3" /> {isTe ? 'ఒక సంఖ్య (0-9)' : 'Number (0-9)'}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="register-confirm-password"
              className="block text-xs font-semibold text-[#0A192F]"
            >
              {isTe ? 'పాస్‌వర్డ్ నిర్ధారించండి' : 'Confirm Password'}
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="register-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            {confirmPassword.length > 0 && !passwordsMatch && (
              <p className="mt-1 text-[11px] text-red-600">
                {isTe ? 'పాస్‌వర్డ్లు సరిపోలడం లేదు.' : 'Passwords do not match.'}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
          >
            <span>
              {submitting
                ? isTe
                  ? 'ఖాతా సృష్టిస్తోంది...'
                  : 'Creating Account...'
                : isTe
                  ? 'ఖాతా సృష్టించండి'
                  : 'Create Account'}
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
          onClick={() => void handleGoogleSignUp()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0A192F] hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <span>{isTe ? 'Google తో సైన్ అప్ చేయండి' : 'Sign up with Google'}</span>
        </button>

        <div className="space-y-2 border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
          <div>
            {isTe ? 'ఇప్పటికే ఖాతా ఉందా?' : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              {isTe ? 'లాగిన్ చేయండి' : 'Log in'}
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
      </div>
    </div>
  );
};
