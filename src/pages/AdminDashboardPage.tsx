import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Crown,
  Download,
  ExternalLink,
  Flag,
  Heart,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Palette,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { MEDIA_GALLERY_ITEMS, THEME_PRESETS } from '../data/presets';
import {
  deleteInvitation,
  setInvitationActiveStatus,
} from '../lib/invitationsService';
import {
  adminDeleteCustomTheme,
  adminDeleteGalleryMedia,
  adminRefundMembershipPayment,
  adminSaveCustomTheme,
  adminSaveWebsiteSettings,
  adminSetUserBlocked,
  adminToggleMediaEnabled,
  adminUpdatePaymentRecord,
  adminUpdateReportStatus,
  adminUploadGalleryMedia,
  AdminSnapshotData,
  DEFAULT_WEBSITE_SETTINGS,
  exportRowsToCsv,
  fetchAdminDashboardData,
  logAdminAction,
  verifyAdminOnServer,
  verifyPhonePePaymentStatus,
} from '../lib/platformService';
import {
  CustomThemeDoc,
  formatRemainingTime,
  isMembershipCurrentlyActive,
  MediaGalleryDoc,
  MembershipPaymentDoc,
  MembershipPaymentStatus,
  ReportStatus,
  SupportPaymentDoc,
  WebsiteSettingsDoc,
} from '../types/invitation';

type AdminTab =
  | 'overview'
  | 'users'
  | 'analytics'
  | 'invitations'
  | 'memberships'
  | 'support'
  | 'media'
  | 'themes'
  | 'reports'
  | 'settings'
  | 'logs'
  | 'export';

type TimeRange = 'daily' | 'weekly' | 'monthly' | 'yearly';

const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'User Management', icon: Users },
  { id: 'analytics', label: 'User Analytics', icon: BarChart3 },
  { id: 'invitations', label: 'Invitations', icon: Heart },
  { id: 'memberships', label: 'Membership Management', icon: Crown },
  { id: 'support', label: 'Legacy Support Log', icon: Utensils },
  { id: 'media', label: 'Media Manager', icon: ImageIcon },
  { id: 'themes', label: 'Theme Manager', icon: Palette },
  { id: 'reports', label: 'Reports & Moderation', icon: Flag },
  { id: 'settings', label: 'Website Settings', icon: Settings },
  { id: 'logs', label: 'Admin Audit Logs', icon: ClipboardList },
  { id: 'export', label: 'Data Export', icon: Download },
];

const RANGE_DAYS: Record<TimeRange, number> = {
  daily: 1,
  weekly: 7,
  monthly: 30,
  yearly: 365,
};

