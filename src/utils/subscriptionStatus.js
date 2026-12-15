/**
 * Unified store subscription expiry check.
 * While UPI AutoPay is ACTIVE (`isAutoPayEnabled` & `autoPayStatus !== 'CANCELLED' | 'PAYMENT_FAILED'`),
 * billing must NEVER pause or show as expired even across settlement/retry boundaries.
 */
export function hasAutoPayProtection(sub, tenant = null) {
  if (sub?.isAutoPayProtected) return true;
  const apStatus = tenant?.autoPayStatus || sub?.autoPayStatus;
  if (apStatus === 'CANCELLED' || apStatus === 'PAYMENT_FAILED') return false;
  return Boolean(
    tenant?.isAutoPayEnabled ||
      sub?.isAutoPayEnabled ||
      apStatus === 'ACTIVE'
  );
}

export function isTenantSubscriptionExpired(sub, tenant = null, liveDataLoaded = false) {
  if (!sub) return true;
  if (hasAutoPayProtection(sub, tenant)) return false;

  const now = new Date();
  const endDate = sub.endDate ? new Date(sub.endDate) : null;
  return Boolean(
    sub.isExpired ||
      sub.status === 'EXPIRED' ||
      (liveDataLoaded ? false : tenant?.status === 'EXPIRED') ||
      (endDate && endDate < now)
  );
}
