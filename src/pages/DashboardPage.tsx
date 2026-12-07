import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  LogOut,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { BuyMeABurgerModal } from '../components/BuyMeABurgerModal';
import { formatRetroDateLabel } from '../components/retro/RetroScreenPickDate';
import { useAuth } from '../context/AuthContext';
import {
  buildShareUrl,
  deleteInvitation,
  getCreatorSecretMessage,
  getInvitationAnalytics,
  listCreatorInvitations,
  setInvitationActiveStatus,
} from '../lib/invitationsService';
import {
  formatRemainingTime,
  InvitationAnalyticsSummary,
  InvitationPublicRecord,
} from '../types/invitation';

function formatDateTime(date: Date | null): string {
  if (!date) return 'Just now';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function DashboardPage() {
  const {
    user,
    membership,
    membershipPayments,
    hasActiveMembership,
    refreshMembership,
    authReady,
    signingIn,
    signInWithGoogle,
    signOutUser,
    authError,
  } = useAuth();

  const [invitations, setInvitations] = useState<InvitationPublicRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [analyticsMap, setAnalyticsMap] = useState<
    Record<string, InvitationAnalyticsSummary>
  >({});
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [secretText, setSecretText] = useState<string | null>(null);
  const [showSecret, setShowSecret] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [membershipModalOpen, setMembershipModalOpen] = useState(false);
  const [membershipNote, setMembershipNote] = useState<string | undefined>(undefined);
  const [, setNowTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick((t) => t + 1), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoadingList(true);
    setDashboardError(null);
    try {
      const list = await listCreatorInvitations(user.uid);
      setInvitations(list);

      if (list.length > 0) {
        setSelectedId((prev) =>
          prev && list.some((i) => i.id === prev) ? prev : list[0].id,
        );

        // Fetch analytics summary for the creator's invitations (bounded)
        const entries = await Promise.all(
          list.slice(0, 15).map(async (inv) => {
            const summary = await getInvitationAnalytics(inv.id);
            return [inv.id, summary] as const;
          }),
        );
        const nextMap: Record<string, InvitationAnalyticsSummary> = {};
        for (const [id, summary] of entries) {
          nextMap[id] = summary;
        }
        setAnalyticsMap(nextMap);
      } else {
        setSelectedId(null);
        setAnalyticsMap({});
      }
    } catch (err) {
      setDashboardError(
        err instanceof Error
          ? err.message
          : 'Unable to load your invitations right now.',
      );
    } finally {
      setLoadingList(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setLoadingList(false);
      return;
    }
    void loadDashboard();
  }, [authReady, user, loadDashboard]);

  // Reset secret visibility when switching selected invitation
  useEffect(() => {
    setShowSecret(false);
    setSecretText(null);
  }, [selectedId]);

  const handleRefreshSelectedAnalytics = async () => {
    if (!selectedId) return;
    setLoadingAnalytics(true);
    try {
      const summary = await getInvitationAnalytics(selectedId);
      setAnalyticsMap((prev) => ({ ...prev, [selectedId]: summary }));
    } catch (err) {
      setDashboardError(
        err instanceof Error ? err.message : 'Unable to refresh analytics.',
      );
    } finally {
      setLoadingAnalytics(false);
    }
  };

  const handleToggleRevealSecret = async () => {
    if (!selectedId) return;
    if (showSecret) {
      setShowSecret(false);
      return;
    }
    if (secretText !== null) {
      setShowSecret(true);
      return;
    }
    try {
      const text = await getCreatorSecretMessage(selectedId);
      setSecretText(text);
      setShowSecret(true);
    } catch (err) {
      setDashboardError(
        err instanceof Error ? err.message : 'Unable to load secret message.',
      );
    }
  };

  const handleCopyLink = async (id: string) => {
    if (!hasActiveMembership) {
      setMembershipNote(
        'Your 7-day membership is not active. Renew for ₹10+ to copy or share invitation links. Existing shared links continue working for receivers.',
      );
      setMembershipModalOpen(true);
      return;
    }
    const url = buildShareUrl(id);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setDashboardError('Could not copy link to clipboard.');
    }
  };

  const handleToggleActive = async (inv: InvitationPublicRecord) => {
    const nextActive = !inv.isActive;
    if (nextActive && !hasActiveMembership) {
      setMembershipNote(
        'An active 7-day membership (minimum ₹10) is required to activate a paused public link.',
      );
      setMembershipModalOpen(true);
      return;
    }

    setBusyActionId(inv.id);
    try {
      await setInvitationActiveStatus(inv.id, nextActive);
      setInvitations((prev) =>
        prev.map((item) =>
          item.id === inv.id ? { ...item, isActive: nextActive } : item,
        ),
      );
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('MEMBERSHIP_REQUIRED:')) {
        setMembershipNote(err.message.replace('MEMBERSHIP_REQUIRED:', '').trim());
        setMembershipModalOpen(true);
      } else {
        setDashboardError(
          err instanceof Error ? err.message : 'Unable to update link status.',
        );
      }
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyActionId(id);
    try {
      await deleteInvitation(id);
      setInvitations((prev) => {
        const remaining = prev.filter((item) => item.id !== id);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id ?? null);
        }
        return remaining;
      });
      setConfirmDeleteId(null);
    } catch (err) {
      setDashboardError(
        err instanceof Error ? err.message : 'Unable to delete invitation.',
      );
    } finally {
      setBusyActionId(null);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-8">
        <Heart className="w-8 h-8 text-rose-500 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <div className="bg-white border border-[#EFE6E2] rounded-3xl p-8 sm:p-10">
          <h1 className="font-display text-3xl font-bold text-[#1B1418] mb-3">
            Your Private Creator Dashboard
          </h1>
          <p className="text-sm sm:text-base text-[#65565E] leading-relaxed mb-7">
            Sign in with Google to view your created invitation links, see how many
            times someone tried to catch the NO button, and track exact YES
            response times.
          </p>
          {authError && (
            <p className="mb-4 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5">
              {authError}
            </p>
          )}
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void signInWithGoogle()}
            className="inline-flex items-center justify-center px-6 py-3.5 rounded-2xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            {signingIn ? 'Signing In...' : 'Sign In with Google'}
          </button>
        </div>
      </div>
    );
  }

  const selectedInvitation =
    invitations.find((inv) => inv.id === selectedId) ?? null;
  const selectedAnalytics = selectedId ? analyticsMap[selectedId] : undefined;

  const aggregateStats = Object.values(analyticsMap).reduce(
    (acc, curr) => ({
      visits: acc.visits + curr.totalVisits,
      yes: acc.yes + curr.totalYesClicks,
      noEscapes: acc.noEscapes + curr.totalNoEscapes,
    }),
    { visits: 0, yes: 0, noEscapes: 0 },
  );

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 lg:py-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#EFE6E2]">
        <div>
          <p className="text-sm font-semibold text-rose-700 mb-1">
            Creator analytics
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1B1418]">
            Welcome back, {user.displayName?.split(' ')[0] || 'Creator'}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/create"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Invitation
          </Link>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E6D7D1] bg-white text-sm font-semibold text-[#65565E] hover:text-[#1B1418] transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Buy Me a Burger — 7-Day Membership Status & Payment History */}
      <section className="mt-8 bg-white border border-[#EFE6E2] rounded-2xl p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#F4ECE8]">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#7D6C75] mb-1">
              <span className="font-semibold text-rose-700">
                Buy Me a Burger · 7-Day Membership
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  hasActiveMembership
                    ? 'font-semibold text-emerald-700'
                    : membership
                      ? 'font-semibold text-amber-700'
                      : 'font-semibold text-[#65565E]'
                }
              >
                {hasActiveMembership
                  ? 'Active'
                  : membership
                    ? 'Expired'
                    : 'Not Active'}
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1B1418]">
              {hasActiveMembership
                ? formatRemainingTime(membership?.expiresAtMs)
                : membership
                  ? 'Your 7-day membership has expired'
                  : 'Pay what you want (minimum ₹10) and unlock 7 days of membership.'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#65565E]">
              {hasActiveMembership
                ? 'Unlimited public invitation links unlocked. Renewing early adds +7 days directly to your current expiry.'
                : 'Existing shared invitation links continue working. Renew manually anytime (no auto-pay) to create, activate, copy, or share links.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void refreshMembership()}
              className="p-2.5 rounded-xl border border-[#E6D7D1] text-[#65565E] hover:text-[#1B1418] cursor-pointer"
              title="Refresh membership status"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMembershipNote(undefined);
                setMembershipModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs sm:text-sm font-semibold hover:bg-rose-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              🍔 {hasActiveMembership ? 'Renew Membership (+7d)' : membership ? 'Renew Membership' : 'Unlock 7-Day Membership'}
            </button>
          </div>
        </div>

        {/* Membership Details Grid */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-[#7D6C75]">Last Amount Paid</p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#1B1418]">
              {membership?.lastAmountInr ? `₹${membership.lastAmountInr}` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#7D6C75]">Start Date</p>
            <p className="mt-1 font-mono text-xs sm:text-sm tabular-nums text-[#1B1418]">
              {membership?.startsAt ? formatDateTime(membership.startsAt) : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#7D6C75]">Expiry Date</p>
            <p className="mt-1 font-mono text-xs sm:text-sm tabular-nums text-[#1B1418]">
              {membership?.expiresAt ? formatDateTime(membership.expiresAt) : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#7D6C75]">Remaining Time</p>
            <p className="mt-1 font-mono text-xs sm:text-sm font-semibold tabular-nums text-[#1B1418]">
              {formatRemainingTime(membership?.expiresAtMs)}
            </p>
          </div>
        </div>

        {/* Payment History Table */}
        <div className="mt-6 pt-5 border-t border-[#F4ECE8]">
          <h3 className="text-sm font-semibold text-[#1B1418] mb-3">
            Membership Payment History ({membershipPayments.length})
          </h3>
          {membershipPayments.length === 0 ? (
            <p className="text-xs text-[#7D6C75] py-4">
              No membership payments yet. Pay ₹10 or more via PhonePe to unlock 7
              days of unlimited invitation links.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EFE6E2] text-[#7D6C75]">
                    <th className="py-2 pr-3 font-medium">Transaction ID</th>
                    <th className="py-2 px-3 font-medium">Amount</th>
                    <th className="py-2 px-3 font-medium">Status</th>
                    <th className="py-2 px-3 font-medium">Verification</th>
                    <th className="py-2 pl-3 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4ECE8]">
                  {membershipPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-3 font-mono text-[#1B1418]">
                        <div>{p.merchantTransactionId}</div>
                        {p.phonepeTransactionId && (
                          <div className="text-[11px] text-[#7D6C75]">
                            Ref: {p.phonepeTransactionId}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold tabular-nums">
                        ₹{p.amountInr}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold">
                        <span
                          className={
                            p.status === 'SUCCESS'
                              ? 'text-emerald-700'
                              : p.status === 'REFUNDED'
                                ? 'text-amber-700'
                                : p.status === 'FAILED'
                                  ? 'text-rose-700'
                                  : 'text-[#65565E]'
                          }
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#65565E]">
                        {p.verifiedByServer ? 'PhonePe Verified' : 'Awaiting Verification'}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-[#65565E]">
                        {formatDateTime(p.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Aggregate KPI Row (clean tabular numbers, hairline borders) */}
      <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#EFE6E2] rounded-2xl p-5">
          <p className="text-xs font-medium text-[#7D6C75]">Invitations</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1B1418]">
            {invitations.length}
          </p>
        </div>
        <div className="bg-white border border-[#EFE6E2] rounded-2xl p-5">
          <p className="text-xs font-medium text-[#7D6C75]">Total Link Visits</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1B1418]">
            {aggregateStats.visits}
          </p>
        </div>
        <div className="bg-white border border-[#EFE6E2] rounded-2xl p-5">
          <p className="text-xs font-medium text-[#7D6C75]">Total YES Clicks</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-rose-700">
            {aggregateStats.yes}
          </p>
        </div>
        <div className="bg-white border border-[#EFE6E2] rounded-2xl p-5">
          <p className="text-xs font-medium text-[#7D6C75]">NO Escape Attempts</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1B1418]">
            {aggregateStats.noEscapes}
          </p>
        </div>
      </div>

      {dashboardError && (
        <div
          role="alert"
          className="mt-6 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-900"
        >
          {dashboardError}
        </div>
      )}

      {/* Main Content */}
      {loadingList ? (
        <div className="py-20 text-center text-sm text-[#7D6C75]">
          Loading your invitations and private analytics...
        </div>
      ) : invitations.length === 0 ? (
        <div className="mt-10 bg-white border border-[#EFE6E2] rounded-3xl p-12 text-center">
          <h2 className="font-display text-2xl font-bold text-[#1B1418] mb-2">
            No invitations yet
          </h2>
          <p className="text-sm text-[#65565E] max-w-md mx-auto mb-6">
            Create your first playful Yes/No invitation to get a unique shareable link
            and start tracking visits and NO button escapes.
          </p>
          <Link
            to="/create"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create Your First Invitation
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Invitations List */}
          <div className="lg:col-span-5 space-y-3">
            {invitations.map((inv) => {
              const isSelected = inv.id === selectedId;
              const stats = analyticsMap[inv.id];
              return (
                <div
                  key={inv.id}
                  onClick={() => setSelectedId(inv.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(inv.id);
                    }
                  }}
                  className={`rounded-2xl border p-5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white border-rose-400 shadow-xs'
                      : 'bg-white/70 border-[#EFE6E2] hover:border-rose-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#7D6C75] mb-1">
                        <span>{inv.isActive ? 'Active' : 'Paused'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateTime(inv.createdAt)}</span>
                        {inv.templateId === 'retro-pixel-kawaii' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-rose-700">
                              Retro Date Planner
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#1B1418] truncate">
                        {inv.emoji ? `${inv.emoji} ` : ''}
                        {inv.question}
                      </h3>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#F4ECE8] flex items-center justify-between text-xs text-[#65565E]">
                    <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                      <span>{stats?.totalVisits ?? 0} visits</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-rose-700 font-semibold">
                        {stats?.totalYesClicks ?? 0} YES
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{stats?.totalNoEscapes ?? 0} escapes</span>
                      {(stats?.dateResponses.length ?? 0) > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-semibold">
                            {stats?.dateResponses.length} date plan
                            {stats?.dateResponses.length === 1 ? '' : 's'}
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleCopyLink(inv.id);
                      }}
                      className="inline-flex items-center gap-1 text-rose-700 font-semibold hover:text-rose-800 cursor-pointer whitespace-nowrap"
                    >
                      {copiedId === inv.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Column: Selected Invitation Analytics & Controls */}
          {selectedInvitation && (
            <div className="lg:col-span-7 bg-white border border-[#EFE6E2] rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#7D6C75] mb-1">
                    <span className="font-mono">/q/{selectedInvitation.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {selectedInvitation.isActive
                        ? 'Link Active'
                        : 'Link Paused'}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#1B1418]">
                    {selectedInvitation.emoji ? `${selectedInvitation.emoji} ` : ''}
                    {selectedInvitation.question}
                  </h2>
                </div>

                <button
                  type="button"
                  disabled={loadingAnalytics}
                  onClick={() => void handleRefreshSelectedAnalytics()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#1B1418] hover:border-rose-300 transition-colors cursor-pointer whitespace-nowrap self-start"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loadingAnalytics ? 'animate-spin' : ''}`}
                  />
                  Refresh
                </button>
              </div>

              {/* Share Link Bar & Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyLink(selectedInvitation.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedId === selectedInvitation.id ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Link Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Share Link
                    </>
                  )}
                </button>

                <Link
                  to={`/q/${selectedInvitation.id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#1B1418] hover:border-rose-300 transition-colors whitespace-nowrap"
                >
                  Open
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>

                <Link
                  to={`/create?edit=${selectedInvitation.id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#1B1418] hover:border-rose-300 transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </Link>

                <button
                  type="button"
                  disabled={busyActionId === selectedInvitation.id}
                  onClick={() => void handleToggleActive(selectedInvitation)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#1B1418] hover:border-rose-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {selectedInvitation.isActive ? (
                    <>
                      <PauseCircle className="w-3.5 h-3.5" />
                      Pause Link
                    </>
                  ) : (
                    <>
                      <PlayCircle className="w-3.5 h-3.5" />
                      Resume Link
                    </>
                  )}
                </button>

                {confirmDeleteId === selectedInvitation.id ? (
                  <div className="inline-flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      disabled={busyActionId === selectedInvitation.id}
                      onClick={() => void handleDelete(selectedInvitation.id)}
                      className="px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer whitespace-nowrap"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-3 py-2 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#65565E] cursor-pointer whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedInvitation.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#7D6C75] hover:text-red-600 transition-colors cursor-pointer whitespace-nowrap ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                )}
              </div>

              {/* Per-Invitation Metrics */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#F4ECE8]">
                <div>
                  <p className="text-xs text-[#7D6C75]">Link Visits</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1B1418]">
                    {selectedAnalytics?.totalVisits ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#7D6C75]">YES Clicks</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-rose-700">
                    {selectedAnalytics?.totalYesClicks ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#7D6C75]">NO Escapes</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1B1418]">
                    {selectedAnalytics?.totalNoEscapes ?? 0}
                  </p>
                </div>
              </div>

              {/* Private Secret Message Vault Toggle */}
              <div className="pt-4 border-t border-[#F4ECE8]">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#1B1418]">
                    Hidden Secret Message
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleToggleRevealSecret()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:text-rose-800 cursor-pointer"
                  >
                    {showSecret ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        Hide
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        Reveal for me
                      </>
                    )}
                  </button>
                </div>
                {showSecret && (
                  <p className="mt-3 rounded-xl bg-[#FDFBF9] border border-[#EFE6E2] p-4 text-sm text-[#1B1418] whitespace-pre-line leading-relaxed">
                    {secretText || 'No secret message saved.'}
                  </p>
                )}
              </div>

              {/* Confirmed Date Plan Responses (Retro Pixel Kawaii Date Planner) */}
              {(selectedInvitation.templateId === 'retro-pixel-kawaii' ||
                (selectedAnalytics?.dateResponses.length ?? 0) > 0) && (
                <div className="pt-4 border-t border-[#F4ECE8]">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-rose-600" />
                      <h3 className="text-sm font-semibold text-[#1B1418]">
                        Confirmed Date Plans (
                        {selectedAnalytics?.dateResponses.length ?? 0})
                      </h3>
                    </div>
                    {selectedInvitation.templateId === 'retro-pixel-kawaii' && (
                      <span className="text-xs text-[#7D6C75]">
                        Mode:{' '}
                        {selectedInvitation.retroConfig?.prankMode === 'escaping-no'
                          ? 'Escaping NO'
                          : 'Growing YES'}
                      </span>
                    )}
                  </div>

                  {!selectedAnalytics ||
                  selectedAnalytics.dateResponses.length === 0 ? (
                    <p className="text-sm text-[#7D6C75] py-5 text-center bg-[#FDFBF9] rounded-xl border border-[#EFE6E2]">
                      No date plan locked in yet. Once your receiver says YES and
                      picks a date &amp; activity, their response will appear here.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {selectedAnalytics.dateResponses.map((resp) => (
                        <div
                          key={resp.sessionId}
                          className="rounded-xl border border-rose-200 bg-rose-50/40 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-rose-200/70">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="w-4 h-4" />
                              Accepted (YES) · {resp.confirmationStatus}
                            </span>
                            <span className="text-xs font-mono tabular-nums text-[#65565E]">
                              {formatDateTime(resp.respondedAt)} ·{' '}
                              <span className="capitalize">{resp.deviceType}</span>
                            </span>
                          </div>
                          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                            <div>
                              <p className="text-[11px] font-medium text-[#7D6C75]">
                                Selected Date
                              </p>
                              <p className="mt-0.5 font-semibold text-[#1B1418]">
                                {formatRetroDateLabel(resp.selectedDate)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] font-medium text-[#7D6C75]">
                                Selected Activity
                              </p>
                              <p className="mt-0.5 font-semibold text-[#1B1418]">
                                {resp.selectedActivity}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Visitor & Response Timeline Table */}
              <div className="pt-4 border-t border-[#F4ECE8]">
                <h3 className="text-sm font-semibold text-[#1B1418] mb-3">
                  Visits & Response Timeline
                </h3>

                {!selectedAnalytics || selectedAnalytics.sessions.length === 0 ? (
                  <p className="text-sm text-[#7D6C75] py-6 text-center bg-[#FDFBF9] rounded-xl border border-[#EFE6E2]">
                    No visits recorded yet. Copy and share your link to see live
                    responses here.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#EFE6E2] text-xs text-[#7D6C75]">
                          <th className="py-2.5 pr-3 font-medium">Outcome</th>
                          <th className="py-2.5 px-3 font-medium">Opened</th>
                          <th className="py-2.5 px-3 font-medium">Said YES</th>
                          <th className="py-2.5 px-3 font-medium text-right">
                            NO Escapes
                          </th>
                          <th className="py-2.5 pl-3 font-medium text-right">
                            Device
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4ECE8]">
                        {selectedAnalytics.sessions.map((session) => (
                          <tr key={session.sessionId} className="text-[#1B1418]">
                            <td className="py-3 pr-3 whitespace-nowrap">
                              {session.saidYes ? (
                                <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
                                  <CheckCircle2 className="w-4 h-4" />
                                  Said YES
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-[#65565E]">
                                  <Clock className="w-4 h-4" />
                                  Visited
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-xs text-[#65565E] whitespace-nowrap font-mono tabular-nums">
                              {formatDateTime(session.visitedAt)}
                            </td>
                            <td className="py-3 px-3 text-xs text-[#65565E] whitespace-nowrap font-mono tabular-nums">
                              {session.saidYes
                                ? formatDateTime(session.yesAt)
                                : '—'}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                              {session.noAttempts}
                            </td>
                            <td className="py-3 pl-3 text-right text-xs capitalize text-[#65565E]">
                              {session.deviceType}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <BuyMeABurgerModal
        open={membershipModalOpen}
        onClose={() => setMembershipModalOpen(false)}
        contextNote={membershipNote}
      />
    </div>
  );
}
