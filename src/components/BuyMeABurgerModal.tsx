import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getPhonePeClientConfig,
  initiateMembershipPayment,
  PhonePeClientConfig,
} from '../lib/platformService';
import { formatRemainingTime } from '../types/invitation';

const PRESET_AMOUNTS = [10, 29, 49, 99, 199];

export function BuyMeABurgerModal({
  open,
  onClose,
  contextNote,
}: {
  open: boolean;
  onClose: () => void;
  contextNote?: string;
}) {
  const {
    user,
    membership,
    hasActiveMembership,
    signInWithGoogle,
    signingIn,
    authError,
    clearAuthError,
  } = useAuth();

  const [config, setConfig] = useState<PhonePeClientConfig | null>(null);
  const [amountInput, setAmountInput] = useState<string>('49');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    clearAuthError();
    void getPhonePeClientConfig().then(setConfig);
  }, [open, clearAuthError]);

  if (!open) return null;

  const parsedAmount = Number(amountInput);
  const isValidAmount =
    Number.isFinite(parsedAmount) &&
    Number.isInteger(parsedAmount) &&
    parsedAmount >= 10 &&
    parsedAmount <= 50000;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValidAmount) {
      setError('Please enter a whole rupee amount of ₹10 or more.');
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
      if (!activeUser) return;
    }

    setSubmitting(true);
    try {
      const result = await initiateMembershipPayment(activeUser, {
        amountInr: parsedAmount,
      });

      if (result.redirectUrl) {
        window.location.assign(result.redirectUrl);
        return;
      }

      setError(
        result.error ||
          'PhonePe Payment Gateway is not configured on the server yet.',
      );
    } catch {
      setError('Could not connect to the payment server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white border border-[#EFE6E2] rounded-3xl p-6 sm:p-7 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-rose-700 mb-1">
              7-Day Membership · 168 Hours
            </p>
            <h2 className="font-display text-2xl font-bold text-[#1B1418]">
              Buy Me a Burger 🍔
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close membership dialog"
            onClick={onClose}
            className="p-2 rounded-xl text-[#65565E] hover:bg-[#FAF4F0] hover:text-[#1B1418] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-2 text-sm font-medium text-[#1B1418] leading-relaxed">
          Pay what you want (minimum ₹10) and unlock 7 days of membership.
        </p>

        {contextNote && (
          <div className="mt-3 rounded-xl bg-rose-50/70 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-900">
            {contextNote}
          </div>
        )}

        {hasActiveMembership && membership?.expiresAt && (
          <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
            <span>
              Active membership ({formatRemainingTime(membership.expiresAtMs)}).
              Renewing early adds another <strong>7 days</strong> directly onto your
              current expiry date.
            </span>
          </div>
        )}

        <ul className="mt-4 space-y-1.5 text-xs text-[#65565E]">
          <li>· Unlimited public invitation links & sharing for 7 days (168 hours)</li>
          <li>· Every payment unlocks the exact same 7 days, regardless of amount</li>
          <li>· Manual renewal only — zero automatic recurring deductions</li>
          <li>· Existing shared links keep working even after expiry</li>
        </ul>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Preset Amounts */}
          <div>
            <span className="block text-xs font-semibold text-[#1B1418] mb-2">
              Select preset amount (minimum ₹10)
            </span>
            <div className="grid grid-cols-5 gap-2">
              {(config?.suggestedAmounts ?? PRESET_AMOUNTS).map((amt) => {
                const selected = amountInput === String(amt);
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountInput(String(amt))}
                    className={`py-2 rounded-xl border text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer ${
                      selected
                        ? 'border-rose-500 bg-rose-50 text-rose-900'
                        : 'border-[#EFE6E2] bg-[#FDFBF9] text-[#1B1418] hover:border-rose-200'
                    }`}
                  >
                    ₹{amt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Amount */}
          <div>
            <label
              htmlFor="membership-custom-amount"
              className="block text-xs font-semibold text-[#1B1418] mb-1.5"
            >
              Or enter a Custom Amount (₹10 or more)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono font-semibold text-[#65565E]">
                ₹
              </span>
              <input
                id="membership-custom-amount"
                type="number"
                min={10}
                max={50000}
                step={1}
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] pl-8 pr-4 py-2.5 text-sm font-mono tabular-nums text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
              />
            </div>
          </div>

          {config && !config.configured && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                PhonePe gateway is waiting for server credentials
                (PHONEPE_MERCHANT_ID & PHONEPE_SALT_KEY).
              </span>
            </div>
          )}

          {(error || authError) && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-900"
            >
              {error || authError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || signingIn || !isValidAmount}
            className="w-full rounded-2xl bg-rose-600 px-5 py-3.5 text-sm font-semibold text-white hover:bg-rose-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            {signingIn
              ? 'Signing in with Google...'
              : submitting
                ? 'Connecting to PhonePe...'
                : !user
                  ? `Sign In & Pay ₹${isValidAmount ? parsedAmount : 10} for 7 Days`
                  : hasActiveMembership
                    ? `Extend +7 Days for ₹${isValidAmount ? parsedAmount : 10} via PhonePe`
                    : `Pay ₹${isValidAmount ? parsedAmount : 10} & Unlock 7 Days`}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#7D6C75]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              Verified server-side with PhonePe. No auto-pay or recurring charges.
            </span>
          </p>
        </form>
      </div>
    </div>
  );
}
