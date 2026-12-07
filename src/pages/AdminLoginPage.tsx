import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { verifyAdminOnServer } from '../lib/platformService';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { user, authReady, signingIn, authError, signInWithGoogle, signOutUser } =
    useAuth();

  const [checking, setChecking] = useState(false);
  const [deniedMessage, setDeniedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setDeniedMessage(null);
      setChecking(false);
      return;
    }

    let active = true;
    setChecking(true);
    setDeniedMessage(null);

    void verifyAdminOnServer(user).then((result) => {
      if (!active) return;
      if (result.authorized) {
        navigate('/admin/dashboard', { replace: true });
      } else {
        setDeniedMessage(
          result.error ||
            'Access Denied. This account does not have administrator privileges.',
        );
        setChecking(false);
      }
    });

    return () => {
      active = false;
    };
  }, [authReady, user, navigate]);

  return (
    <div className="min-h-dvh bg-[#FAF8F6] text-[#1B1418] flex flex-col justify-between px-5 py-10">
      <div className="max-w-md w-full mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#65565E] hover:text-[#1B1418] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Just Say Yes!
        </Link>
      </div>

      <div className="max-w-md w-full mx-auto my-auto py-10">
        <div className="bg-white border border-[#EAE2DE] rounded-3xl p-7 sm:p-9 shadow-xs">
          <div className="w-11 h-11 rounded-2xl bg-[#1B1418] text-white flex items-center justify-center mb-5">
            {deniedMessage ? (
              <ShieldAlert className="w-5 h-5 text-rose-400" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
          </div>

          <p className="text-xs font-semibold text-[#7D6C75] mb-1">
            Restricted operations console
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1B1418]">
            {deniedMessage ? 'Access Denied' : 'Admin Login'}
          </h1>

          {checking ? (
            <div className="mt-6 py-6 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1B1418]" />
              <p className="text-sm text-[#65565E]">
                Verifying administrator credentials on the server...
              </p>
            </div>
          ) : deniedMessage ? (
            <div className="mt-4 space-y-5">
              <p className="text-sm text-[#65565E] leading-relaxed">
                {deniedMessage}
              </p>
              {user?.email && (
                <div className="rounded-xl bg-[#FAF8F6] border border-[#EAE2DE] px-4 py-3 text-xs text-[#65565E]">
                  Signed in as{' '}
                  <span className="font-mono font-semibold text-[#1B1418]">
                    {user.email}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B1418] text-white text-xs font-semibold hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out & Switch Account
                </button>
                <Link
                  to="/"
                  className="inline-flex items-center px-4 py-2.5 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#1B1418] hover:border-rose-300 transition-colors"
                >
                  Return Home
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              <p className="text-sm text-[#65565E] leading-relaxed">
                Sign in with an authorized administrator Google account. Access is
                verified server-side using Firebase Authentication tokens.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-900"
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#1B1418] px-5 py-3.5 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-65"
              >
                {signingIn ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Continue with Admin Google Account'
                )}
              </button>

              <p className="text-[11px] text-[#8D7B84] text-center">
                Public administrator registration is disabled.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-md w-full mx-auto text-center text-[11px] text-[#9A8A92]">
        Just Say Yes! · Protected Admin Portal
      </div>
    </div>
  );
}