function formatDate(d: Date | null): string {
  if (!d) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(d: Date | null): string {
  if (!d) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isWithinDays(date: Date | null, days: number): boolean {
  if (!date) return false;
  return Date.now() - date.getTime() <= days * 24 * 60 * 60 * 1000;
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const { user, authReady, signOutUser } = useAuth();

  const [verifying, setVerifying] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [data, setData] = useState<AdminSnapshotData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const [phonepeHealth, setPhonepeHealth] = useState<{
    configured: boolean;
    env: string;
    hasMerchantId: boolean;
    hasSaltKey: boolean;
  } | null>(null);

  // Filters & search state
  const [timeRange, setTimeRange] = useState<TimeRange>('monthly');
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [invSearch, setInvSearch] = useState('');
  const [invFilter, setInvFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [supportRange, setSupportRange] = useState<'all' | 'daily' | 'weekly' | 'monthly'>('all');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberStatusFilter, setMemberStatusFilter] = useState<'all' | 'active' | 'expired'>('all');
  const [memberPayFilter, setMemberPayFilter] = useState<'all' | MembershipPaymentStatus>('all');
  const [reportFilter, setReportFilter] = useState<'all' | ReportStatus>('all');
  const [logSearch, setLogSearch] = useState('');

  // Inline confirmation & action states
  const [confirmDeleteInvId, setConfirmDeleteInvId] = useState<string | null>(null);
  const [confirmDeleteMediaId, setConfirmDeleteMediaId] = useState<string | null>(null);
  const [confirmDeleteThemeId, setConfirmDeleteThemeId] = useState<string | null>(null);
  const [refundTarget, setRefundTarget] = useState<SupportPaymentDoc | null>(null);
  const [refundNote, setRefundNote] = useState('');
  const [memberRefundTarget, setMemberRefundTarget] = useState<MembershipPaymentDoc | null>(null);
  const [memberRefundNote, setMemberRefundNote] = useState('');
  const [memberRevokeOnRefund, setMemberRevokeOnRefund] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Media upload form
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaUrlInput, setMediaUrlInput] = useState('');
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaCaption, setMediaCaption] = useState('');
  const [mediaCategory, setMediaCategory] =
    useState<MediaGalleryDoc['category']>('san-andreas');
  const [mediaAnimated, setMediaAnimated] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Theme editor form
  const [editingThemeId, setEditingThemeId] = useState<string | undefined>(undefined);
  const [themeName, setThemeName] = useState('');
  const [themeVibe, setThemeVibe] = useState('');
  const [themeBgFrom, setThemeBgFrom] = useState('#FFF1F4');
  const [themeBgTo, setThemeBgTo] = useState('#FFE0E8');
  const [themeAccent, setThemeAccent] = useState('#E11D48');
  const [themeIsDark, setThemeIsDark] = useState(false);
  const [themeDisableAnim, setThemeDisableAnim] = useState(false);
  const [themeBgUrl, setThemeBgUrl] = useState('');
  const [themeEnabled, setThemeEnabled] = useState(true);
  const [savingTheme, setSavingTheme] = useState(false);

  // Website settings form
  const [settingsForm, setSettingsForm] = useState<
    Omit<WebsiteSettingsDoc, 'updatedAt' | 'updatedBy'>
  >({
    siteName: DEFAULT_WEBSITE_SETTINGS.siteName,
    tagline: DEFAULT_WEBSITE_SETTINGS.tagline,
    logoUrl: DEFAULT_WEBSITE_SETTINGS.logoUrl,
    maintenanceMode: DEFAULT_WEBSITE_SETTINGS.maintenanceMode,
    maintenanceMessage: DEFAULT_WEBSITE_SETTINGS.maintenanceMessage,
    enableSupportWidget: DEFAULT_WEBSITE_SETTINGS.enableSupportWidget,
    enablePublicReports: DEFAULT_WEBSITE_SETTINGS.enablePublicReports,
    enableGallery: DEFAULT_WEBSITE_SETTINGS.enableGallery,
    defaultThemeId: DEFAULT_WEBSITE_SETTINGS.defaultThemeId,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const flashNotice = (msg: string) => {
    setErrorNotice(null);
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    setErrorNotice(null);
    try {
      const [snapshot, idToken] = await Promise.all([
        fetchAdminDashboardData(),
        user.getIdToken(),
      ]);
      setData(snapshot);
      setSettingsForm({
        siteName: snapshot.settings.siteName,
        tagline: snapshot.settings.tagline,
        logoUrl: snapshot.settings.logoUrl,
        maintenanceMode: snapshot.settings.maintenanceMode,
        maintenanceMessage: snapshot.settings.maintenanceMessage,
        enableSupportWidget: snapshot.settings.enableSupportWidget,
        enablePublicReports: snapshot.settings.enablePublicReports,
        enableGallery: snapshot.settings.enableGallery,
        defaultThemeId: snapshot.settings.defaultThemeId,
      });

      const healthRes = await fetch('/api/admin/payments/health', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (healthRes.ok) {
        const healthJson = (await healthRes.json()) as {
          configured: boolean;
          env: string;
          hasMerchantId: boolean;
          hasSaltKey: boolean;
        };
        setPhonepeHealth(healthJson);
      }
    } catch (err) {
      setErrorNotice(
        err instanceof Error
          ? err.message
          : 'Could not load admin dashboard records.',
      );
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      navigate('/admin/login', { replace: true });
      return;
    }

    let active = true;
    setVerifying(true);
    void verifyAdminOnServer(user).then((res) => {
      if (!active) return;
      if (res.authorized) {
        setAuthorized(true);
        setAdminEmail(res.email || user.email || '');
        setVerifying(false);
      } else {
        setAuthorized(false);
        setVerifying(false);
      }
    });

    return () => {
      active = false;
    };
  }, [authReady, user, navigate]);

  useEffect(() => {
    if (authorized) {
      void loadDashboard();
    }
  }, [authorized, loadDashboard]);

  // Derived analytics & aggregations
  const metrics = useMemo(() => {
    if (!data) {
      return {
        totalUsers: 0,
        activeUsers7d: 0,
        returningUsers: 0,
        retentionRate: 0,
        totalInvitations: 0,
        totalVisits: 0,
        totalYes: 0,
        totalNoEscapes: 0,
        verifiedSupportInr: 0,
        supporterCount: 0,
        avgSupportInr: 0,
        activeMembershipsCount: 0,
        expiredMembershipsCount: 0,
        totalMembershipRevenue: 0,
        dailyMembershipRevenue: 0,
        weeklyMembershipRevenue: 0,
        monthlyMembershipRevenue: 0,
        failedMemberPaymentsCount: 0,
        refundedMemberPaymentsCount: 0,
        membershipRevenueSeries: [] as { label: string; revenue: number; count: number }[],
        openReports: 0,
        invitationsByCreator: {} as Record<string, number>,
        reportsByTarget: {} as Record<string, number>,
        themeDistribution: [] as { name: string; count: number }[],
        deviceBreakdown: [] as { name: string; value: number }[],
        activitySeries: [] as { label: string; invitations: number; users: number }[],
      };
    }

    const rangeDays = RANGE_DAYS[timeRange];
    const usersInRange = data.users.filter((u) => isWithinDays(u.createdAt, rangeDays));
    const invsInRange = data.invitations.filter((i) =>
      isWithinDays(i.createdAt, rangeDays),
    );

    const activeUsers7d = data.users.filter((u) => isWithinDays(u.lastActiveAt, 7)).length;
    const returningUsers = data.users.filter((u) => {
      if (!u.createdAt || !u.lastActiveAt) return false;
      return u.lastActiveAt.getTime() - u.createdAt.getTime() > 60 * 60 * 1000;
    }).length;
    const retentionRate =
      data.users.length > 0 ? Math.round((returningUsers / data.users.length) * 100) : 0;

    let totalVisits = 0;
    let totalYes = 0;
    let totalNoEscapes = 0;
    let mobileCount = 0;
    let tabletCount = 0;
    let desktopCount = 0;

    for (const stat of Object.values(data.analyticsByInvitation)) {
      totalVisits += stat.totalVisits;
      totalYes += stat.totalYesClicks;
      totalNoEscapes += stat.totalNoEscapes;
      mobileCount += stat.mobileVisits;
      tabletCount += stat.tabletVisits;
      desktopCount += stat.desktopVisits;
    }

    // Fallback to user device types if no session visits exist yet
    if (mobileCount + tabletCount + desktopCount === 0) {
      for (const u of data.users) {
        if (u.deviceType === 'mobile') mobileCount += 1;
        else if (u.deviceType === 'tablet') tabletCount += 1;
        else desktopCount += 1;
      }
    }

    const verifiedPayments = data.payments.filter((p) => p.status === 'SUCCESS');
    const verifiedSupportInr = verifiedPayments.reduce((s, p) => s + p.amountInr, 0);
    const supporterCount = verifiedPayments.length;
    const avgSupportInr =
      supporterCount > 0 ? Math.round(verifiedSupportInr / supporterCount) : 0;

    const invitationsByCreator: Record<string, number> = {};
    const themeCounts: Record<string, number> = {};
    for (const inv of data.invitations) {
      invitationsByCreator[inv.creatorUid] =
        (invitationsByCreator[inv.creatorUid] || 0) + 1;
      themeCounts[inv.themeId] = (themeCounts[inv.themeId] || 0) + 1;
    }

    const reportsByTarget: Record<string, number> = {};
    for (const r of data.reports) {
      reportsByTarget[r.targetId] = (reportsByTarget[r.targetId] || 0) + 1;
    }

    const themeDistribution = Object.entries(themeCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const deviceBreakdown = [
      { name: 'Mobile', value: mobileCount },
      { name: 'Desktop', value: desktopCount },
      { name: 'Tablet', value: tabletCount },
    ].filter((d) => d.value > 0);

    // Build 7-bucket timeline chart across selected range
    const bucketCount = timeRange === 'daily' ? 6 : 7;
    const bucketSpanMs = (rangeDays * 24 * 60 * 60 * 1000) / bucketCount;
    const now = Date.now();
    const activitySeries = Array.from({ length: bucketCount }, (_, idx) => {
      const start = now - (bucketCount - idx) * bucketSpanMs;
      const end = start + bucketSpanMs;
      const bucketDate = new Date(end);
      const label =
        timeRange === 'daily'
          ? bucketDate.toLocaleTimeString('en-IN', { hour: '2-digit' })
          : bucketDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

      const invitations = invsInRange.filter((i) => {
        const t = i.createdAt?.getTime() ?? 0;
        return t >= start && t <= end;
      }).length;
      const users = usersInRange.filter((u) => {
        const t = u.createdAt?.getTime() ?? 0;
        return t >= start && t <= end;
      }).length;

      return { label, invitations, users };
    });

    const activeMembershipsCount = data.memberships.filter((m) =>
      isMembershipCurrentlyActive(m),
    ).length;
    const expiredMembershipsCount = data.memberships.filter(
      (m) => m.expiresAtMs > 0 && !isMembershipCurrentlyActive(m),
    ).length;

    const successfulMemberPayments = data.membershipPayments.filter(
      (p) => p.status === 'SUCCESS' && p.verifiedByServer,
    );
    const totalMembershipRevenue = successfulMemberPayments.reduce(
      (sum, p) => sum + p.amountInr,
      0,
    );
    const dailyMembershipRevenue = successfulMemberPayments
      .filter((p) => isWithinDays(p.createdAt, 1))
      .reduce((sum, p) => sum + p.amountInr, 0);
    const weeklyMembershipRevenue = successfulMemberPayments
      .filter((p) => isWithinDays(p.createdAt, 7))
      .reduce((sum, p) => sum + p.amountInr, 0);
    const monthlyMembershipRevenue = successfulMemberPayments
      .filter((p) => isWithinDays(p.createdAt, 30))
      .reduce((sum, p) => sum + p.amountInr, 0);
    const failedMemberPaymentsCount = data.membershipPayments.filter(
      (p) => p.status === 'FAILED',
    ).length;
    const refundedMemberPaymentsCount = data.membershipPayments.filter(
      (p) => p.status === 'REFUNDED',
    ).length;

    const dayMs = 24 * 60 * 60 * 1000;
    const membershipRevenueSeries = Array.from({ length: 7 }, (_, idx) => {
      const end = now - (6 - idx) * dayMs;
      const start = end - dayMs;
      const bucketDate = new Date(end);
      const label = bucketDate.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
      });
      const dayPayments = successfulMemberPayments.filter((p) => {
        const t = p.createdAt?.getTime() ?? p.periodStartMs ?? 0;
        return t >= start && t <= end;
      });
      return {
        label,
        revenue: dayPayments.reduce((s, p) => s + p.amountInr, 0),
        count: dayPayments.length,
      };
    });

    return {
      totalUsers: data.users.length,
      activeUsers7d,
      returningUsers,
      retentionRate,
      totalInvitations: data.invitations.length,
      totalVisits,
      totalYes,
      totalNoEscapes,
      verifiedSupportInr,
      supporterCount,
      avgSupportInr,
      activeMembershipsCount,
      expiredMembershipsCount,
      totalMembershipRevenue,
      dailyMembershipRevenue,
      weeklyMembershipRevenue,
      monthlyMembershipRevenue,
      failedMemberPaymentsCount,
      refundedMemberPaymentsCount,
      membershipRevenueSeries,
      openReports: data.reports.filter((r) => r.status === 'open').length,
      invitationsByCreator,
      reportsByTarget,
      themeDistribution,
      deviceBreakdown,
      activitySeries,
    };
  }, [data, timeRange]);

  const userLookup = useMemo(() => {
    const map: Record<string, { name: string; email: string }> = {};
    for (const u of data?.users ?? []) {
      map[u.uid] = { name: u.displayName, email: u.email };
    }
    return map;
  }, [data?.users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return (data?.users ?? []).filter((u) => {
      if (userFilter === 'active' && u.isBlocked) return false;
      if (userFilter === 'blocked' && !u.isBlocked) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [data?.users, userSearch, userFilter]);

  const filteredInvitations = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return (data?.invitations ?? []).filter((inv) => {
      if (invFilter === 'active' && !inv.isActive) return false;
      if (invFilter === 'paused' && inv.isActive) return false;
      if (!q) return true;
      const creator = userLookup[inv.creatorUid];
      return (
        inv.question.toLowerCase().includes(q) ||
        inv.id.toLowerCase().includes(q) ||
        inv.themeId.toLowerCase().includes(q) ||
        (creator?.email.toLowerCase().includes(q) ?? false) ||
        (creator?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data?.invitations, invSearch, invFilter, userLookup]);

  const filteredPayments = useMemo(() => {
    const list = data?.payments ?? [];
    if (supportRange === 'all') return list;
    const days =
      supportRange === 'daily' ? 1 : supportRange === 'weekly' ? 7 : 30;
    return list.filter((p) => isWithinDays(p.createdAt, days));
  }, [data?.payments, supportRange]);

  const filteredMemberships = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return (data?.memberships ?? []).filter((m) => {
      const active = isMembershipCurrentlyActive(m);
      if (memberStatusFilter === 'active' && !active) return false;
      if (memberStatusFilter === 'expired' && active) return false;
      if (!q) return true;
      const profile = userLookup[m.uid];
      return (
        m.userName.toLowerCase().includes(q) ||
        m.userEmail.toLowerCase().includes(q) ||
        m.uid.toLowerCase().includes(q) ||
        m.lastTransactionId.toLowerCase().includes(q) ||
        (profile?.name.toLowerCase().includes(q) ?? false) ||
        (profile?.email.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data?.memberships, memberSearch, memberStatusFilter, userLookup]);

  const filteredMembershipPayments = useMemo(() => {
    const list = data?.membershipPayments ?? [];
    if (memberPayFilter === 'all') return list;
    return list.filter((p) => p.status === memberPayFilter);
  }, [data?.membershipPayments, memberPayFilter]);

  const filteredReports = useMemo(() => {
    const list = data?.reports ?? [];
    if (reportFilter === 'all') return list;
    return list.filter((r) => r.status === reportFilter);
  }, [data?.reports, reportFilter]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    const list = data?.logs ?? [];
    if (!q) return list;
    return list.filter(
      (l) =>
        l.actionType.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.targetId.toLowerCase().includes(q),
    );
  }, [data?.logs, logSearch]);

  // Action Handlers
  const handleToggleBlockUser = async (
    uid: string,
    nextBlocked: boolean,
    displayName: string,
  ) => {
    setBusyId(uid);
    try {
      await adminSetUserBlocked(uid, nextBlocked, displayName);
      flashNotice(`${nextBlocked ? 'Blocked' : 'Unblocked'} ${displayName}.`);
      await loadDashboard();
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : 'Failed to update user status.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleInvitation = async (invId: string, nextActive: boolean) => {
    setBusyId(invId);
    try {
      await setInvitationActiveStatus(invId, nextActive, true);
      await logAdminAction({
        actionType: nextActive ? 'INVITATION_ENABLED' : 'INVITATION_DISABLED',
        targetType: 'invitations',
        targetId: invId,
        summary: `${nextActive ? 'Re-enabled' : 'Disabled'} invitation ${invId}.`,
      });
      flashNotice(
        `Invitation ${invId} ${nextActive ? 're-enabled' : 'disabled'}.`,
      );
      await loadDashboard();
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : 'Failed to update invitation.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteInvitation = async (invId: string) => {
    setBusyId(invId);
    try {
      await deleteInvitation(invId);
      await logAdminAction({
        actionType: 'INVITATION_DELETED',
        targetType: 'invitations',
        targetId: invId,
        summary: `Permanently deleted invitation ${invId}.`,
      });
      setConfirmDeleteInvId(null);
      flashNotice(`Deleted invitation ${invId}.`);
      await loadDashboard();
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : 'Failed to delete invitation.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReverifyPayment = async (payment: SupportPaymentDoc) => {
    setBusyId(payment.id);
    try {
      const check = await verifyPhonePePaymentStatus(payment.merchantTransactionId);
      await adminUpdatePaymentRecord(payment.id, {
        status: check.status,
        phonepeTransactionId: check.phonepeTransactionId || payment.phonepeTransactionId,
        verifiedByServer: check.verified,
      });
      flashNotice(`Synced payment ${payment.merchantTransactionId}: ${check.status}`);
      await loadDashboard();
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : 'Unable to verify payment status.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    setBusyId(refundTarget.id);
    try {
      await adminUpdatePaymentRecord(refundTarget.id, {
        status: 'REFUNDED',
        refundNote: refundNote.trim() || 'Marked refunded by admin',
      });
      setRefundTarget(null);
      setRefundNote('');
      flashNotice(`Marked ${refundTarget.merchantTransactionId} as REFUNDED.`);
      await loadDashboard();
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : 'Could not update refund record.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyMembershipPayment = async (payment: MembershipPaymentDoc) => {
    setBusyId(payment.id);
    try {
      const check = await verifyPhonePePaymentStatus(payment.merchantTransactionId);
      flashNotice(
        `Verified membership transaction ${payment.merchantTransactionId}: ${check.status}${
          check.verified ? ' (Server verified)' : ''
        }`,
      );
      await loadDashboard();
    } catch (err) {
      setErrorNotice(
        err instanceof Error
          ? err.message
          : 'Unable to verify membership payment with PhonePe.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmMemberRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberRefundTarget) return;
    setBusyId(memberRefundTarget.id);
    try {
      await adminRefundMembershipPayment(
        memberRefundTarget,
        memberRefundNote.trim() || 'Marked refunded by admin',
        memberRevokeOnRefund,
      );
      setMemberRefundTarget(null);
      setMemberRefundNote('');
      setMemberRevokeOnRefund(true);
      flashNotice(
        `Marked ${memberRefundTarget.merchantTransactionId} as REFUNDED${
          memberRevokeOnRefund ? ' and expired active pass.' : '.'
        }`,
      );
      await loadDashboard();
    } catch (err) {
      setErrorNotice(
        err instanceof Error
          ? err.message
          : 'Could not process membership refund record.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleUploadMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadingMedia(true);
    setErrorNotice(null);
    try {
      await adminUploadGalleryMedia({
        file: mediaFile,
        externalUrl: mediaUrlInput,
        title: mediaTitle || 'Gallery Media',
        caption: mediaCaption,
        category: mediaCategory,
        isAnimated: mediaAnimated,
      });
      setMediaFile(null);
      setMediaUrlInput('');
      setMediaTitle('');
      setMediaCaption('');
      setMediaAnimated(false);
      flashNotice('Media added to gallery.');
      await loadDashboard();
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : 'Failed to upload gallery media.',
      );
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSaveTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTheme(true);
    setErrorNotice(null);
    try {
      await adminSaveCustomTheme({
        id: editingThemeId,
        name: themeName,
        vibe: themeVibe,
        bgColorFrom: themeBgFrom,
        bgColorTo: themeBgTo,
        accentColor: themeAccent,
        isDark: themeIsDark,
        disableAnimations: themeDisableAnim,
        backgroundUrl: themeBgUrl,
        enabled: themeEnabled,
      });
      setEditingThemeId(undefined);
      setThemeName('');
      setThemeVibe('');
      setThemeBgUrl('');
      flashNotice(editingThemeId ? 'Custom theme updated.' : 'Custom theme created.');
      await loadDashboard();
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : 'Failed to save custom theme.',
      );
    } finally {
      setSavingTheme(false);
    }
  };

  const startEditTheme = (t: CustomThemeDoc) => {
    setEditingThemeId(t.id);
    setThemeName(t.name);
    setThemeVibe(t.vibe);
    setThemeBgFrom(t.bgColorFrom);
    setThemeBgTo(t.bgColorTo);
    setThemeAccent(t.accentColor);
    setThemeIsDark(t.isDark);
    setThemeDisableAnim(t.disableAnimations);
    setThemeBgUrl(t.backgroundUrl);
    setThemeEnabled(t.enabled);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setErrorNotice(null);
    try {
      await adminSaveWebsiteSettings(settingsForm);
      flashNotice('Website settings saved.');
      await loadDashboard();
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : 'Failed to save settings.',
      );
    } finally {
      setSavingSettings(false);
    }
  };

  if (verifying) {
    return (
      <div className="min-h-dvh bg-[#FAF8F6] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#1B1418] mx-auto" />
          <p className="text-sm text-[#65565E]">Verifying admin session...</p>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-dvh bg-[#FAF8F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#EAE2DE] rounded-3xl p-8 text-center">
          <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto mb-4" />
          <h1 className="font-display text-2xl font-bold text-[#1B1418]">
            Access Denied
          </h1>
          <p className="mt-2 text-sm text-[#65565E]">
            Your account is not authorized to view the administrator dashboard.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="px-4 py-2.5 rounded-xl bg-[#1B1418] text-white text-xs font-semibold cursor-pointer"
            >
              Sign Out
            </button>
            <Link
              to="/"
              className="px-4 py-2.5 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#1B1418]"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];
  const DEVICE_COLORS = ['#E11D48', '#1B1418', '#9A8A92'];

  return (
    <div className="min-h-dvh bg-[#FAF8F6] text-[#1B1418] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#EAE2DE]">
        <div className="px-6 py-5 border-b border-[#F1EAE6]">
          <Link to="/" className="font-display text-lg font-bold text-[#1B1418] block">
            Just Say Yes!
          </Link>
          <p className="text-[11px] text-[#7D6C75] mt-0.5">Admin Control Center</p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1B1418] text-white'
                    : 'text-[#65565E] hover:bg-[#FAF4F0] hover:text-[#1B1418]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'reports' && metrics.openReports > 0 && (
                  <span className="font-mono tabular-nums text-[11px] text-rose-400">
                    {metrics.openReports}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#F1EAE6] space-y-2">
          <div className="text-[11px] text-[#7D6C75] truncate font-mono">
            {adminEmail}
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="flex-1 text-center px-3 py-2 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#1B1418] hover:border-rose-300"
            >
              Public Site
            </Link>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="px-3 py-2 rounded-xl bg-[#FAF4F0] text-xs font-semibold text-[#65565E] hover:text-[#1B1418] cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-50 bg-black/45 lg:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-72 max-w-[85vw] h-full bg-white flex flex-col border-r border-[#EAE2DE]"
          >
            <div className="px-5 py-4 border-b border-[#F1EAE6] flex items-center justify-between">
              <span className="font-display font-bold text-[#1B1418]">
                Admin Menu
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-[#65565E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#1B1418] text-white'
                        : 'text-[#65565E] hover:bg-[#FAF4F0]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-[#FAF8F6]/90 backdrop-blur-md border-b border-[#EAE2DE] px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white border border-[#EAE2DE] text-[#1B1418]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] text-[#7D6C75]">
                Admin · {activeNavMeta.label}
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1B1418] truncate">
                {activeNavMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={loadingData}
              onClick={() => void loadDashboard()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#EAE2DE] text-xs font-semibold text-[#1B1418] hover:border-rose-300 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </header>

        {/* Notices */}
        <div className="px-4 sm:px-8 pt-4 space-y-2">
          {statusNotice && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusNotice}</span>
            </div>
          )}
          {errorNotice && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-medium text-rose-900"
            >
              {errorNotice}
            </div>
          )}
        </div>

        <main className="flex-1 p-4 sm:p-8 space-y-6">
          {loadingData && !data ? (
            <div className="py-20 text-center text-sm text-[#65565E]">
              Loading live platform data from Firestore...
            </div>
          ) : (
            <>
              {/* A. OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-[#65565E]">
                      Live metrics aggregated directly from Firestore collections.
                    </p>
                    <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#EAE2DE] rounded-xl">
                      {(['daily', 'weekly', 'monthly', 'yearly'] as TimeRange[]).map(
                        (range) => (
                          <button
                            key={range}
                            type="button"
                            onClick={() => setTimeRange(range)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                              timeRange === range
                                ? 'bg-[#1B1418] text-white'
                                : 'text-[#65565E] hover:text-[#1B1418]'
                            }`}
                          >
                            {range}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  {/* KPI Grid */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Total Users</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#1B1418]">
                        {metrics.totalUsers}
                      </p>
                      <p className="mt-1 text-[11px] text-[#7D6C75]">
                        {metrics.activeUsers7d} active in last 7d
                      </p>
                    </div>
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Total Invitations</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#1B1418]">
                        {metrics.totalInvitations}
                      </p>
                      <p className="mt-1 text-[11px] text-[#7D6C75]">
                        {metrics.totalVisits} visits recorded
                      </p>
                    </div>
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">YES / NO Escapes</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#1B1418]">
                        {metrics.totalYes} / {metrics.totalNoEscapes}
                      </p>
                      <p className="mt-1 text-[11px] text-[#7D6C75]">
                        YES confirmations vs dodges
                      </p>
                    </div>
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Membership Revenue</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#1B1418]">
                        ₹{metrics.totalMembershipRevenue.toLocaleString('en-IN')}
                      </p>
                      <p className="mt-1 text-[11px] text-[#7D6C75]">
                        {metrics.activeMembershipsCount} active · {metrics.expiredMembershipsCount} expired · {metrics.openReports} reports
                      </p>
                    </div>
                  </div>

                  {/* Charts Row */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-8 bg-white border border-[#EAE2DE] rounded-2xl p-6">
                      <h2 className="text-sm font-semibold text-[#1B1418] mb-1">
                        Growth & Invitation Activity ({timeRange})
                      </h2>
                      <p className="text-xs text-[#7D6C75] mb-4">
                        New invitations created and new creator sign-ups over time
                      </p>
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={metrics.activitySeries}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#F1EAE6" />
                            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Area
                              type="monotone"
                              dataKey="invitations"
                              name="Invitations"
                              stroke="#E11D48"
                              fill="#FFE4E6"
                              strokeWidth={2}
                            />
                            <Area
                              type="monotone"
                              dataKey="users"
                              name="New Users"
                              stroke="#1B1418"
                              fill="#E7E5E4"
                              strokeWidth={2}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="lg:col-span-4 bg-white border border-[#EAE2DE] rounded-2xl p-6 flex flex-col">
                      <h2 className="text-sm font-semibold text-[#1B1418] mb-1">
                        Popular Themes
                      </h2>
                      <p className="text-xs text-[#7D6C75] mb-4">
                        Most chosen visual themes across invitations
                      </p>
                      {metrics.themeDistribution.length === 0 ? (
                        <p className="text-xs text-[#8D7B84] my-auto text-center py-10">
                          No invitations created yet.
                        </p>
                      ) : (
                        <div className="space-y-3 flex-1">
                          {metrics.themeDistribution.map((item) => {
                            const pct =
                              metrics.totalInvitations > 0
                                ? Math.round((item.count / metrics.totalInvitations) * 100)
                                : 0;
                            return (
                              <div key={item.name} className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-medium text-[#1B1418] truncate">
                                    {item.name}
                                  </span>
                                  <span className="font-mono tabular-nums text-[#65565E]">
                                    {item.count} ({pct}%)
                                  </span>
                                </div>
                                <div className="h-1.5 rounded-full bg-[#F4ECE8] overflow-hidden">
                                  <div
                                    style={{ width: `${pct}%` }}
                                    className="h-full bg-rose-600 rounded-full"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Recent Activity */}
                  <div className="bg-white border border-[#EAE2DE] rounded-2xl p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-sm font-semibold text-[#1B1418] flex items-center gap-2">
                        <Activity className="w-4 h-4 text-rose-600" />
                        Recent Admin Activity
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('logs')}
                        className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                      >
                        View all logs
                      </button>
                    </div>
                    {(data?.logs ?? []).length === 0 ? (
                      <p className="text-xs text-[#8D7B84] py-4">
                        No administrative actions logged yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#F4ECE8]">
                        {(data?.logs ?? []).slice(0, 6).map((log) => (
                          <div
                            key={log.id}
                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <span className="font-mono font-semibold text-[#1B1418]">
                                {log.actionType}
                              </span>
                              <span className="mx-2 text-[#D4C3BC]">·</span>
                              <span className="text-[#65565E]">{log.summary}</span>
                            </div>
                            <span className="font-mono text-[11px] text-[#8D7B84] whitespace-nowrap">
                              {formatDateTime(log.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* B. USER MANAGEMENT */}
              {activeTab === 'users' && (
                <div className="bg-white border border-[#EAE2DE] rounded-2xl overflow-hidden">
                  <div className="p-5 border-b border-[#F1EAE6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
                      <Search className="w-4 h-4 text-[#8D7B84] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search by name, email, or UID..."
                        className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] pl-10 pr-4 py-2 text-xs text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(['all', 'active', 'blocked'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setUserFilter(f)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                            userFilter === f
                              ? 'bg-[#1B1418] text-white'
                              : 'bg-[#FAF8F6] text-[#65565E] hover:text-[#1B1418]'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF8F6] border-b border-[#F1EAE6] text-[#7D6C75]">
                        <tr>
                          <th className="px-5 py-3 font-semibold">User</th>
                          <th className="px-5 py-3 font-semibold">Registered</th>
                          <th className="px-5 py-3 font-semibold">Last Active</th>
                          <th className="px-5 py-3 font-semibold">Invitations</th>
                          <th className="px-5 py-3 font-semibold">Device · Platform</th>
                          <th className="px-5 py-3 font-semibold">Status</th>
                          <th className="px-5 py-3 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4ECE8]">
                        {filteredUsers.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              className="px-5 py-10 text-center text-[#8D7B84]"
                            >
                              No matching users found.
                            </td>
                          </tr>
                        ) : (
                          filteredUsers.map((u) => {
                            const invCount = metrics.invitationsByCreator[u.uid] || 0;
                            const repCount = metrics.reportsByTarget[u.uid] || 0;
                            return (
                              <tr key={u.uid} className="hover:bg-[#FDFBF9]">
                                <td className="px-5 py-3.5">
                                  <div className="font-semibold text-[#1B1418]">
                                    {u.displayName}
                                  </div>
                                  <div className="font-mono text-[11px] text-[#7D6C75]">
                                    {u.email || u.uid}
                                  </div>
                                </td>
                                <td className="px-5 py-3.5 font-mono tabular-nums text-[#65565E]">
                                  {formatDate(u.createdAt)}
                                </td>
                                <td className="px-5 py-3.5 font-mono tabular-nums text-[#65565E]">
                                  {formatDateTime(u.lastActiveAt)}
                                </td>
                                <td className="px-5 py-3.5 font-mono tabular-nums font-semibold">
                                  {invCount}
                                </td>
                                <td className="px-5 py-3.5 text-[#65565E] capitalize">
                                  {u.deviceType} · {u.platform}
                                </td>
                                <td className="px-5 py-3.5">
                                  <span
                                    className={`font-semibold ${
                                      u.isBlocked
                                        ? 'text-rose-700'
                                        : 'text-emerald-700'
                                    }`}
                                  >
                                    {u.isBlocked ? 'Blocked' : 'Active'}
                                  </span>
                                  {repCount > 0 && (
                                    <span className="ml-2 text-[11px] text-amber-700 font-mono">
                                      ({repCount} reports)
                                    </span>
                                  )}
                                </td>
                                <td className="px-5 py-3.5 text-right">
                                  <button
                                    type="button"
                                    disabled={busyId === u.uid || u.email === adminEmail}
                                    onClick={() =>
                                      void handleToggleBlockUser(
                                        u.uid,
                                        !u.isBlocked,
                                        u.displayName,
                                      )
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6D7D1] text-xs font-semibold hover:border-rose-300 cursor-pointer disabled:opacity-45"
                                  >
                                    {u.isBlocked ? (
                                      <>
                                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                                        Unblock
                                      </>
                                    ) : (
                                      <>
                                        <ShieldBan className="w-3.5 h-3.5 text-rose-600" />
                                        Block
                                      </>
                                    )}
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* C. USER ANALYTICS */}
              {activeTab === 'analytics' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Active Users (7 days)</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                        {metrics.activeUsers7d}
                      </p>
                    </div>
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Returning Users</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                        {metrics.returningUsers}
                      </p>
                    </div>
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Retention Rate</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                        {metrics.retentionRate}%
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 bg-white border border-[#EAE2DE] rounded-2xl p-6">
                      <h2 className="text-sm font-semibold text-[#1B1418] mb-4">
                        User Registration & Invitation Volume
                      </h2>
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={metrics.activitySeries}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#F1EAE6" />
                            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Bar dataKey="users" name="New Users" fill="#1B1418" radius={[6, 6, 0, 0]} />
                            <Bar dataKey="invitations" name="Invitations" fill="#E11D48" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="lg:col-span-5 bg-white border border-[#EAE2DE] rounded-2xl p-6">
                      <h2 className="text-sm font-semibold text-[#1B1418] mb-1">
                        Mobile vs Desktop Usage
                      </h2>
                      <p className="text-xs text-[#7D6C75] mb-4">
                        Device breakdown across receiver visits and users
                      </p>
                      {metrics.deviceBreakdown.length === 0 ? (
                        <p className="text-xs text-[#8D7B84] py-16 text-center">
                          No device sessions recorded yet.
                        </p>
                      ) : (
                        <div className="h-56 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={metrics.deviceBreakdown}
                                dataKey="value"
                                nameKey="name"
                                cx="50%"
                                cy="50%"
                                innerRadius={48}
                                outerRadius={80}
                                paddingAngle={3}
                              >
                                {metrics.deviceBreakdown.map((entry, idx) => (
                                  <Cell
                                    key={entry.name}
                                    fill={DEVICE_COLORS[idx % DEVICE_COLORS.length]}
                                  />
                                ))}
                              </Pie>
                              <Tooltip />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                      <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs text-[#65565E]">
                        {metrics.deviceBreakdown.map((d, idx) => (
                          <span key={d.name} className="inline-flex items-center gap-1.5">
                            <span
                              style={{
                                backgroundColor:
                                  DEVICE_COLORS[idx % DEVICE_COLORS.length],
                              }}
                              className="w-2.5 h-2.5 rounded-full"
                            />
                            {d.name}:{' '}
                            <strong className="font-mono tabular-nums text-[#1B1418]">
                              {d.value}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* D. INVITATION MANAGEMENT */}
              {activeTab === 'invitations' && (
                <div className="bg-white border border-[#EAE2DE] rounded-2xl overflow-hidden">
                  <div className="p-5 border-b border-[#F1EAE6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
                      <Search className="w-4 h-4 text-[#8D7B84] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={invSearch}
                        onChange={(e) => setInvSearch(e.target.value)}
                        placeholder="Search by question, link ID, theme, or creator..."
                        className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] pl-10 pr-4 py-2 text-xs text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(['all', 'active', 'paused'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setInvFilter(f)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                            invFilter === f
                              ? 'bg-[#1B1418] text-white'
                              : 'bg-[#FAF8F6] text-[#65565E] hover:text-[#1B1418]'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF8F6] border-b border-[#F1EAE6] text-[#7D6C75]">
                        <tr>
                          <th className="px-5 py-3 font-semibold">Question & ID</th>
                          <th className="px-5 py-3 font-semibold">Creator</th>
                          <th className="px-5 py-3 font-semibold">Theme</th>
                          <th className="px-5 py-3 font-semibold">Visits · YES · NO</th>
                          <th className="px-5 py-3 font-semibold">Status</th>
                          <th className="px-5 py-3 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4ECE8]">
                        {filteredInvitations.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-5 py-10 text-center text-[#8D7B84]"
                            >
                              No invitations match your filter.
                            </td>
                          </tr>
                        ) : (
                          filteredInvitations.map((inv) => {
                            const creator = userLookup[inv.creatorUid];
                            const stat = data?.analyticsByInvitation[inv.id];
                            return (
                              <tr key={inv.id} className="hover:bg-[#FDFBF9]">
                                <td className="px-5 py-3.5 max-w-xs">
                                  <div className="font-semibold text-[#1B1418] truncate">
                                    {inv.question}
                                  </div>
                                  <div className="font-mono text-[11px] text-[#7D6C75]">
                                    /q/{inv.id} · {formatDate(inv.createdAt)}
                                  </div>
                                </td>
                                <td className="px-5 py-3.5">
                                  <div className="font-medium text-[#1B1418]">
                                    {creator?.name || inv.senderName || 'Creator'}
                                  </div>
                                  <div className="font-mono text-[11px] text-[#7D6C75]">
                                    {creator?.email || inv.creatorUid.slice(0, 12)}
                                  </div>
                                </td>
                                <td className="px-5 py-3.5 font-mono text-[11px] text-[#65565E]">
                                  {inv.themeId}
                                </td>
                                <td className="px-5 py-3.5 font-mono tabular-nums text-[#1B1418]">
                                  {stat ? (
                                    <>
                                      {stat.totalVisits} · {stat.totalYesClicks} ·{' '}
                                      {stat.totalNoEscapes}
                                    </>
                                  ) : (
                                    '0 · 0 · 0'
                                  )}
                                </td>
                                <td className="px-5 py-3.5">
                                  <span
                                    className={`font-semibold ${
                                      inv.isActive
                                        ? 'text-emerald-700'
                                        : 'text-amber-700'
                                    }`}
                                  >
                                    {inv.isActive ? 'Active' : 'Disabled'}
                                  </span>
                                </td>
                                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <Link
                                      to={`/q/${inv.id}`}
                                      className="p-1.5 rounded-lg border border-[#E6D7D1] text-[#65565E] hover:text-[#1B1418]"
                                      title="Open invitation"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </Link>
                                    <button
                                      type="button"
                                      disabled={busyId === inv.id}
                                      onClick={() =>
                                        void handleToggleInvitation(inv.id, !inv.isActive)
                                      }
                                      className="px-2.5 py-1.5 rounded-lg border border-[#E6D7D1] text-xs font-semibold hover:border-rose-300 cursor-pointer"
                                    >
                                      {inv.isActive ? 'Disable' : 'Enable'}
                                    </button>
                                    {confirmDeleteInvId === inv.id ? (
                                      <button
                                        type="button"
                                        disabled={busyId === inv.id}
                                        onClick={() => void handleDeleteInvitation(inv.id)}
                                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                                      >
                                        Confirm
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteInvId(inv.id)}
                                        className="p-1.5 rounded-lg border border-[#E6D7D1] text-rose-600 hover:bg-rose-50 cursor-pointer"
                                        title="Delete invitation"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* D2. MEMBERSHIP MANAGEMENT — BUY ME A BURGER 7-DAY PASS */}
              {activeTab === 'memberships' && (
                <div className="space-y-6">
                  {/* PhonePe Server Health */}
                  <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h2 className="text-sm font-semibold text-[#1B1418]">
                        Buy Me a Burger · 7-Day Membership Gateway (PhonePe Server-Verified)
                      </h2>
                      <p className="text-xs text-[#65565E] mt-0.5">
                        {phonepeHealth?.configured
                          ? `Connected in ${phonepeHealth.env.toUpperCase()} mode · Minimum ₹10 · 168-hour access · Manual renewal only (no auto-pay).`
                          : 'Awaiting PHONEPE_MERCHANT_ID and PHONEPE_SALT_KEY environment secrets on the server.'}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono font-semibold ${
                        phonepeHealth?.configured
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {phonepeHealth?.configured
                        ? `READY · ${phonepeHealth.env.toUpperCase()}`
                        : 'NOT CONFIGURED'}
                    </span>
                  </div>

                  {/* Membership KPIs */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Active Memberships</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
                        {metrics.activeMembershipsCount}
                      </p>
                      <p className="mt-1 text-[11px] text-[#7D6C75]">
                        Currently within 7-day window
                      </p>
                    </div>
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Expired Memberships</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-700">
                        {metrics.expiredMembershipsCount}
                      </p>
                      <p className="mt-1 text-[11px] text-[#7D6C75]">
                        Awaiting manual renewal
                      </p>
                    </div>
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Total Membership Revenue</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#1B1418]">
                        ₹{metrics.totalMembershipRevenue.toLocaleString('en-IN')}
                      </p>
                      <p className="mt-1 text-[11px] text-[#7D6C75]">
                        Server-verified PhonePe receipts
                      </p>
                    </div>
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Failed / Refunded</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#1B1418]">
                        {metrics.failedMemberPaymentsCount} / {metrics.refundedMemberPaymentsCount}
                      </p>
                      <p className="mt-1 text-[11px] text-[#7D6C75]">
                        Failed vs refunded transactions
                      </p>
                    </div>
                  </div>

                  {/* Daily / Weekly / Monthly Revenue Breakdown + 7-Day Revenue Chart */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-4 space-y-4">
                      <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                        <p className="text-xs text-[#7D6C75]">Daily Revenue (24h)</p>
                        <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#1B1418]">
                          ₹{metrics.dailyMembershipRevenue.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                        <p className="text-xs text-[#7D6C75]">Weekly Revenue (7d)</p>
                        <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#1B1418]">
                          ₹{metrics.weeklyMembershipRevenue.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                        <p className="text-xs text-[#7D6C75]">Monthly Revenue (30d)</p>
                        <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#1B1418]">
                          ₹{metrics.monthlyMembershipRevenue.toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>

                    <div className="lg:col-span-8 bg-white border border-[#EAE2DE] rounded-2xl p-6">
                      <h3 className="text-sm font-semibold text-[#1B1418] mb-1">
                        7-Day Verified Membership Revenue (INR)
                      </h3>
                      <p className="text-xs text-[#7D6C75] mb-4">
                        Daily verified PhonePe membership collections over the past week
                      </p>
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={metrics.membershipRevenueSeries}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#F1EAE6" />
                            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Bar
                              dataKey="revenue"
                              name="Revenue (₹)"
                              fill="#E11D48"
                              radius={[6, 6, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  {/* User-Wise Membership History & Expiry Tracking */}
                  <div className="bg-white border border-[#EAE2DE] rounded-2xl overflow-hidden">
                    <div className="p-5 border-b border-[#F1EAE6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-[#1B1418]">
                          User-Wise Membership History & Expiry Tracking
                        </h3>
                        <p className="text-xs text-[#7D6C75] mt-0.5">
                          Live pass status, start/expiry dates, remaining duration, and renewal count per user
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[#8D7B84] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="search"
                            value={memberSearch}
                            onChange={(e) => setMemberSearch(e.target.value)}
                            placeholder="Search user or txn..."
                            className="rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] pl-8 pr-3 py-1.5 text-xs text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          {(['all', 'active', 'expired'] as const).map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setMemberStatusFilter(f)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                                memberStatusFilter === f
                                  ? 'bg-[#1B1418] text-white'
                                  : 'bg-[#FAF8F6] text-[#65565E]'
                              }`}
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAF8F6] border-b border-[#F1EAE6] text-[#7D6C75]">
                          <tr>
                            <th className="px-5 py-3 font-semibold">User</th>
                            <th className="px-5 py-3 font-semibold">Status</th>
                            <th className="px-5 py-3 font-semibold">Start Date</th>
                            <th className="px-5 py-3 font-semibold">Expiry Date</th>
                            <th className="px-5 py-3 font-semibold">Remaining / Expiry</th>
                            <th className="px-5 py-3 font-semibold">Last / Total Paid</th>
                            <th className="px-5 py-3 font-semibold text-right">Renewals</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F4ECE8]">
                          {filteredMemberships.length === 0 ? (
                            <tr>
                              <td
                                colSpan={7}
                                className="px-5 py-10 text-center text-[#8D7B84]"
                              >
                                No membership records match the current filter.
                              </td>
                            </tr>
                          ) : (
                            filteredMemberships.map((m) => {
                              const active = isMembershipCurrentlyActive(m);
                              const profile = userLookup[m.uid];
                              return (
                                <tr key={m.uid} className="hover:bg-[#FDFBF9]">
                                  <td className="px-5 py-3.5">
                                    <div className="font-semibold text-[#1B1418]">
                                      {m.userName || profile?.name || 'Creator'}
                                    </div>
                                    <div className="font-mono text-[11px] text-[#7D6C75]">
                                      {m.userEmail || profile?.email || m.uid}
                                    </div>
                                  </td>
                                  <td className="px-5 py-3.5 font-semibold">
                                    <span
                                      className={
                                        active ? 'text-emerald-700' : 'text-amber-700'
                                      }
                                    >
                                      {active ? 'Active' : 'Expired'}
                                    </span>
                                  </td>
                                  <td className="px-5 py-3.5 font-mono text-[11px] text-[#65565E]">
                                    {formatDateTime(m.startsAt)}
                                  </td>
                                  <td className="px-5 py-3.5 font-mono text-[11px] text-[#65565E]">
                                    {formatDateTime(m.expiresAt)}
                                  </td>
                                  <td className="px-5 py-3.5 font-mono text-[11px] text-[#1B1418]">
                                    {formatRemainingTime(m.expiresAtMs)}
                                  </td>
                                  <td className="px-5 py-3.5 font-mono tabular-nums">
                                    <span className="font-semibold text-[#1B1418]">
                                      ₹{m.lastAmountInr.toLocaleString('en-IN')}
                                    </span>
                                    <span className="text-[#8D7B84] ml-1.5">
                                      / ₹{m.totalPaidInr.toLocaleString('en-IN')}
                                    </span>
                                  </td>
                                  <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold">
                                    {m.renewalCount}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Membership Payment Transactions & Verification Status */}
                  <div className="bg-white border border-[#EAE2DE] rounded-2xl overflow-hidden">
                    <div className="p-5 border-b border-[#F1EAE6] flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-[#1B1418]">
                          Membership Payment Transactions & Verification Status
                        </h3>
                        <p className="text-xs text-[#7D6C75] mt-0.5">
                          Every PhonePe checkout attempt, backend verification receipt, and refund record
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {(['all', 'SUCCESS', 'PENDING', 'FAILED', 'REFUNDED'] as const).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setMemberPayFilter(st)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                memberPayFilter === st
                                  ? 'bg-[#1B1418] text-white'
                                  : 'bg-[#FAF8F6] text-[#65565E]'
                              }`}
                            >
                              {st === 'all' ? 'All' : st}
                            </button>
                          ),
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAF8F6] border-b border-[#F1EAE6] text-[#7D6C75]">
                          <tr>
                            <th className="px-5 py-3 font-semibold">Transaction ID</th>
                            <th className="px-5 py-3 font-semibold">User</th>
                            <th className="px-5 py-3 font-semibold">Amount</th>
                            <th className="px-5 py-3 font-semibold">Status</th>
                            <th className="px-5 py-3 font-semibold">Verification</th>
                            <th className="px-5 py-3 font-semibold">Date</th>
                            <th className="px-5 py-3 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F4ECE8]">
                          {filteredMembershipPayments.length === 0 ? (
                            <tr>
                              <td
                                colSpan={7}
                                className="px-5 py-10 text-center text-[#8D7B84]"
                              >
                                No membership payment transactions recorded yet.
                              </td>
                            </tr>
                          ) : (
                            filteredMembershipPayments.map((p) => (
                              <tr key={p.id} className="hover:bg-[#FDFBF9]">
                                <td className="px-5 py-3.5 font-mono text-[11px]">
                                  <div className="font-semibold text-[#1B1418]">
                                    {p.merchantTransactionId}
                                  </div>
                                  {p.phonepeTransactionId && (
                                    <div className="text-[#7D6C75]">
                                      Ref: {p.phonepeTransactionId}
                                    </div>
                                  )}
                                  {p.refundNote && (
                                    <div className="text-amber-700">
                                      Refund: {p.refundNote}
                                    </div>
                                  )}
                                </td>
                                <td className="px-5 py-3.5">
                                  <div className="font-semibold text-[#1B1418]">
                                    {p.userName || 'Creator'}
                                  </div>
                                  <div className="font-mono text-[11px] text-[#7D6C75]">
                                    {p.userEmail || p.uid}
                                  </div>
                                </td>
                                <td className="px-5 py-3.5 font-mono font-semibold tabular-nums">
                                  ₹{p.amountInr.toLocaleString('en-IN')}
                                </td>
                                <td className="px-5 py-3.5 font-mono font-semibold">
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
                                <td className="px-5 py-3.5 text-[11px]">
                                  {p.verifiedByServer ? (
                                    <span className="font-semibold text-emerald-700">
                                      Server Verified
                                      {p.membershipApplied ? ' · +7d Applied' : ''}
                                    </span>
                                  ) : (
                                    <span className="text-[#8D7B84]">Unverified</span>
                                  )}
                                </td>
                                <td className="px-5 py-3.5 font-mono text-[11px] text-[#65565E]">
                                  {formatDateTime(p.createdAt)}
                                </td>
                                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busyId === p.id}
                                      onClick={() =>
                                        void handleVerifyMembershipPayment(p)
                                      }
                                      className="px-2.5 py-1.5 rounded-lg border border-[#E6D7D1] text-xs font-semibold hover:border-rose-300 cursor-pointer"
                                    >
                                      Verify
                                    </button>
                                    {p.status !== 'REFUNDED' && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setMemberRefundTarget(p);
                                          setMemberRefundNote('');
                                          setMemberRevokeOnRefund(true);
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg border border-[#E6D7D1] text-xs font-semibold text-amber-800 hover:bg-amber-50 cursor-pointer"
                                      >
                                        Refund
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* E. SUPPORT MANAGEMENT — LEGACY VOLUNTARY SUPPORT LOG */}
              {activeTab === 'support' && (
                <div className="space-y-6">
                  {/* PhonePe Server Health */}
                  <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h2 className="text-sm font-semibold text-[#1B1418]">
                        PhonePe Payment Gateway Status (One-Time Contributions Only)
                      </h2>
                      <p className="text-xs text-[#65565E] mt-0.5">
                        {phonepeHealth?.configured
                          ? `Connected in ${phonepeHealth.env.toUpperCase()} mode with server-side X-VERIFY signature checks.`
                          : 'Awaiting PHONEPE_MERCHANT_ID and PHONEPE_SALT_KEY environment secrets on the server.'}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono font-semibold ${
                        phonepeHealth?.configured
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {phonepeHealth?.configured
                        ? `READY · ${phonepeHealth.env.toUpperCase()}`
                        : 'NOT CONFIGURED'}
                    </span>
                  </div>

                  {/* Support KPIs */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Total Verified Collected</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                        ₹{metrics.verifiedSupportInr.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Total Supporters</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                        {metrics.supporterCount}
                      </p>
                    </div>
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-5">
                      <p className="text-xs text-[#7D6C75]">Average Contribution</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                        ₹{metrics.avgSupportInr.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  {/* Payment History Table */}
                  <div className="bg-white border border-[#EAE2DE] rounded-2xl overflow-hidden">
                    <div className="p-5 border-b border-[#F1EAE6] flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold text-[#1B1418]">
                        Voluntary Support History
                      </h3>
                      <div className="flex items-center gap-1.5">
                        {(['all', 'daily', 'weekly', 'monthly'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setSupportRange(r)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                              supportRange === r
                                ? 'bg-[#1B1418] text-white'
                                : 'bg-[#FAF8F6] text-[#65565E]'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAF8F6] border-b border-[#F1EAE6] text-[#7D6C75]">
                          <tr>
                            <th className="px-5 py-3 font-semibold">Transaction ID</th>
                            <th className="px-5 py-3 font-semibold">Supporter & Note</th>
                            <th className="px-5 py-3 font-semibold">Amount</th>
                            <th className="px-5 py-3 font-semibold">Status</th>
                            <th className="px-5 py-3 font-semibold">Date</th>
                            <th className="px-5 py-3 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F4ECE8]">
                          {filteredPayments.length === 0 ? (
                            <tr>
                              <td
                                colSpan={6}
                                className="px-5 py-10 text-center text-[#8D7B84]"
                              >
                                No PhonePe support transactions recorded yet.
                              </td>
                            </tr>
                          ) : (
                            filteredPayments.map((p) => (
                              <tr key={p.id} className="hover:bg-[#FDFBF9]">
                                <td className="px-5 py-3.5 font-mono text-[11px]">
                                  <div className="font-semibold text-[#1B1418]">
                                    {p.merchantTransactionId}
                                  </div>
                                  {p.phonepeTransactionId && (
                                    <div className="text-[#7D6C75]">
                                      Ref: {p.phonepeTransactionId}
                                    </div>
                                  )}
                                </td>
                                <td className="px-5 py-3.5 max-w-xs">
                                  <div className="font-semibold text-[#1B1418]">
                                    {p.supporterName || 'Anonymous'}
                                  </div>
                                  {p.message && (
                                    <div className="text-[#65565E] truncate">
                                      {p.message}
                                    </div>
                                  )}
                                  {p.refundNote && (
                                    <div className="text-amber-700 text-[11px]">
                                      Refund note: {p.refundNote}
                                    </div>
                                  )}
                                </td>
                                <td className="px-5 py-3.5 font-mono font-semibold tabular-nums">
                                  ₹{p.amountInr}
                                </td>
                                <td className="px-5 py-3.5 font-mono font-semibold">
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
                                <td className="px-5 py-3.5 font-mono text-[11px] text-[#65565E]">
                                  {formatDateTime(p.createdAt)}
                                </td>
                                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busyId === p.id}
                                      onClick={() => void handleReverifyPayment(p)}
                                      className="px-2.5 py-1.5 rounded-lg border border-[#E6D7D1] text-xs font-semibold hover:border-rose-300 cursor-pointer"
                                    >
                                      Verify
                                    </button>
                                    {p.status !== 'REFUNDED' && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRefundTarget(p);
                                          setRefundNote('');
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg border border-[#E6D7D1] text-xs font-semibold text-amber-800 hover:bg-amber-50 cursor-pointer"
                                      >
                                        Refund
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* F. MEDIA MANAGER */}
              {activeTab === 'media' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <form
                    onSubmit={handleUploadMedia}
                    className="lg:col-span-5 bg-white border border-[#EAE2DE] rounded-2xl p-6 space-y-4"
                  >
                    <div>
                      <h2 className="text-sm font-semibold text-[#1B1418]">
                        Add HD Image or GIF to Gallery
                      </h2>
                      <p className="text-xs text-[#7D6C75] mt-0.5">
                        Uploads directly to Firebase Storage and publishes to the Creator Studio gallery.
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1.5">
                        Upload File (PNG, JPG, WEBP, GIF)
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setMediaFile(e.target.files?.[0] ?? null)}
                        className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3 py-2 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1.5">
                        Or Paste Image/GIF URL (https://)
                      </label>
                      <input
                        type="url"
                        value={mediaUrlInput}
                        onChange={(e) => setMediaUrlInput(e.target.value)}
                        placeholder="https://..."
                        className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2 text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          Title
                        </label>
                        <input
                          type="text"
                          required
                          value={mediaTitle}
                          onChange={(e) => setMediaTitle(e.target.value)}
                          placeholder="Grove Street Night"
                          className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          Category
                        </label>
                        <select
                          value={mediaCategory}
                          onChange={(e) =>
                            setMediaCategory(
                              e.target.value as MediaGalleryDoc['category'],
                            )
                          }
                          className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3 py-2 text-xs"
                        >
                          <option value="san-andreas">San Andreas</option>
                          <option value="black-aesthetic">Black Aesthetic</option>
                          <option value="gifs">Animated GIFs</option>
                          <option value="memes">Memes</option>
                          <option value="classic">Classic</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1.5">
                        Caption
                      </label>
                      <input
                        type="text"
                        value={mediaCaption}
                        onChange={(e) => setMediaCaption(e.target.value)}
                        placeholder="Short description shown in gallery"
                        className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2 text-xs"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[#65565E] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mediaAnimated}
                        onChange={(e) => setMediaAnimated(e.target.checked)}
                      />
                      Mark as Animated GIF / Motion Asset
                    </label>

                    <button
                      type="submit"
                      disabled={uploadingMedia}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1B1418] text-white px-4 py-3 text-xs font-semibold hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
                    >
                      <Upload className="w-4 h-4" />
                      {uploadingMedia ? 'Uploading...' : 'Publish to Gallery'}
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-4">
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-6">
                      <div className="flex items-center justify-between mb-4">
                        <h2 className="text-sm font-semibold text-[#1B1418]">
                          Admin-Uploaded Gallery ({(data?.media ?? []).length})
                        </h2>
                        <span className="text-xs text-[#7D6C75]">
                          + {MEDIA_GALLERY_ITEMS.length} built-in HD assets
                        </span>
                      </div>

                      {(data?.media ?? []).length === 0 ? (
                        <p className="text-xs text-[#8D7B84] py-8 text-center">
                          No custom media uploaded yet. Upload your first photo or GIF on the left.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {(data?.media ?? []).map((item) => (
                            <div
                              key={item.id}
                              className="border border-[#EAE2DE] rounded-xl overflow-hidden bg-[#FAF8F6]"
                            >
                              <div className="aspect-[16/10] bg-neutral-900 overflow-hidden">
                                <img
                                  src={item.url}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="p-3.5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#1B1418] truncate">
                                    {item.title}
                                  </span>
                                  <span className="font-mono text-[10px] text-[#7D6C75]">
                                    {item.category}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between pt-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void adminToggleMediaEnabled(
                                        item.id,
                                        !item.enabled,
                                        item.title,
                                      ).then(() => {
                                        flashNotice(
                                          `${item.enabled ? 'Disabled' : 'Enabled'} ${item.title}.`,
                                        );
                                        return loadDashboard();
                                      })
                                    }
                                    className="text-xs font-semibold text-[#1B1418] hover:underline cursor-pointer"
                                  >
                                    {item.enabled ? 'Enabled · Hide' : 'Hidden · Enable'}
                                  </button>
                                  {confirmDeleteMediaId === item.id ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void adminDeleteGalleryMedia(item).then(() => {
                                          setConfirmDeleteMediaId(null);
                                          flashNotice(`Deleted ${item.title}.`);
                                          return loadDashboard();
                                        })
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      Confirm Delete
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteMediaId(item.id)}
                                      className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* G. THEME MANAGER */}
              {activeTab === 'themes' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <form
                    onSubmit={handleSaveTheme}
                    className="lg:col-span-5 bg-white border border-[#EAE2DE] rounded-2xl p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-[#1B1418]">
                        {editingThemeId ? 'Edit Custom Theme' : 'Create Custom Theme'}
                      </h2>
                      {editingThemeId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingThemeId(undefined);
                            setThemeName('');
                            setThemeVibe('');
                          }}
                          className="text-xs text-[#7D6C75] hover:text-[#1B1418] cursor-pointer"
                        >
                          Cancel edit
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Theme Name
                      </label>
                      <input
                        type="text"
                        required
                        value={themeName}
                        onChange={(e) => setThemeName(e.target.value)}
                        placeholder="Sunset Gold"
                        className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Subtitle / Vibe
                      </label>
                      <input
                        type="text"
                        value={themeVibe}
                        onChange={(e) => setThemeVibe(e.target.value)}
                        placeholder="Warm cinematic evening"
                        className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2 text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <label className="text-xs">
                        <span className="block mb-1 text-[#65565E]">Start</span>
                        <input
                          type="color"
                          value={themeBgFrom}
                          onChange={(e) => setThemeBgFrom(e.target.value)}
                          className="w-full h-9 rounded-lg border border-[#E6D7D1] cursor-pointer"
                        />
                      </label>
                      <label className="text-xs">
                        <span className="block mb-1 text-[#65565E]">End</span>
                        <input
                          type="color"
                          value={themeBgTo}
                          onChange={(e) => setThemeBgTo(e.target.value)}
                          className="w-full h-9 rounded-lg border border-[#E6D7D1] cursor-pointer"
                        />
                      </label>
                      <label className="text-xs">
                        <span className="block mb-1 text-[#65565E]">Accent</span>
                        <input
                          type="color"
                          value={themeAccent}
                          onChange={(e) => setThemeAccent(e.target.value)}
                          className="w-full h-9 rounded-lg border border-[#E6D7D1] cursor-pointer"
                        />
                      </label>
                    </div>

                    <div className="space-y-2 pt-1 text-xs text-[#65565E]">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={themeIsDark}
                          onChange={(e) => setThemeIsDark(e.target.checked)}
                        />
                        Dark surface typography
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={themeDisableAnim}
                          onChange={(e) => setThemeDisableAnim(e.target.checked)}
                        />
                        Disable background animations
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={themeEnabled}
                          onChange={(e) => setThemeEnabled(e.target.checked)}
                        />
                        Enabled for creators
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={savingTheme}
                      className="w-full rounded-xl bg-[#1B1418] text-white px-4 py-3 text-xs font-semibold hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
                    >
                      {savingTheme
                        ? 'Saving...'
                        : editingThemeId
                          ? 'Update Theme'
                          : 'Save Custom Theme'}
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-5">
                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-6">
                      <h2 className="text-sm font-semibold text-[#1B1418] mb-3">
                        Custom Firestore Themes ({(data?.themes ?? []).length})
                      </h2>
                      {(data?.themes ?? []).length === 0 ? (
                        <p className="text-xs text-[#8D7B84] py-4">
                          No custom themes created yet.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {(data?.themes ?? []).map((t) => (
                            <div
                              key={t.id}
                              className="p-3.5 rounded-xl border border-[#EAE2DE] space-y-2"
                            >
                              <div
                                style={{
                                  backgroundImage: `linear-gradient(135deg, ${t.bgColorFrom}, ${t.bgColorTo})`,
                                }}
                                className="h-10 rounded-lg border border-black/10 flex items-center justify-end px-2.5"
                              >
                                <span
                                  style={{ backgroundColor: t.accentColor }}
                                  className="w-4 h-4 rounded-full border border-white/80"
                                />
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold">{t.name}</span>
                                <span className="text-[11px] text-[#7D6C75]">
                                  {t.enabled ? 'Enabled' : 'Disabled'}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 pt-1">
                                <button
                                  type="button"
                                  onClick={() => startEditTheme(t)}
                                  className="text-xs font-semibold text-[#1B1418] hover:underline cursor-pointer"
                                >
                                  Edit
                                </button>
                                {confirmDeleteThemeId === t.id ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void adminDeleteCustomTheme(t.id, t.name).then(() => {
                                        setConfirmDeleteThemeId(null);
                                        flashNotice(`Deleted theme ${t.name}.`);
                                        return loadDashboard();
                                      })
                                    }
                                    className="text-xs font-semibold text-rose-700 cursor-pointer"
                                  >
                                    Confirm Delete
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteThemeId(t.id)}
                                    className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-[#EAE2DE] rounded-2xl p-6">
                      <h3 className="text-sm font-semibold text-[#1B1418] mb-3">
                        Built-In Platform Themes ({THEME_PRESETS.length})
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {THEME_PRESETS.map((preset) => (
                          <div
                            key={preset.id}
                            className="p-2.5 rounded-xl border border-[#F1EAE6] bg-[#FAF8F6]"
                          >
                            <div
                              style={{
                                backgroundImage: `linear-gradient(135deg, ${preset.bgColorFrom}, ${preset.bgColorTo})`,
                              }}
                              className="h-6 rounded-md mb-1.5"
                            />
                            <div className="text-xs font-semibold truncate">
                              {preset.name}
                            </div>
                            <div className="text-[10px] font-mono text-[#7D6C75] truncate">
                              {preset.id}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* H. REPORTS & MODERATION */}
              {activeTab === 'reports' && (
                <div className="bg-white border border-[#EAE2DE] rounded-2xl overflow-hidden">
                  <div className="p-5 border-b border-[#F1EAE6] flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold text-[#1B1418]">
                      User & Invitation Reports
                    </h2>
                    <div className="flex items-center gap-1.5">
                      {(['all', 'open', 'reviewed', 'resolved', 'dismissed'] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setReportFilter(st)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                              reportFilter === st
                                ? 'bg-[#1B1418] text-white'
                                : 'bg-[#FAF8F6] text-[#65565E]'
                            }`}
                          >
                            {st}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  {filteredReports.length === 0 ? (
                    <p className="p-10 text-center text-xs text-[#8D7B84]">
                      No reports in this queue.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#F4ECE8]">
                      {filteredReports.map((rep) => (
                        <div
                          key={rep.id}
                          className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-semibold text-[#1B1418]">
                                {rep.targetType.toUpperCase()} · {rep.targetId}
                              </span>
                              <span className="text-[#D4C3BC]">·</span>
                              <span className="font-semibold text-rose-700">
                                {rep.reason}
                              </span>
                              <span className="text-[#D4C3BC]">·</span>
                              <span className="capitalize font-semibold text-[#65565E]">
                                {rep.status}
                              </span>
                            </div>
                            {rep.details && (
                              <p className="text-xs text-[#65565E] max-w-2xl">
                                {rep.details}
                              </p>
                            )}
                            <p className="text-[11px] font-mono text-[#8D7B84]">
                              Reported {formatDateTime(rep.createdAt)}
                              {rep.reviewedBy ? ` · Reviewed by ${rep.reviewedBy}` : ''}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {rep.targetType === 'invitation' && (
                              <>
                                <Link
                                  to={`/q/${rep.targetId}`}
                                  className="px-2.5 py-1.5 rounded-lg border border-[#E6D7D1] text-xs font-semibold text-[#1B1418]"
                                >
                                  Inspect
                                </Link>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleInvitation(rep.targetId, false)
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-800 cursor-pointer"
                                >
                                  Disable Invite
                                </button>
                              </>
                            )}
                            {(['reviewed', 'resolved', 'dismissed'] as ReportStatus[]).map(
                              (nextStatus) => (
                                <button
                                  key={nextStatus}
                                  type="button"
                                  disabled={rep.status === nextStatus}
                                  onClick={() =>
                                    void adminUpdateReportStatus(rep.id, nextStatus).then(
                                      () => {
                                        flashNotice(
                                          `Report ${rep.id} marked ${nextStatus}.`,
                                        );
                                        return loadDashboard();
                                      },
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-[#E6D7D1] text-xs font-semibold capitalize hover:border-[#1B1418] cursor-pointer disabled:opacity-40"
                                >
                                  {nextStatus}
                                </button>
                              ),
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* I. WEBSITE SETTINGS */}
              {activeTab === 'settings' && (
                <form
                  onSubmit={handleSaveSettings}
                  className="max-w-2xl bg-white border border-[#EAE2DE] rounded-2xl p-6 sm:p-8 space-y-5"
                >
                  <div>
                    <h2 className="text-base font-semibold text-[#1B1418]">
                      Global Branding & Maintenance Controls
                    </h2>
                    <p className="text-xs text-[#7D6C75] mt-0.5">
                      Stored in Firestore websiteSettings/global. Maintenance mode never blocks /admin routes.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">
                        Site Name
                      </label>
                      <input
                        type="text"
                        required
                        value={settingsForm.siteName}
                        onChange={(e) =>
                          setSettingsForm((p) => ({ ...p, siteName: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">
                        Default Theme
                      </label>
                      <select
                        value={settingsForm.defaultThemeId}
                        onChange={(e) =>
                          setSettingsForm((p) => ({
                            ...p,
                            defaultThemeId: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2.5 text-xs"
                      >
                        {THEME_PRESETS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Tagline
                    </label>
                    <input
                      type="text"
                      value={settingsForm.tagline}
                      onChange={(e) =>
                        setSettingsForm((p) => ({ ...p, tagline: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2.5 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Custom Logo URL (optional https://)
                    </label>
                    <input
                      type="url"
                      value={settingsForm.logoUrl}
                      onChange={(e) =>
                        setSettingsForm((p) => ({ ...p, logoUrl: e.target.value }))
                      }
                      placeholder="https://..."
                      className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2.5 text-xs"
                    />
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#F1EAE6] text-xs">
                    <label className="flex items-center justify-between gap-4 cursor-pointer">
                      <span>
                        <strong className="block text-[#1B1418]">
                          Maintenance Mode
                        </strong>
                        <span className="text-[#7D6C75]">
                          Shows maintenance notice to public visitors while keeping /admin accessible.
                        </span>
                      </span>
                      <input
                        type="checkbox"
                        checked={settingsForm.maintenanceMode}
                        onChange={(e) =>
                          setSettingsForm((p) => ({
                            ...p,
                            maintenanceMode: e.target.checked,
                          }))
                        }
                      />
                    </label>

                    <div>
                      <label className="block text-xs font-semibold mb-1.5">
                        Maintenance Notice Message
                      </label>
                      <textarea
                        rows={2}
                        value={settingsForm.maintenanceMessage}
                        onChange={(e) =>
                          setSettingsForm((p) => ({
                            ...p,
                            maintenanceMessage: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2 text-xs"
                      />
                    </div>

                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsForm.enableSupportWidget}
                        onChange={(e) =>
                          setSettingsForm((p) => ({
                            ...p,
                            enableSupportWidget: e.target.checked,
                          }))
                        }
                      />
                      Enable "Buy Me a Burger" support button
                    </label>

                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsForm.enablePublicReports}
                        onChange={(e) =>
                          setSettingsForm((p) => ({
                            ...p,
                            enablePublicReports: e.target.checked,
                          }))
                        }
                      />
                      Enable public abuse report link on shared invitations
                    </label>

                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsForm.enableGallery}
                        onChange={(e) =>
                          setSettingsForm((p) => ({
                            ...p,
                            enableGallery: e.target.checked,
                          }))
                        }
                      />
                      Enable Photo & GIF Gallery in Creator Studio
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="rounded-xl bg-[#1B1418] text-white px-5 py-3 text-xs font-semibold hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
                  >
                    {savingSettings ? 'Saving Settings...' : 'Save Website Settings'}
                  </button>
                </form>
              )}

              {/* J. ADMIN ACTIVITY LOGS */}
              {activeTab === 'logs' && (
                <div className="bg-white border border-[#EAE2DE] rounded-2xl overflow-hidden">
                  <div className="p-5 border-b border-[#F1EAE6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold text-[#1B1418]">
                      Immutable Admin Audit Log
                    </h2>
                    <div className="relative max-w-xs w-full">
                      <Search className="w-4 h-4 text-[#8D7B84] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={logSearch}
                        onChange={(e) => setLogSearch(e.target.value)}
                        placeholder="Filter logs..."
                        className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] pl-9 pr-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF8F6] border-b border-[#F1EAE6] text-[#7D6C75]">
                        <tr>
                          <th className="px-5 py-3 font-semibold">Timestamp</th>
                          <th className="px-5 py-3 font-semibold">Action</th>
                          <th className="px-5 py-3 font-semibold">Admin</th>
                          <th className="px-5 py-3 font-semibold">Target</th>
                          <th className="px-5 py-3 font-semibold">Summary</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4ECE8]">
                        {filteredLogs.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="px-5 py-10 text-center text-[#8D7B84]"
                            >
                              No audit logs recorded yet.
                            </td>
                          </tr>
                        ) : (
                          filteredLogs.map((l) => (
                            <tr key={l.id}>
                              <td className="px-5 py-3 font-mono text-[11px] text-[#65565E] whitespace-nowrap">
                                {formatDateTime(l.createdAt)}
                              </td>
                              <td className="px-5 py-3 font-mono font-semibold text-[#1B1418]">
                                {l.actionType}
                              </td>
                              <td className="px-5 py-3 font-mono text-[11px] text-[#65565E]">
                                {l.actorEmail}
                              </td>
                              <td className="px-5 py-3 font-mono text-[11px] text-[#65565E]">
                                {l.targetType}/{l.targetId}
                              </td>
                              <td className="px-5 py-3 text-[#65565E]">{l.summary}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* K. DATA EXPORT */}
              {activeTab === 'export' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="bg-white border border-[#EAE2DE] rounded-2xl p-6 space-y-3">
                    <h2 className="text-sm font-semibold text-[#1B1418]">
                      Export Users CSV
                    </h2>
                    <p className="text-xs text-[#65565E]">
                      All registered creators ({(data?.users ?? []).length} rows) with device, platform, and status.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        exportRowsToCsv(
                          'just-say-yes-users.csv',
                          [
                            'UID',
                            'Display Name',
                            'Email',
                            'Device',
                            'Platform',
                            'Blocked',
                            'Registered At',
                            'Last Active At',
                          ],
                          (data?.users ?? []).map((u) => [
                            u.uid,
                            u.displayName,
                            u.email,
                            u.deviceType,
                            u.platform,
                            u.isBlocked,
                            u.createdAt?.toISOString() ?? '',
                            u.lastActiveAt?.toISOString() ?? '',
                          ]),
                        )
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B1418] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Users CSV
                    </button>
                  </div>

                  <div className="bg-white border border-[#EAE2DE] rounded-2xl p-6 space-y-3">
                    <h2 className="text-sm font-semibold text-[#1B1418]">
                      Export Invitations & Analytics CSV
                    </h2>
                    <p className="text-xs text-[#65565E]">
                      All invitations ({(data?.invitations ?? []).length} rows) with visit, YES, and NO escape counts.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        exportRowsToCsv(
                          'just-say-yes-invitations.csv',
                          [
                            'Invitation ID',
                            'Creator UID',
                            'Question',
                            'Theme',
                            'Active',
                            'Visits',
                            'YES Clicks',
                            'NO Escapes',
                            'Created At',
                          ],
                          (data?.invitations ?? []).map((inv) => {
                            const s = data?.analyticsByInvitation[inv.id];
                            return [
                              inv.id,
                              inv.creatorUid,
                              inv.question,
                              inv.themeId,
                              inv.isActive,
                              s?.totalVisits ?? 0,
                              s?.totalYesClicks ?? 0,
                              s?.totalNoEscapes ?? 0,
                              inv.createdAt?.toISOString() ?? '',
                            ];
                          }),
                        )
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B1418] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Invitations CSV
                    </button>
                  </div>

                  <div className="bg-white border border-[#EAE2DE] rounded-2xl p-6 space-y-3">
                    <h2 className="text-sm font-semibold text-[#1B1418]">
                      Export Support Payments CSV
                    </h2>
                    <p className="text-xs text-[#65565E]">
                      PhonePe Buy Me a Burger ledger ({(data?.payments ?? []).length} transactions).
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        exportRowsToCsv(
                          'just-say-yes-support-payments.csv',
                          [
                            'Merchant Txn ID',
                            'PhonePe Txn ID',
                            'Amount INR',
                            'Supporter Name',
                            'Message',
                            'Status',
                            'Server Verified',
                            'Refund Note',
                            'Created At',
                          ],
                          (data?.payments ?? []).map((p) => [
                            p.merchantTransactionId,
                            p.phonepeTransactionId,
                            p.amountInr,
                            p.supporterName,
                            p.message,
                            p.status,
                            p.verifiedByServer,
                            p.refundNote,
                            p.createdAt?.toISOString() ?? '',
                          ]),
                        )
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B1418] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Payments CSV
                    </button>
                  </div>

                  <div className="bg-white border border-[#EAE2DE] rounded-2xl p-6 space-y-3">
                    <h2 className="text-sm font-semibold text-[#1B1418]">
                      Export Memberships CSV
                    </h2>
                    <p className="text-xs text-[#65565E]">
                      All 7-day member accounts ({(data?.memberships ?? []).length} users) with start/expiry timestamps and totals.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        exportRowsToCsv(
                          'just-say-yes-memberships.csv',
                          [
                            'UID',
                            'User Name',
                            'Email',
                            'Status',
                            'Start Date',
                            'Expiry Date',
                            'Last Paid INR',
                            'Total Paid INR',
                            'Renewals',
                            'Last Transaction ID',
                          ],
                          (data?.memberships ?? []).map((m) => [
                            m.uid,
                            m.userName,
                            m.userEmail,
                            isMembershipCurrentlyActive(m) ? 'ACTIVE' : 'EXPIRED',
                            m.startsAt?.toISOString() ?? '',
                            m.expiresAt?.toISOString() ?? '',
                            m.lastAmountInr,
                            m.totalPaidInr,
                            m.renewalCount,
                            m.lastTransactionId,
                          ]),
                        )
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B1418] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Memberships CSV
                    </button>
                  </div>

                  <div className="bg-white border border-[#EAE2DE] rounded-2xl p-6 space-y-3">
                    <h2 className="text-sm font-semibold text-[#1B1418]">
                      Export Membership Payments CSV
                    </h2>
                    <p className="text-xs text-[#65565E]">
                      All PhonePe 7-day membership transactions ({(data?.membershipPayments ?? []).length} rows) with verification status.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        exportRowsToCsv(
                          'just-say-yes-membership-payments.csv',
                          [
                            'Merchant Txn ID',
                            'PhonePe Txn ID',
                            'UID',
                            'User Email',
                            'Amount INR',
                            'Status',
                            'Server Verified',
                            'Membership Applied',
                            'Refund Note',
                            'Created At',
                          ],
                          (data?.membershipPayments ?? []).map((p) => [
                            p.merchantTransactionId,
                            p.phonepeTransactionId,
                            p.uid,
                            p.userEmail,
                            p.amountInr,
                            p.status,
                            p.verifiedByServer,
                            p.membershipApplied,
                            p.refundNote,
                            p.createdAt?.toISOString() ?? '',
                          ]),
                        )
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B1418] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Membership Payments CSV
                    </button>
                  </div>

                  <div className="bg-white border border-[#EAE2DE] rounded-2xl p-6 space-y-3">
                    <h2 className="text-sm font-semibold text-[#1B1418]">
                      Export Admin Audit Logs CSV
                    </h2>
                    <p className="text-xs text-[#65565E]">
                      Complete immutable record of admin actions ({(data?.logs ?? []).length} entries).
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        exportRowsToCsv(
                          'just-say-yes-admin-logs.csv',
                          [
                            'Log ID',
                            'Action',
                            'Actor Email',
                            'Target Type',
                            'Target ID',
                            'Summary',
                            'Timestamp',
                          ],
                          (data?.logs ?? []).map((l) => [
                            l.id,
                            l.actionType,
                            l.actorEmail,
                            l.targetType,
                            l.targetId,
                            l.summary,
                            l.createdAt?.toISOString() ?? '',
                          ]),
                        )
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B1418] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Audit Logs CSV
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Refund Tracking Modal */}
      {refundTarget && (
        <div
          onClick={() => setRefundTarget(null)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmRefund}
            className="w-full max-w-md bg-white border border-[#EAE2DE] rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-[#1B1418]">
              Record Refund for ₹{refundTarget.amountInr}
            </h3>
            <p className="text-xs text-[#65565E]">
              Transaction <span className="font-mono">{refundTarget.merchantTransactionId}</span>.
              Log the PhonePe refund reference or reason below.
            </p>
            <input
              type="text"
              required
              value={refundNote}
              onChange={(e) => setRefundNote(e.target.value)}
              placeholder="e.g. Refunded via PhonePe merchant dashboard #RF123"
              className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2.5 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-[#E6D7D1] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === refundTarget.id}
                className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold cursor-pointer"
              >
                Mark Refunded
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Membership Refund Modal */}
      {memberRefundTarget && (
        <div
          onClick={() => setMemberRefundTarget(null)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmMemberRefund}
            className="w-full max-w-md bg-white border border-[#EAE2DE] rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-[#1B1418]">
              Refund Membership Payment · ₹{memberRefundTarget.amountInr}
            </h3>
            <p className="text-xs text-[#65565E]">
              Transaction{' '}
              <span className="font-mono">{memberRefundTarget.merchantTransactionId}</span>{' '}
              for {memberRefundTarget.userEmail || memberRefundTarget.uid}. Record the PhonePe refund reference below.
            </p>
            <input
              type="text"
              required
              value={memberRefundNote}
              onChange={(e) => setMemberRefundNote(e.target.value)}
              placeholder="e.g. Refunded via PhonePe merchant dashboard #RF123"
              className="w-full rounded-xl border border-[#E6D7D1] bg-[#FAF8F6] px-3.5 py-2.5 text-xs"
            />
            <label className="flex items-center gap-2 text-xs text-[#65565E] cursor-pointer">
              <input
                type="checkbox"
                checked={memberRevokeOnRefund}
                onChange={(e) => setMemberRevokeOnRefund(e.target.checked)}
              />
              Also expire/revoke this user&apos;s active 7-day membership immediately
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMemberRefundTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-[#E6D7D1] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === memberRefundTarget.id}
                className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold cursor-pointer"
              >
                Mark Refunded
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
