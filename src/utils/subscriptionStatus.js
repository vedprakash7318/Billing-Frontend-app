/**
 * Unified store subscription & access state helper.
 * Supports: ACTIVE | CANCELLED_AT_CYCLE_END | GRACE (Read-Only) | EXPIRED (Paywall)
 */
export function hasAutoPayProtection(sub, tenant = null) {
  if (typeof sub?.isAutoPayProtected === 'boolean') return sub.isAutoPayProtected;
  if (sub?.status === 'HALTED' || sub?.status === 'GRACE' || sub?.status === 'EXPIRED') return false;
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

  const isAutoPayProtected = hasAutoPayProtection(sub, tenant);
  const now = new Date();
  const endDate = sub.endDate ? new Date(sub.endDate) : null;
  const configuredGraceDays = Math.max(0, Number(sub.graceDaysTotal ?? sub.graceDays ?? 0));
  const rawGraceEnd = sub.graceEndDate || tenant?.graceEndDate || null;
  const graceEndDate =
    rawGraceEnd && (configuredGraceDays > 0 || sub.status === 'HALTED' || sub.status === 'GRACE' || sub.accessState === 'GRACE')
      ? new Date(rawGraceEnd)
      : null;

  const apStatus = tenant?.autoPayStatus || sub?.autoPayStatus;
  const isAutoPayPendingRetry =
    apStatus === 'PAYMENT_FAILED' &&
    Boolean(tenant?.isAutoPayEnabled || sub?.isAutoPayEnabled) &&
    sub.status !== 'HALTED' &&
    sub.status !== 'EXPIRED' &&
    (!graceEndDate || now <= graceEndDate);

  if ((isAutoPayProtected || isAutoPayPendingRetry) && sub.status !== 'HALTED') {
    return {
      accessState: 'ACTIVE',
      isExpired: false,
      isGracePeriod: false,
      isReadOnly: false,
      isAutoPayProtected: isAutoPayProtected,
      isAutoPayPendingRetry,
      daysRemaining: sub.daysRemaining ?? null,
      graceEndDate,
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

  const isPastEnd = Boolean(endDate && endDate < now);
  if (sub.accessState === 'EXPIRED' || sub.isExpired || sub.status === 'EXPIRED' || (!liveDataLoaded && tenant?.status === 'EXPIRED')) {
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

  if (isPastEnd) {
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
    isAutoPayProtected: false,
    daysRemaining,
    graceEndDate,
  };
}

export function isTenantSubscriptionExpired(sub, tenant = null, liveDataLoaded = false) {
  const info = getSubscriptionAccessInfo(sub, tenant, liveDataLoaded);
  return Boolean(info.isExpired);
}
