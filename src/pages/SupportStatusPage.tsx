import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, Heart, RefreshCw, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { verifyMembershipPayment } from '../lib/platformService';
import { formatRemainingTime, UserMembershipDoc } from '../types/invitation';

function formatDateTime(d: Date | null): string {
  if (!d) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SupportStatusPage() {
  const [searchParams] = useSearchParams();
  const txnId = searchParams.get('txnId') || '';
  const { user, authReady, signingIn, signInWithGoogle, refreshMembership } =
    useAuth();

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<{
    verified: boolean;
    status: 'SUCCESS' | 'PENDING' | 'FAILED';
    phonepeTransactionId: string;
    amountInr: number;
    membership: UserMembershipDoc | null;
    error?: string;
  } | null>(null);

  const runVerification = async () => {
    if (!txnId || !user) return;
    setLoading(true);
    try {
      const res = await verifyMembershipPayment(user, txnId);
      setResult(res);
      await refreshMembership();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authReady) return;
    if (!txnId || !user) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void verifyMembershipPayment(user, txnId)
      .then(async (res) => {
        if (!cancelled) {
          setResult(res);
          await refreshMembership();
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user, txnId, refreshMembership]);

  if (!authReady || loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <Heart className="w-9 h-9 text-rose-500 animate-pulse mb-3" />
        <h1 className="font-display text-2xl font-bold text-[#1B1418]">
          Verifying membership payment with PhonePe...
        </h1>
        <p className="mt-2 text-sm text-[#65565E]">
          Confirming transaction authenticity directly on the server before activating
          your 7-day membership.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-5 py-20 text-center">
        <div className="bg-white border border-[#EFE6E2] rounded-3xl p-8">
          <h1 className="font-display text-2xl font-bold text-[#1B1418] mb-2">
            Sign in to verify your membership
          </h1>
          <p className="text-sm text-[#65565E] mb-6">
            Sign in with the Google account you used to initiate payment so we can
            verify and attach your 7-day membership securely.
          </p>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void signInWithGoogle()}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 cursor-pointer"
          >
            {signingIn ? 'Signing In...' : 'Sign In with Google'}
          </button>
        </div>
      </div>
    );
  }

  if (!txnId || !result) {
    return (
      <div className="max-w-md mx-auto px-5 py-20 text-center">
        <div className="bg-white border border-[#EFE6E2] rounded-3xl p-8">
          <h1 className="font-display text-2xl font-bold text-[#1B1418] mb-2">
            Missing transaction reference
          </h1>
          <p className="text-sm text-[#65565E] mb-6">
            No PhonePe transaction ID was provided to verify.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-5 py-16 text-center">
      <div className="bg-white border border-[#EFE6E2] rounded-3xl p-8 sm:p-10">
        {result.verified && result.status === 'SUCCESS' ? (
          <>
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h1 className="font-display text-3xl font-bold text-[#1B1418] mb-2">
              7-Day Membership Activated! 🍔
            </h1>
            <p className="text-sm sm:text-base text-[#65565E] leading-relaxed mb-6">
              Your payment{result.amountInr > 0 ? ` of ₹${result.amountInr}` : ''} is
              verified by PhonePe. You can now generate and share unlimited public
              invitation links for the next 7 days.
            </p>
          </>
        ) : result.status === 'PENDING' ? (
          <>
            <div className="w-14 h-14 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-4">
              <Clock className="w-7 h-7" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#1B1418] mb-2">
              Payment pending confirmation
            </h1>
            <p className="text-sm text-[#65565E] mb-6">
              PhonePe is still processing this transaction. Membership activates
              automatically once PhonePe confirms payment.
            </p>
          </>
        ) : (
          <>
            <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-700 flex items-center justify-center mx-auto mb-4">
              <XCircle className="w-7 h-7" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#1B1418] mb-2">
              Payment not completed
            </h1>
            <p className="text-sm text-[#65565E] mb-6">
              {result.error ||
                'PhonePe did not confirm a successful payment, so membership was not activated.'}
            </p>
          </>
        )}

        <div className="rounded-xl bg-[#FDFBF9] border border-[#EFE6E2] px-4 py-3 text-left text-xs font-mono text-[#65565E] space-y-1.5 mb-6">
          <div>Merchant Txn: {txnId}</div>
          {result.phonepeTransactionId && (
            <div>PhonePe Ref: {result.phonepeTransactionId}</div>
          )}
          <div>Verified Status: {result.status}</div>
          {result.membership?.expiresAt && (
            <>
              <div>Expires On: {formatDateTime(result.membership.expiresAt)}</div>
              <div>Time Left: {formatRemainingTime(result.membership.expiresAtMs)}</div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {result.status === 'PENDING' && (
            <button
              type="button"
              onClick={() => void runVerification()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1B1418] text-white text-sm font-semibold hover:bg-neutral-800 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Re-check Status
            </button>
          )}
          <Link
            to="/create"
            className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors"
          >
            Back to Creator Studio
          </Link>
          <Link
            to="/dashboard"
            className="px-5 py-2.5 rounded-xl border border-[#E6D7D1] text-sm font-semibold text-[#1B1418] hover:border-rose-300 transition-colors"
          >
            View Membership Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
