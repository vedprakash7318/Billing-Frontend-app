/**
 * Unified store subscription & access state helper.
 * Supports: ACTIVE | CANCELLED_AT_CYCLE_END | GRACE (Read-Only) | EXPIRED (Paywall)
 */
export function hasAutoPayProtection(sub, tenant = null) {
  if (!sub) return false;
  if (sub?.status === 'HALTED' || sub?.status === 'GRACE' || sub?.status === 'EXPIRED') return false;
  if (tenant?.status === 'EXPIRED' || tenant?.status === 'GRACE') return false;
  const endDate = sub?.endDate ? new Date(sub.endDate) : null;
  if (endDate && endDate <= new Date()) return false;
  if (typeof sub?.isAutoPayProtected === 'boolean') return sub.isAutoPayProtected;
  const apStatus = tenant?.autoPayStatus || sub?.autoPayStatus;
  if (apStatus === 'CANCELLED' || apStatus === 'REVOKED' || apStatus === 'PAYMENT_FAILED' || apStatus === 'PAUSED') {
    return false;
  }
  return Boolean(
    tenant?.isAutoPayEnabled ||
      sub?.isAutoPayEnabled ||
      apStatus === 'ACTIVE'
  );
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
  const isAutoPayProtected = !isPastEnd && hasAutoPayProtection(sub, tenant);
  const apStatus = tenant?.autoPayStatus || sub?.autoPayStatus;
  const isAutoPayPendingRetry = Boolean(
    !isPastEnd &&
      apStatus === 'PAYMENT_FAILED' &&
      Boolean(tenant?.isAutoPayEnabled || sub?.isAutoPayEnabled) &&
      sub.status !== 'HALTED' &&
      sub.status !== 'EXPIRED'
  );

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
