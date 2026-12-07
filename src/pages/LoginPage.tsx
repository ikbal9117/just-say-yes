import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Heart, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, authReady, signingIn, authError, clearAuthError, signInWithGoogle } =
    useAuth();

  const initialMode =
    location.pathname === '/signup' || searchParams.get('mode') === 'signup'
      ? 'signup'
      : 'login';
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);

  useEffect(() => {
    setMode(
      location.pathname === '/signup' || searchParams.get('mode') === 'signup'
        ? 'signup'
        : 'login',
    );
  }, [location.pathname, searchParams]);

  const rawNext = searchParams.get('next') || '/dashboard';
  const safeNext =
    rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/dashboard';

  useEffect(() => {
    if (authReady && user) {
      navigate(safeNext, { replace: true });
    }
  }, [authReady, user, navigate, safeNext]);

  const handleGoogleContinue = async () => {
    clearAuthError();
    const signedInUser = await signInWithGoogle();
    if (signedInUser) {
      navigate(safeNext, { replace: true });
    }
  };

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-[#FDFBF9] text-[#1B1418] flex items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#65565E] hover:text-[#1B1418] transition-colors mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Home
        </Link>

        <div className="bg-white border border-[#EFE6E2] rounded-3xl p-7 sm:p-9 shadow-xs">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-5">
            <Heart className="w-5 h-5 fill-rose-600/20" />
          </div>

          {/* Login / Sign Up Switcher */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1 p-1 bg-[#F5EEEB] rounded-xl mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                clearAuthError();
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#1B1418] shadow-xs'
                  : 'text-[#65565E] hover:text-[#1B1418]'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                clearAuthError();
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-[#1B1418] shadow-xs'
                  : 'text-[#65565E] hover:text-[#1B1418]'
              }`}
            >
              Sign Up
            </button>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1B1418]">
            {mode === 'signup' ? 'Create your creator account' : 'Welcome back'}
          </h1>
          <p className="mt-2 text-sm text-[#65565E] leading-relaxed">
            {mode === 'signup'
              ? 'Sign up instantly with your Google account to save invitations, track live YES/NO responses, and manage your 7-day pass.'
              : 'Log in with Google to access your Creator Dashboard, edit invitations, and check date plan responses.'}
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-900 leading-relaxed"
            >
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleContinue()}
            className="mt-6 w-full inline-flex items-center justify-center gap-3 rounded-2xl bg-rose-600 px-5 py-3.5 text-sm font-semibold text-white hover:bg-rose-700 transition-colors shadow-[0_12px_24px_-10px_rgba(225,29,72,0.45)] cursor-pointer disabled:opacity-65"
          >
            {signingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Connecting to Google...
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.48-1.69 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.44l2.53-2.44C16.78 4.18 14.68 3.25 12.17 3.25 7.21 3.25 3.2 7.27 3.2 12.23s4.01 8.98 8.97 8.98c5.18 0 8.62-3.64 8.62-8.77 0-.59-.06-1.04-.14-1.34z"
                  />
                </svg>
                {mode === 'signup' ? 'Sign Up with Google' : 'Continue with Google'}
              </>
            )}
          </button>

          <ul className="mt-6 pt-5 border-t border-[#F4ECE8] space-y-2 text-xs text-[#65565E]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>One-click account creation — no password to remember</span>
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Receivers never need to log in to open your shared link</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
