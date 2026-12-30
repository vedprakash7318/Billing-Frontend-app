/**
 * Unified store subscription & access state helper.
 * Supports: ACTIVE | CANCELLED_AT_CYCLE_END | GRACE (Read-Only) | EXPIRED (Paywall)
 */
export function hasAutoPayProtection(sub, tenant = null) {
  if (!sub) return false;
  if (sub?.status === 'HALTED' || sub?.status === 'GRACE' || sub?.status === 'CANCELLED_AT_CYCLE_END' || sub?.status === 'CANCELLED') {
    return false;
  }
  const apStatus = tenant?.autoPayStatus || sub?.autoPayStatus;
  if (apStatus === 'CANCELLED' || apStatus === 'REVOKED' || apStatus === 'PAYMENT_FAILED' || apStatus === 'PAUSED') {
    return false;
  }
  if (typeof sub?.isAutoPayProtected === 'boolean') return sub.isAutoPayProtected;
  const apEnabled = Boolean(tenant?.isAutoPayEnabled || sub?.isAutoPayEnabled || apStatus === 'ACTIVE');
  if (!apEnabled) return false;
  if (sub?.status === 'EXPIRED' || tenant?.status === 'EXPIRED' || tenant?.status === 'GRACE') return false;
  const endDate = sub?.endDate ? new Date(sub.endDate) : null;
  if (!endDate) return true;
  const nowMs = Date.now();
  if (nowMs <= endDate.getTime()) return true;
  if (sub?.durationType === 'MINUTES' || sub?.plan?.durationType === 'MINUTES') return false;
  const nextDebitRaw = sub?.autoPayNextDebitAt || tenant?.autoPayNextDebitAt || null;
  const nextDebitMs = nextDebitRaw ? new Date(nextDebitRaw).getTime() : 0;
  const scheduledBase = Math.max(endDate.getTime(), Number.isFinite(nextDebitMs) ? nextDebitMs : 0);
  return nowMs <= scheduledBase + 24 * 60 * 60 * 1000;
}

export function getSubscriptionAccessInfo(sub, tenant = null, liveDataLoaded = false) {
  if (!sub) {
    return {
      accessState: 'EXPIRED',
      isExpired: true,
      isGracePeriod: false,
      isReadOnly: true,
      isAutoPayProtected: false,
      daysRemaining: 0,
      graceEndDate: null,
    };
  }

  const now = new Date();
  const endDate = sub.endDate ? new Date(sub.endDate) : null;
  const isPastEnd = Boolean(endDate && endDate <= now);
  const configuredGraceDays = Math.max(0, Number(sub.graceDaysTotal ?? sub.graceDays ?? 0));
  const rawGraceEnd = sub.graceEndDate || tenant?.graceEndDate || null;
  const graceEndDate =
    rawGraceEnd && (configuredGraceDays > 0 || sub.status === 'HALTED' || sub.status === 'GRACE' || sub.accessState === 'GRACE')
      ? new Date(rawGraceEnd)
      : null;
  const isAutoPayProtected = hasAutoPayProtection(sub, tenant);
  const apStatus = tenant?.autoPayStatus || sub?.autoPayStatus;
  const isAutoPayPendingRetry = Boolean(
    !isPastEnd &&
      apStatus === 'PAYMENT_FAILED' &&
      Boolean(tenant?.isAutoPayEnabled || sub?.isAutoPayEnabled) &&
      sub.status !== 'HALTED' &&
      sub.status !== 'EXPIRED'
  );

  if (isAutoPayProtected && sub.status !== 'HALTED') {
    const daysRemaining = sub.daysRemaining ?? (endDate ? Math.max(0, Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))) : null);
    return {
      accessState: 'ACTIVE',
      isExpired: false,
      isGracePeriod: false,
      isReadOnly: false,
      isAutoPayProtected: true,
      isAutoPayPendingRetry: false,
      daysRemaining,
      graceEndDate: null,
    };
  }

  if (sub.accessState === 'GRACE' || sub.isGracePeriod || sub.status === 'GRACE' || sub.status === 'HALTED') {
    if (graceEndDate && now <= graceEndDate) {
      return {
        accessState: 'GRACE',
        isExpired: true,
        isGracePeriod: true,
        isReadOnly: true,
        isAutoPayProtected: false,
        daysRemaining: 0,
        graceEndDate,
      };
    }
  }

  if (
    sub.accessState === 'EXPIRED' ||
    sub.isExpired ||
    sub.status === 'EXPIRED' ||
    sub.status === 'HALTED' ||
    (!liveDataLoaded && tenant?.status === 'EXPIRED') ||
    isPastEnd
  ) {
    if (isPastEnd && graceEndDate && now <= graceEndDate) {
      return {
        accessState: 'GRACE',
        isExpired: true,
        isGracePeriod: true,
        isReadOnly: true,
        isAutoPayProtected: false,
        daysRemaining: 0,
        graceEndDate,
      };
    }
    return {
      accessState: 'EXPIRED',
      isExpired: true,
      isGracePeriod: false,
      isReadOnly: true,
      isAutoPayProtected: false,
      daysRemaining: 0,
      graceEndDate,
    };
  }

  const daysRemaining = sub.daysRemaining ?? (endDate ? Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : null);
  return {
    accessState: sub.cancelAtCycleEnd || sub.status === 'CANCELLED_AT_CYCLE_END' ? 'CANCELLED_AT_CYCLE_END' : 'ACTIVE',
    isExpired: false,
    isGracePeriod: false,
    isReadOnly: false,
    isAutoPayProtected,
    isAutoPayPendingRetry,
    daysRemaining,
    graceEndDate,
  };
}

export function isTenantSubscriptionExpired(sub, tenant = null, liveDataLoaded = false) {
  const info = getSubscriptionAccessInfo(sub, tenant, liveDataLoaded);
  return Boolean(info.isExpired);
}
