import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import { SubscriptionSkeleton } from '../components/Skeletons';
import {
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Lock,
  Zap,
  ShieldCheck,
  CreditCard,
  Check,
  RefreshCw,
  Sparkles,
  ArrowRight,
  ChevronLeft,
  Smartphone,
  QrCode,
  Layers,
  MessageSquare,
  MessageCircle,
  Plus,
  Coins,
  X,
  Download,
} from 'lucide-react';
import api, { readApiCache } from '../services/api';
import { confirmDialog, toastSuccess, toastError } from '../utils/alerts';
import { getSubscriptionAccessInfo } from '../utils/subscriptionStatus';

function buildAutoPayState(payload) {
  const ap = payload?.autoPay || {};
  const isEn = Boolean(payload?.isAutoPayEnabled || ap.isEnabled);
  return {
    isEnabled: isEn,
    status: ap.status || (isEn ? 'ACTIVE' : 'INACTIVE'),
    mandateId: ap.mandateId || null,
    razorpaySubscriptionId: ap.razorpaySubscriptionId || null,
    method: ap.method || 'UPI',
    authorizedAt: ap.authorizedAt || null,
    failureReason: ap.failureReason || null,
    paymentUrl: ap.paymentUrl || '',
    planId: ap.planId || null,
    planName: ap.planName || null,
    amount: ap.amount ?? null,
    cycle: ap.cycle || null,
    canSetup: Boolean(ap.canSetup),
    eligibilityCode: ap.eligibilityCode || null,
    eligibilityReason: ap.eligibilityReason || 'AutoPay set karne ke liye pehle koi active paid subscription plan purchase karna zaroori hai.',
    targetPlanName: ap.targetPlanName || null,
    targetAmount: ap.targetAmount ?? null,
    targetCycle: ap.targetCycle || null,
    nextDebitDate: ap.nextDebitDate || null,
  };
}

function formatRazorpayFailureMessage(rawDesc, rupeeAmount) {
  const base = rawDesc || 'Payment was unsuccessful or cancelled.';
  if (base.toLowerCase().includes('maximum amount')) {
    return `${base} (₹${rupeeAmount || ''} aapke Razorpay Live account ya UPI bank ki per-transaction limit se zyada hai. Razorpay Dashboard -> Account & Settings -> Transaction Limits check karein.)`;
  }
  return base;
}

export default function SubscriptionPlans() {
  const cachedSub = readApiCache('/admin/subscription')?.data || null;
  const [data, setData] = useState(() => cachedSub);
  const [loading, setLoading] = useState(() => !cachedSub);
  const [activatingId, setActivatingId] = useState(null);
  const [rechargingId, setRechargingId] = useState(null);
  const [boosterTab, setBoosterTab] = useState('ALL'); // ALL | SMS | WHATSAPP
  const [autoPay, setAutoPay] = useState(() => Boolean(cachedSub?.isAutoPayEnabled || cachedSub?.autoPay?.isEnabled));
  const [autoPayConsent, setAutoPayConsent] = useState(false);
  const [autoPayInfo, setAutoPayInfo] = useState(() =>
    cachedSub
      ? buildAutoPayState(cachedSub)
      : {
          isEnabled: false,
          status: 'INACTIVE',
          mandateId: null,
          razorpaySubscriptionId: null,
          method: 'UPI',
          authorizedAt: null,
          failureReason: null,
          planId: null,
          planName: null,
          amount: null,
          cycle: null,
          canSetup: false,
          eligibilityCode: 'NO_ACTIVE_SUBSCRIPTION',
          eligibilityReason: 'AutoPay set karne ke liye pehle koi active paid subscription plan purchase karna zaroori hai.',
          targetPlanName: null,
          targetAmount: null,
          targetCycle: null,
          nextDebitDate: null,
        }
  );
  const [togglingAutoPay, setTogglingAutoPay] = useState(false);
  const [statusAlert, setStatusAlert] = useState(null); // { type: 'success' | 'error', text: string }

  const showStatusAlert = (type, text) => {
    setStatusAlert({ type, text });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const syncLocalSubscriptionCache = (payload) => {
    try {
      const liveSub = payload?.currentSubscription || null;
      sessionStorage.removeItem('admin_sub_badge_cache');
      if (liveSub) {
        sessionStorage.setItem(
          'admin_sub_badge_cache',
          JSON.stringify({ data: liveSub, ts: Date.now() })
        );
        const storedUser = JSON.parse(localStorage.getItem('client_admin_user') || '{}');
        if (storedUser?.tenant) {
          storedUser.tenant.currentSubscription = liveSub;
          storedUser.tenant.isAutoPayEnabled = Boolean(
            payload?.isAutoPayEnabled || payload?.autoPay?.isEnabled || liveSub.isAutoPayEnabled
          );
          storedUser.tenant.autoPayStatus =
            payload?.autoPay?.status || liveSub.autoPayStatus || (storedUser.tenant.isAutoPayEnabled ? 'ACTIVE' : 'INACTIVE');
          storedUser.tenant.status = liveSub.status === 'EXPIRED' ? 'EXPIRED' : 'ACTIVE';
          localStorage.setItem('client_admin_user', JSON.stringify(storedUser));
        }
      }
      window.dispatchEvent(new Event('subscription_updated'));
    } catch {}
  };

  const fetchSubscription = async () => {
    if (!data) setLoading(true);
    try {
      const res = await api.get('/admin/subscription');
      if (res.data?.success) {
        const payload = res.data.data;
        setData(payload);
        syncLocalSubscriptionCache(payload);
        const ap = payload?.autoPay || {};
        const isEn = Boolean(payload?.isAutoPayEnabled || ap.isEnabled);
        setAutoPay(isEn);
        setAutoPayConsent(false);
        setAutoPayInfo(buildAutoPayState(payload));
      }
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.error || 'Failed to load subscription details';
      toastError(errMsg);
      showStatusAlert('error', errMsg);
    } finally {
      setLoading(false);
    }
  };

  // Real UPI AutoPay Setup via Google Pay / PhonePe / Paytm Mandate (Paid Plan Only)
  const handleSetupAutoPay = async () => {
    if (!autoPayInfo.canSetup) {
      const reason =
        autoPayInfo.eligibilityReason ||
        'Free Trial ya bina active paid subscription ke AutoPay set nahi ho sakta.';
      toastError(reason);
      showStatusAlert('error', reason);
      return;
    }

    if (!autoPayConsent) {
      const msg = 'Kripya AutoPay recurring debit amount aur billing cycle confirm karne ke liye checkbox tick karein.';
      toastError(msg);
      showStatusAlert('error', msg);
      return;
    }

    setTogglingAutoPay(true);
    try {
      const orderRes = await api.post('/admin/subscription/setup-autopay-order');
      if (!orderRes.data?.success) {
        throw new Error(orderRes.data?.error || 'Failed to initialize UPI AutoPay mandate');
      }

      const {
        mode,
        subscriptionId,
        orderId,
        amount,
        displayAmount,
        cycleLabel,
        currency,
        keyId,
        store,
        plan,
      } = orderRes.data;

      if (!window.Razorpay) {
        throw new Error('Razorpay payment gateway failed to load. Please refresh.');
      }

      const confirmedAmount = displayAmount ?? plan?.price ?? autoPayInfo.targetAmount;
      const confirmedCycle = cycleLabel || autoPayInfo.targetCycle || '';
      const options = {
        key: keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        name: store?.name || 'BillFlow Store',
        description:
          mode === 'SUBSCRIPTION'
            ? `UPI AutoPay ₹1 Verification (${plan?.name || autoPayInfo.targetPlanName || 'Subscription'} • Next: ₹${confirmedAmount}${confirmedCycle ? ` • ${confirmedCycle}` : ''})`
            : `UPI AutoPay ₹1 Verification (${plan?.name || autoPayInfo.targetPlanName || 'Subscription'} • Next: ₹${confirmedAmount})`,
        image: 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png',
        prefill: {
          name: store?.name || 'Store Merchant',
          email: store?.email || '',
          contact: store?.phone || '',
        },
        theme: {
          color: '#4f46e5',
        },
        modal: {
          ondismiss: () => {
            setTogglingAutoPay(false);
          },
        },
        handler: async (response) => {
          try {
            const verifyRes = await api.post('/admin/subscription/verify-autopay-mandate', {
              razorpay_subscription_id: response.razorpay_subscription_id || subscriptionId,
              subscriptionId,
              razorpay_order_id: response.razorpay_order_id || orderId,
              orderId,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              method: 'UPI (Google Pay / PhonePe)',
            });

            if (verifyRes.data?.success) {
              const okMsg = verifyRes.data.message || 'Google Pay / UPI AutoPay mandate authorized successfully!';
              toastSuccess(okMsg);
              showStatusAlert('success', okMsg);
              setAutoPay(true);
              setAutoPayConsent(false);
              setAutoPayInfo((prev) => ({
                ...prev,
                ...(verifyRes.data.data || {}),
                isEnabled: true,
                status: 'ACTIVE',
              }));
              fetchSubscription();
            } else {
              throw new Error(verifyRes.data?.error || 'Mandate verification failed');
            }
          } catch (verifyErr) {
            const msg = verifyErr.response?.data?.error || verifyErr.message || 'Failed to verify UPI AutoPay mandate';
            toastError(msg);
            showStatusAlert('error', msg);
          } finally {
            setTogglingAutoPay(false);
          }
        },
      };

      if (mode === 'SUBSCRIPTION' && subscriptionId) {
        options.subscription_id = subscriptionId;
      } else {
        options.order_id = orderId;
        options.amount = amount;
        options.currency = currency || 'INR';
      }

      const rzpInstance = new window.Razorpay(options);
      rzpInstance.on('payment.failed', function (resp) {
        const msg = formatRazorpayFailureMessage(
          resp.error?.description || 'UPI AutoPay authorization was cancelled or failed.',
          confirmedAmount
        );
        toastError(msg);
        showStatusAlert('error', msg);
        setTogglingAutoPay(false);
      });

      rzpInstance.open();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Unable to start AutoPay setup';
      toastError(msg);
      showStatusAlert('error', msg);
      setTogglingAutoPay(false);
    }
  };

  // Cancel UPI AutoPay Mandate
  const handleCancelAutoPay = async () => {
    const ok = await confirmDialog({
      title: 'Cancel UPI AutoPay Mandate?',
      text: 'Kya aap sure hain ki AutoPay mandate cancel karna chahte hain? Iske baad expiry par auto-debit nahi hoga aur store subscription manually renew karna hoga.',
    });

    if (!ok) return;

    setTogglingAutoPay(true);
    setStatusAlert(null);
    try {
      const res = await api.post('/admin/subscription/cancel-autopay', {
        reason: 'Cancelled by store merchant via dashboard',
      });
      if (res.data?.success) {
        const msg = res.data.message || 'AutoPay mandate cancelled successfully.';
        toastSuccess(msg);
        showStatusAlert('success', msg);
        setAutoPay(false);
        setAutoPayConsent(false);
        setAutoPayInfo((prev) => ({
          ...prev,
          isEnabled: false,
          status: 'CANCELLED',
          mandateId: prev.mandateId || null,
          razorpaySubscriptionId: null,
          failureReason: 'Cancelled by store merchant',
        }));
        fetchSubscription();
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to cancel AutoPay mandate';
      toastError(msg);
      showStatusAlert('error', msg);
    } finally {
      setTogglingAutoPay(false);
    }
  };

  useEffect(() => {
    fetchSubscription();
  }, []);

  const handleActivatePlan = async (plan) => {
    const isFree = plan.price === 0 || plan.planType === 'FREE_TRIAL' || plan.planType === 'FREE';

    // 1. FREE PLAN / FREE TRIAL ACTIVATION
    if (isFree) {
      const confirmed = await confirmDialog({
        title: `Activate Free Plan?`,
        text: `Activate "${plan.name}" for free? Any remaining days on your current trial will be preserved and stacked!`,
        confirmButtonText: 'Yes, Activate Free Plan',
        confirmButtonColor: '#10b981',
      });

      if (!confirmed) return;

      setActivatingId(plan.id || plan._id);
      setStatusAlert(null);
      try {
        const res = await api.post('/admin/subscription/activate-free', {
          planId: plan.id || plan._id,
        });
        if (res.data?.success) {
          const okMsg = res.data.message || 'Free Plan activated successfully!';
          toastSuccess(okMsg);
          showStatusAlert('success', okMsg);
          await fetchSubscription();
        }
      } catch (err) {
        const msg = err.response?.data?.error || 'Failed to activate free plan';
        toastError(msg);
        showStatusAlert('error', msg);
      } finally {
        setActivatingId(null);
      }
      return;
    }

    // 2. PAID PLAN ACTIVATION VIA RAZORPAY (UPI, Cards, NetBanking, QR)
    setActivatingId(plan.id || plan._id);
    setStatusAlert(null);
    try {
      // Step A: Create Razorpay Order on server
      const orderRes = await api.post('/admin/subscription/create-order', {
        planId: plan.id || plan._id,
      });

      if (!orderRes.data?.success) {
        throw new Error(orderRes.data?.error || 'Failed to initialize Razorpay order');
      }

      const { orderId, amount, currency, keyId, store } = orderRes.data;

      // Ensure Razorpay SDK is loaded
      if (!window.Razorpay) {
        throw new Error('Razorpay SDK failed to load. Please check your internet connection and refresh.');
      }

      // Step B: Configure Razorpay Checkout options
      const options = {
        key: keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: amount,
        currency: currency || 'INR',
        name: store?.name || 'BillFlow Store',
        description: `Plan: ${plan.name} (Valid for ${plan.durationValue || 1} ${plan.durationType?.toLowerCase()})`,
        image: 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png',
        order_id: orderId,
        prefill: {
          name: store?.name || 'Store Merchant',
          email: store?.email || '',
          contact: store?.phone || '',
        },
        notes: {
          planId: plan.id || plan._id,
          planName: plan.name,
          autoPay: autoPay ? 'YES' : 'NO',
        },
        theme: {
          color: '#10b981', // Emerald green
        },
        modal: {
          ondismiss: () => {
            setActivatingId(null);
          },
        },
        handler: async (response) => {
          // Step C: Verify Razorpay Signature on backend and activate plan
          try {
            const verifyRes = await api.post('/admin/subscription/verify-payment', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              planId: plan.id || plan._id,
              isAutoPayEnabled: autoPay,
            });

            if (verifyRes.data?.success) {
              const okMsg = verifyRes.data.message || 'Payment verified! Plan successfully activated.';
              toastSuccess(okMsg);
              showStatusAlert('success', okMsg);
              await fetchSubscription();
            } else {
              throw new Error(verifyRes.data?.error || 'Payment signature verification failed.');
            }
          } catch (verifyErr) {
            const msg = verifyErr.response?.data?.error || verifyErr.message || 'Failed to verify payment with server';
            toastError(msg);
            showStatusAlert('error', msg);
          } finally {
            setActivatingId(null);
          }
        },
      };

      const rzpInstance = new window.Razorpay(options);
      rzpInstance.on('payment.failed', function (resp) {
        const msg = formatRazorpayFailureMessage(
          resp.error?.description || 'Payment was unsuccessful or cancelled.',
          plan.price
        );
        toastError(msg);
        showStatusAlert('error', msg);
        setActivatingId(null);
      });

      rzpInstance.open();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Unable to initiate payment';
      toastError(msg);
      showStatusAlert('error', msg);
      setActivatingId(null);
    }
  };

  // 3. RECHARGE BOOSTER PACK VIA RAZORPAY
  const handleRechargePack = async (pack) => {
    setRechargingId(pack.id || pack._id);
    setStatusAlert(null);
    try {
      const orderRes = await api.post('/admin/subscription/recharge/create-order', {
        packId: pack.id || pack._id,
      });

      if (!orderRes.data?.success) {
        throw new Error(orderRes.data?.error || 'Failed to create recharge order');
      }

      const { orderId, amount, currency, keyId, store } = orderRes.data;

      if (!window.Razorpay) {
        throw new Error('Razorpay payment gateway failed to load. Please refresh.');
      }

      const options = {
        key: keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount,
        currency: currency || 'INR',
        name: store?.name || 'BillFlow Store',
        description: `Booster: ${pack.title} (+${pack.credits} ${pack.type})`,
        image: 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png',
        order_id: orderId,
        prefill: {
          name: store?.name || 'Store Admin',
          email: store?.email || '',
          contact: store?.phone || '',
        },
        theme: {
          color: pack.type === 'SMS' ? '#6366f1' : '#10b981',
        },
        modal: {
          ondismiss: () => {
            setRechargingId(null);
          },
        },
        handler: async (response) => {
          try {
            const verifyRes = await api.post('/admin/subscription/recharge/verify-payment', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              packId: pack.id || pack._id,
            });

            if (verifyRes.data?.success) {
              const okMsg = verifyRes.data.message || `${pack.credits} ${pack.type} credits added to your account!`;
              toastSuccess(okMsg);
              showStatusAlert('success', okMsg);
              fetchSubscription();
            } else {
              throw new Error(verifyRes.data?.error || 'Recharge verification failed');
            }
          } catch (verifyErr) {
            const msg = verifyErr.response?.data?.error || verifyErr.message || 'Failed to verify recharge payment';
            toastError(msg);
            showStatusAlert('error', msg);
          } finally {
            setRechargingId(null);
          }
        },
      };

      const rzpInstance = new window.Razorpay(options);
      rzpInstance.on('payment.failed', function (resp) {
        const msg = resp.error?.description || 'Recharge was cancelled or payment failed.';
        toastError(msg);
        showStatusAlert('error', msg);
        setRechargingId(null);
      });
      rzpInstance.open();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Unable to initiate booster recharge';
      toastError(msg);
      showStatusAlert('error', msg);
      setRechargingId(null);
    }
  };

  const current = data?.currentSubscription;
  const isTrial = current?.status === 'TRIAL' || current?.paymentStatus === 'FREE' || current?.planType === 'FREE_TRIAL';
  const accessInfo = getSubscriptionAccessInfo(current, null, Boolean(data));
  const daysRemaining = typeof data?.daysRemaining === 'number' ? data.daysRemaining : (current?.daysRemaining ?? null);
  const isAutoPayProtected = Boolean(
    data
      ? (current?.isAutoPayProtected ?? false)
      : accessInfo.isAutoPayProtected
  );
  const isGracePeriod = Boolean(!isAutoPayProtected && (data?.isGracePeriod || accessInfo.isGracePeriod));
  const isExpired = Boolean(!isAutoPayProtected && !isGracePeriod && accessInfo.isExpired);
  const isCancelledAtCycleEnd = Boolean(current?.cancelAtCycleEnd || current?.status === 'CANCELLED_AT_CYCLE_END');
  const graceEndDate = data?.graceEndDate || current?.graceEndDate || accessInfo.graceEndDate;
  const graceDaysTotal = Math.max(0, Number(data?.graceDaysTotal ?? current?.graceDaysTotal ?? 0));
  const graceDaysRemaining = graceDaysTotal > 0
    ? (data?.graceDaysRemaining ?? current?.graceDaysRemaining ?? (graceEndDate ? Math.max(0, Math.ceil((new Date(graceEndDate).getTime() - Date.now()) / 86400000)) : graceDaysTotal))
    : 0;
  const hasActivePaidPlan = Boolean(current && current.status === 'ACTIVE' && !isTrial && !isExpired && !isGracePeriod);
  // Merchants can ALWAYS renew, add days, or upgrade; existing days stack cleanly!
  const isRenewalAllowed = true;
  const renewalDaysLeft = daysRemaining && daysRemaining > 7 ? daysRemaining - 7 : 0;
  const plans = data?.availablePlans || [];
  const history = data?.history || [];
  const paymentRecords = data?.paymentRecords || [];
  const hasEverHadPlan = history.length > 0 || Boolean(current);

  const quotas = data?.quotas || {
    smsBalance: 0,
    smsPlanBalance: 0,
    smsBoosterBalance: 0,
    smsTotalCredited: 0,
    whatsAppBalance: 0,
    whatsAppPlanBalance: 0,
    whatsAppBoosterBalance: 0,
    whatsAppTotalCredited: 0,
    isSmsGloballyEnabled: true,
    isWhatsAppGloballyEnabled: true,
    smsDisabledNotice: '',
    whatsAppDisabledNotice: '',
  };
  const addOnPacks = data?.addOnPacks || [];
  const rechargeHistory = data?.rechargeHistory || [];

  const filteredBoosterPacks = addOnPacks.filter((p) => {
    if (boosterTab === 'ALL') return true;
    return p.type === boosterTab;
  });

  const handleCompleteFailedPayment = () => {
    const targetPlanId = current?.planId || autoPayInfo?.planId;
    const matchedPlan = plans.find((p) => String(p.id || p._id) === String(targetPlanId));
    if (matchedPlan && Number(matchedPlan.price) > 0) {
      handleActivatePlan(matchedPlan);
    } else {
      const el = document.getElementById('available-plans');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Stacked days display e.g. "3+30 day left"
  const stackedDisplay = current?.stackedDisplay || (
    typeof daysRemaining === 'number'
      ? (daysRemaining > 30
        ? `${daysRemaining - 30}+30 day left`
        : `${daysRemaining} day left`)
      : 'Active'
  );

  return (
    <AppLayout
      title="Subscription Plans"
      subtitle="Store License & Upgrades"
      backTo="/profile"
    >
      <div className="w-full max-w-5xl mx-auto space-y-4 sm:space-y-6 pb-24 sm:pb-32">
        {statusAlert && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-start justify-between gap-3 ${
              statusAlert.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {statusAlert.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span>{statusAlert.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusAlert(null)}
              className="p-1 rounded-lg hover:bg-black/5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {loading ? (
          <SubscriptionSkeleton />
        ) : (
          <>
            {/* 1. CURRENT SUBSCRIPTION BANNER */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white rounded-3xl p-5 shadow-xl relative overflow-hidden border border-slate-800">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                      Current Plan
                    </h3>
                    <p className="text-sm font-black text-white">{current?.planName || 'No Active Plan'}</p>
                  </div>
                </div>

                {typeof daysRemaining === 'number' && (
                  <span
                    className={`text-xs font-black font-mono px-2.5 py-1 rounded-full border ${
                      isAutoPayProtected
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        : accessInfo.isAutoPayPendingRetry || autoPayInfo.status === 'PAYMENT_FAILED'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : daysRemaining > 7
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : daysRemaining > 0
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
                              : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      }`}
                  >
                    {isAutoPayProtected
                      ? (daysRemaining > 0 ? `AutoPay On • ${stackedDisplay}` : 'AutoPay Active')
                      : (accessInfo.isAutoPayPendingRetry || autoPayInfo.status === 'PAYMENT_FAILED')
                        ? (stackedDisplay || 'AutoPay Retry')
                        : isGracePeriod
                          ? stackedDisplay || 'Grace Mode'
                          : daysRemaining > 0
                            ? stackedDisplay
                            : 'Expired'}
                  </span>
                )}
              </div>

              {/* Validity & Grace Details */}
              <div className={`mt-3 grid grid-cols-2 ${graceDaysTotal > 0 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-2.5 text-xs`}>
                <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                  <span className="text-[10px] text-slate-400 block font-medium">Valid From</span>
                  <span className="font-bold text-slate-200">
                    {current?.startDate
                      ? current?.durationType === 'MINUTES'
                        ? new Date(current.startDate).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                        : new Date(current.startDate).toLocaleDateString('en-IN')
                      : 'N/A'}
                  </span>
                </div>

                <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                  <span className="text-[10px] text-slate-400 block font-medium">Plan End Date</span>
                  <span className="font-bold text-slate-200">
                    {current?.endDate
                      ? current?.durationType === 'MINUTES'
                        ? new Date(current.endDate).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                        : new Date(current.endDate).toLocaleDateString('en-IN')
                      : 'N/A'}
                  </span>
                </div>

                {graceDaysTotal > 0 && (
                  <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                    <span className="text-[10px] text-slate-400 block font-medium">
                      Grace ({daysRemaining <= 0 ? `${graceDaysRemaining}/${graceDaysTotal}d left` : `${graceDaysTotal} Days`})
                    </span>
                    <span className="font-bold text-amber-300 block">
                      {graceEndDate
                        ? `Ends ${new Date(graceEndDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
                        : `${graceDaysTotal} Days`}
                    </span>
                  </div>
                )}

                <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                  <span className="text-[10px] text-slate-400 block font-medium">Status</span>
                  <span
                    className={`font-black text-xs uppercase ${current?.status === 'EXPIRED' ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                  >
                    {current?.status || 'INACTIVE'}
                  </span>
                </div>
              </div>

              {/* Stacked Days Display: e.g. 3+30 day left */}
              <div className="mt-3">
                <div className="p-3 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Active Plan Remaining
                      </span>
                      <span className="text-xs font-bold text-slate-200">
                        {current?.planName || 'Plan'}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-black font-mono text-emerald-300 bg-emerald-500/20 px-3 py-1.5 rounded-xl border border-emerald-500/30 tracking-wide">
                    {stackedDisplay}
                  </span>
                </div>
              </div>
            </div>

            {/* 1.5. SMS & WHATSAPP LIVE QUOTA METERS */}
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Coins className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                      Message & Receipt Quotas
                    </h3>
                    <p className="text-[10px] text-slate-400 font-medium">Credits deduct only upon successful customer receipt delivery</p>
                  </div>
                </div>
                <a
                  href="#booster-packs"
                  className="text-[10px] font-black text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-200 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Top-up</span>
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* SMS Balance Card */}
                <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-indigo-100 text-indigo-700">
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-bold text-slate-800">SMS Receipts</span>
                    </div>
                    {quotas.isSmsGloballyEnabled === false ? (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                        ⚠️ Temp Band Hai
                      </span>
                    ) : (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        Active
                      </span>
                    )}
                  </div>

                        <div className="pt-1">
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            <span className="text-2xl sm:text-3xl font-black text-slate-950 font-mono tracking-tight">
                              {quotas.smsBalance}
                            </span>
                            <span className="text-xs font-black text-indigo-700">
                              Message ({quotas.smsPlanBalance || 0}+{quotas.smsBoosterBalance || 0})
                            </span>
                          </div>

                              <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                                <span className="font-medium">
                                  {quotas.smsPlanBalance || 0} main message + {quotas.smsBoosterBalance || 0} booster
                                </span>
                                  {quotas.smsTotalCredited > 0 && (
                                    <span className="text-slate-400">of {quotas.smsTotalCredited} total</span>
                                  )}
                                </div>
                              </div>

                              {quotas.isSmsGloballyEnabled === false && quotas.smsDisabledNotice && (
                                <p className="text-[10px] text-amber-700 bg-amber-50 p-2 rounded-xl border border-amber-200">
                                  {quotas.smsDisabledNotice}
                                </p>
                              )}
                            </div>

                {/* WhatsApp Balance Card */}
                          <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                                  <MessageSquare className="w-4 h-4" />
                                </div>
                                <span className="text-xs font-bold text-slate-800">WhatsApp Receipts</span>
                              </div>
                              {quotas.isWhatsAppGloballyEnabled === false ? (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                                  ⚠️ Temp Band Hai
                                </span>
                              ) : (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                  Active
                                </span>
                              )}
                            </div>

                                  <div className="pt-1">
                                    <div className="flex flex-wrap items-baseline gap-1.5">
                                      <span className="text-2xl sm:text-3xl font-black text-slate-950 font-mono tracking-tight">
                                        {quotas.whatsAppBalance}
                                      </span>
                                      <span className="text-xs font-black text-emerald-700">
                                        Message ({quotas.whatsAppPlanBalance || 0}+{quotas.whatsAppBoosterBalance || 0})
                                      </span>
                                    </div>

                                        <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                                          <span className="font-medium">
                                            {quotas.whatsAppPlanBalance || 0} main message + {quotas.whatsAppBoosterBalance || 0} booster
                                          </span>
                                            {quotas.whatsAppTotalCredited > 0 && (
                                              <span className="text-slate-400">of {quotas.whatsAppTotalCredited} total</span>
                                            )}
                                          </div>
                                        </div>

                                        {quotas.isWhatsAppGloballyEnabled === false && quotas.whatsAppDisabledNotice && (
                                          <p className="text-[10px] text-amber-700 bg-amber-50 p-2 rounded-xl border border-amber-200">
                                            {quotas.whatsAppDisabledNotice}
                                          </p>
                                        )}
                                      </div>
              </div>
                              </div>

                              {/* Renewal / Expiry Status Banners */}
                              {isTrial && (
                                <div className="p-4 bg-gradient-to-r from-emerald-500/15 to-teal-500/15 border border-emerald-500/30 text-emerald-950 rounded-3xl flex items-start gap-3 shadow-xs">
                                  <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                                    <Sparkles className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <h4 className="text-xs font-black text-emerald-950">
                                      🎉 Free Trial Active ({daysRemaining} {daysRemaining === 1 ? 'Din Bacha Hai' : 'Din Bache Hain'}) • Buy Plan Open
                                    </h4>
                                    <p className="text-[11px] text-emerald-800 mt-0.5 leading-relaxed font-medium">
                                      Aap free trial ke dauran kabhi bhi kisi bhi Paid Plan ko buy kar sakte hain. Aapke bache hue {daysRemaining} trial din naye plan me pure ke pure add ho jayenge (Koi din waste nahi hoga)!
                                    </p>
                                  </div>
                                </div>
                              )}

                              {/* Renewal / Expiry Status Banner (Replaces Expiry Near cleanly for Active AutoPay or Failed Retry!) */}
                              {hasActivePaidPlan && (autoPayInfo.status === 'PAYMENT_FAILED' || (daysRemaining !== null && daysRemaining <= 7)) && (
                                isAutoPayProtected ? (
                                  <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-3xl flex items-start gap-3 shadow-xs">
                                    <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                                      <CheckCircle2 className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <h4 className="text-xs font-black text-emerald-950">
                                        AutoPay Active • Automatic Renewal Scheduled
                                      </h4>
                                      <p className="text-[11px] text-emerald-800 mt-0.5 leading-relaxed font-medium">
                                        Manual renew ki zaroorat nahi hai — current cycle ({stackedDisplay}) khatam hone se pehle hi ₹{Number(autoPayInfo.amount ?? autoPayInfo.targetAmount ?? 0).toLocaleString('en-IN')} automatic renew ho jayega.
                                      </p>
                                    </div>
                                  </div>
                                ) : autoPayInfo.status === 'PAYMENT_FAILED' ? (
                                  <div className="p-4 bg-amber-50 border border-amber-300 text-amber-950 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                                    <div className="flex items-start gap-3">
                                      <div className="w-9 h-9 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                                        <AlertCircle className="w-4 h-4" />
                                      </div>
                                      <div>
                                        <h4 className="text-xs font-black text-rose-950">
                                          AutoPay Charge Failed — Pay Directly to Continue
                                        </h4>
                                        <p className="text-[11px] text-amber-900 mt-0.5 leading-relaxed">
                                          Aapke bank/UPI ne automatic debit decline kar diya hai. <strong>Complete Payment</strong> par click karke Razorpay UPI QR / PhonePe / GPay / Card se ₹{Number(autoPayInfo.amount ?? autoPayInfo.targetAmount ?? 0).toLocaleString('en-IN')} turant pay karein.
                                        </p>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={Boolean(activatingId)}
                                      onClick={handleCompleteFailedPayment}
                                      className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black rounded-xl shrink-0 text-center cursor-pointer disabled:opacity-60"
                                    >
                                      {activatingId ? 'Opening Razorpay...' : `Complete Payment ₹${Number(autoPayInfo.amount ?? autoPayInfo.targetAmount ?? 0).toLocaleString('en-IN')}`}
                                    </button>
                                  </div>
                                ) : (
                                  <div className="p-4 bg-amber-500/15 border border-amber-500/30 text-amber-950 rounded-3xl flex items-start gap-3 shadow-xs">
                                    <div className="w-9 h-9 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5 animate-pulse">
                                      <Zap className="w-4 h-4 fill-white" />
                                    </div>
                                    <div>
                                      <h4 className="text-xs font-bold text-amber-950">
                                        ⚡ Expiry Near ({stackedDisplay})
                                      </h4>
                                      <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                                        Aapka plan jald expire hone wala hai. Abhi renew karein taaki billing uninterrupted chale. Bache hue din naye plan ke saath add ho jayenge!
                                      </p>
                                    </div>
                                  </div>
                                )
                              )}

                              {/* UPI AutoPay & Recurring Mandate Card (Paid Subscription Only) */}
                              <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-xs space-y-3.5">
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5">
                                  <div className="flex items-start gap-3">
                                    <div className={`p-2.5 rounded-2xl shrink-0 ${autoPayInfo.status === 'ACTIVE'
                                        ? 'bg-emerald-50 text-emerald-600'
                                        : !autoPayInfo.canSetup
                                          ? 'bg-slate-100 text-slate-500'
                                          : autoPayInfo.status === 'CANCELLED' || autoPayInfo.status === 'PAYMENT_FAILED'
                                            ? 'bg-amber-50 text-amber-600'
                                            : 'bg-indigo-50 text-indigo-600'
                                      }`}>
                                      {!autoPayInfo.canSetup && autoPayInfo.status !== 'ACTIVE' ? (
                                        <Lock className="w-5 h-5" />
                                      ) : (
                                        <RefreshCw className={`w-5 h-5 ${togglingAutoPay ? 'animate-spin' : ''}`} />
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                                          UPI AutoPay
                                        </h3>
                                        {autoPayInfo.status === 'ACTIVE' ? (
                                          <span className="text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                            <span>
                                              Active • ₹{Number(autoPayInfo.amount ?? autoPayInfo.targetAmount ?? 0).toLocaleString('en-IN')}
                                            </span>
                                          </span>
                                        ) : autoPayInfo.status === 'PAYMENT_FAILED' ? (
                                          <span className="text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                            Payment Failed
                                          </span>
                                        ) : !autoPayInfo.canSetup ? (
                                          <span className="text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 flex items-center gap-1">
                                            <Lock className="w-3 h-3 text-slate-500" />
                                            <span>Paid Plan Required</span>
                                          </span>
                                        ) : autoPayInfo.status === 'CANCELLED' ? (
                                          <span className="text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                                            Cancelled
                                          </span>
                                        ) : (
                                          <span className="text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                            Off • Ready (₹{Number(autoPayInfo.targetAmount ?? 0).toLocaleString('en-IN')})
                                          </span>
                                        )}
                                      </div>

                                      <p className="text-[11px] text-slate-500 font-medium mt-1 leading-relaxed">
                                        {autoPayInfo.status === 'ACTIVE'
                                          ? `Har renewal par exact ₹${Number(autoPayInfo.amount ?? autoPayInfo.targetAmount ?? 0).toLocaleString('en-IN')} (${autoPayInfo.cycle || autoPayInfo.targetCycle || 'per cycle'}) automatically debit honge.`
                                          : autoPayInfo.status === 'PAYMENT_FAILED'
                                            ? (autoPayInfo.failureReason || 'Bank/UPI ne auto-debit decline kar diya. Pending payment clear karein ya Cancel AutoPay karke manual plan lein.')
                                            : !autoPayInfo.canSetup
                                              ? (autoPayInfo.eligibilityReason || 'AutoPay set karne ke liye active paid subscription plan zaroori hai.')
                                              : autoPayInfo.status === 'CANCELLED'
                                                ? 'Mandate cancel hai. Dobara auto-renewal ke liye niche checkbox tick karke set up karein.'
                                                : `Current plan (${autoPayInfo.targetPlanName}) par ₹${Number(autoPayInfo.targetAmount ?? 0).toLocaleString('en-IN')} (${autoPayInfo.targetCycle}) ka AutoPay set hoga.`}
                                      </p>

                                      {(autoPayInfo.razorpaySubscriptionId || (autoPayInfo.mandateId && autoPayInfo.mandateId !== autoPayInfo.razorpaySubscriptionId)) && (
                                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px]">
                                          {autoPayInfo.razorpaySubscriptionId && (
                                            <span className="font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                                              Sub ID: {autoPayInfo.razorpaySubscriptionId}
                                            </span>
                                          )}
                                          {autoPayInfo.mandateId && autoPayInfo.mandateId !== autoPayInfo.razorpaySubscriptionId && (
                                            <span className="font-mono font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                                              Mandate: {autoPayInfo.mandateId}
                                            </span>
                                          )}
                                          {autoPayInfo.authorizedAt && autoPayInfo.status === 'ACTIVE' && (
                                            <span className="text-slate-500">
                                              Authorized: {new Date(autoPayInfo.authorizedAt).toLocaleDateString('en-IN')}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* Single Clean Action Bar */}
                                  <div className="w-full sm:w-auto shrink-0 flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1 sm:pt-0">
                                    {autoPayInfo.status === 'PAYMENT_FAILED' && (
                                      <button
                                        type="button"
                                        disabled={Boolean(activatingId)}
                                        onClick={handleCompleteFailedPayment}
                                        className="flex-1 sm:flex-initial h-10 px-4 rounded-xl text-xs font-black text-white bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 shadow-md transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                                      >
                                        <Zap className="w-3.5 h-3.5 fill-white shrink-0" />
                                        <span>
                                          {activatingId
                                            ? 'Opening Razorpay...'
                                            : `Complete Payment ₹${Number(autoPayInfo.amount ?? autoPayInfo.targetAmount ?? 0).toLocaleString('en-IN')}`}
                                        </span>
                                      </button>
                                    )}

                                    {(autoPayInfo.isEnabled || autoPayInfo.status === 'ACTIVE' || autoPayInfo.status === 'PAYMENT_FAILED') && (
                                      <button
                                        type="button"
                                        disabled={togglingAutoPay}
                                        onClick={handleCancelAutoPay}
                                        className="flex-1 sm:flex-initial h-10 px-4 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 disabled:opacity-50"
                                      >
                                        <X className="w-3.5 h-3.5 shrink-0" />
                                        <span>{togglingAutoPay ? 'Cancelling...' : 'Cancel AutoPay'}</span>
                                      </button>
                                    )}

                                    {!autoPayInfo.canSetup && autoPayInfo.status !== 'ACTIVE' && autoPayInfo.status !== 'PAYMENT_FAILED' && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const el = document.getElementById('available-plans');
                                          if (el) el.scrollIntoView({ behavior: 'smooth' });
                                        }}
                                        className="flex-1 sm:flex-initial h-10 px-4 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95"
                                      >
                                        <span>View Paid Plans</span>
                                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                                      </button>
                                    )}

                                    {autoPayInfo.canSetup && autoPayInfo.status !== 'ACTIVE' && autoPayInfo.status !== 'PAYMENT_FAILED' && (
                                      <button
                                        type="button"
                                        disabled={togglingAutoPay || !autoPayConsent}
                                        onClick={handleSetupAutoPay}
                                        className="flex-1 sm:flex-initial h-10 px-4 rounded-xl text-xs font-black text-white bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 shadow-md shadow-indigo-600/20 active:scale-95 transition-all cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                                      >
                                        <Zap className="w-3.5 h-3.5 fill-white shrink-0" />
                                        <span>
                                          {togglingAutoPay
                                            ? 'Connecting...'
                                            : autoPayInfo.status === 'CANCELLED'
                                              ? `Re-enable AutoPay (₹${Number(autoPayInfo.targetAmount ?? 0).toLocaleString('en-IN')})`
                                              : `Set up UPI AutoPay (₹${Number(autoPayInfo.targetAmount ?? 0).toLocaleString('en-IN')})`}
                                        </span>
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Exact Recurring Debit Summary (Only when Active / Ready, without redundant clutter boxes) */}
                                {(autoPayInfo.canSetup || autoPayInfo.status === 'ACTIVE') && (
                                  <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-2xl p-3.5 space-y-3">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                      <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                                        <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Subscribed Plan</div>
                                        <div className="text-xs font-black text-slate-900 truncate mt-0.5">
                                          {autoPayInfo.status === 'ACTIVE'
                                            ? (autoPayInfo.planName || autoPayInfo.targetPlanName || 'Paid Plan')
                                            : (autoPayInfo.targetPlanName || 'Paid Plan')}
                                        </div>
                                      </div>
                                      <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                                        <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Auto-Debit Amount</div>
                                        <div className="text-xs font-black text-indigo-700 mt-0.5">
                                          ₹{Number(
                                            autoPayInfo.status === 'ACTIVE'
                                              ? (autoPayInfo.amount ?? autoPayInfo.targetAmount ?? 0)
                                              : (autoPayInfo.targetAmount ?? 0)
                                          ).toLocaleString('en-IN')}
                                        </div>
                                      </div>
                                      <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                                        <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Billing Cycle</div>
                                        <div className="text-xs font-bold text-slate-800 mt-0.5">
                                          {autoPayInfo.status === 'ACTIVE'
                                            ? (autoPayInfo.cycle || autoPayInfo.targetCycle || '-')
                                            : (autoPayInfo.targetCycle || '-')}
                                        </div>
                                      </div>
                                      <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                                        <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Next Auto-Debit</div>
                                        <div className="text-xs font-bold text-slate-800 mt-0.5 flex items-center gap-1">
                                          <Calendar className="w-3 h-3 text-indigo-500 shrink-0" />
                                          <span>
                                            {autoPayInfo.nextDebitDate
                                              ? new Date(autoPayInfo.nextDebitDate).toLocaleString('en-IN', {
                                                  day: '2-digit',
                                                  month: 'short',
                                                  year: 'numeric',
                                                  hour: '2-digit',
                                                  minute: '2-digit',
                                                })
                                              : 'On Plan Expiry'}
                                          </span>
                                        </div>
                                      </div>
                                    </div>

                                    {autoPayInfo.isIntroAutoPayPlan && (
                                      <p className="text-[11px] text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 leading-relaxed">
                                        ✅ <strong>1-Day Intro → 30-Day Monthly AutoPay:</strong> Pehla auto-debit (~25.5 ghante / 1 din baad, NPCI 24h PDN complete hote hi) <strong>₹1</strong> deduct hoga aur aapka <strong>30 Days (Monthly)</strong> plan automatically active ho jayega!
                                      </p>
                                    )}

                                    {current?.durationType === 'MINUTES' && (autoPayInfo.status === 'ACTIVE' || autoPayInfo.canSetup) && (
                                      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 leading-relaxed">
                                        ⚠️ <strong>Razorpay / NPCI UPI AutoPay Rule:</strong> Live UPI AutoPay minimum cycle <strong>7 Days (Weekly)</strong> hota hai aur har debit se 24 ghante pehle Pre-Debit Notification (PDN) jaata hai. 5-min test plan par sirf ₹1 mandate verify hota hai — 5 min me auto-debit nahi hota; plan 5 min baad expire hone par Renew Now karein.
                                      </p>
                                    )}

                                    {autoPayInfo.status !== 'ACTIVE' && autoPayInfo.status !== 'PAYMENT_FAILED' && (
                                      <label className="flex items-start gap-2.5 cursor-pointer select-none bg-white rounded-xl p-2.5 border border-indigo-200 hover:border-indigo-400 transition-colors">
                                        <input
                                          type="checkbox"
                                          checked={autoPayConsent}
                                          onChange={(e) => setAutoPayConsent(e.target.checked)}
                                          className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 shrink-0 cursor-pointer"
                                        />
                                        <span className="text-[11px] font-semibold text-slate-700 leading-snug">
                                          Main confirm karta/karti hoon ki har renewal par mere UPI account se exact{' '}
                                          <strong className="text-indigo-700">
                                            ₹{Number(autoPayInfo.targetAmount ?? 0).toLocaleString('en-IN')}
                                          </strong>{' '}
                                          ({autoPayInfo.targetCycle || 'per cycle'}) automatically debit honge jab tak main AutoPay cancel na karun.
                                        </span>
                                      </label>
                                    )}
                                  </div>
                                )}
                              </div>

                              {isCancelledAtCycleEnd && !isGracePeriod && !isExpired && current?.endDate && (
                                <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl flex items-start gap-2.5 text-xs">
                                  <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                  <div>
                                    <span className="font-bold block">Auto-Renewal Cancelled (Access Active Until Cycle End)</span>
                                    <span className="text-[11px] text-amber-800">
                                      Your paid subscription remains active until{' '}
                                      <strong>{new Date(current.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong>. No further auto-debits will be charged.
                                    </span>
                                  </div>
                                </div>
                              )}

                              {isGracePeriod && graceDaysTotal > 0 && (
                                <div className="p-4 bg-amber-50 border border-amber-300 text-amber-950 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                                  <div className="flex items-start gap-3">
                                    <div className="w-9 h-9 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                                      <AlertCircle className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <h4 className="text-xs font-black text-amber-950">
                                        Grace Period Active — Read-Only Access
                                      </h4>
                                      <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                                        Your subscription expired. Grace Period: <strong>{graceDaysRemaining} of {graceDaysTotal} days left</strong>{graceEndDate ? ` (Ends on ${new Date(graceEndDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })})` : ''}. Existing bills &amp; CSV export stay accessible, while creating new bills or products is paused. Your data is safely preserved (90+ days retention).
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <Link
                                      to="/invoices"
                                      className="px-3 py-2 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold rounded-xl"
                                    >
                                      Export CSV
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => document.getElementById('available-plans')?.scrollIntoView({ behavior: 'smooth' })}
                                      className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black rounded-xl cursor-pointer"
                                    >
                                      Renew Now
                                    </button>
                                  </div>
                                </div>
                              )}

                              {isExpired && (
                                <div className="p-5 bg-gradient-to-br from-rose-50 to-orange-50 border border-rose-200 text-rose-900 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                                  <div className="flex items-start gap-3">
                                    <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                                      <Lock className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <h4 className="text-sm font-black text-rose-950">
                                        {graceDaysTotal > 0
                                          ? 'Subscription & Grace Period Expired — Renewal Required'
                                          : 'Subscription Expired — Renewal Required'}
                                      </h4>
                                      <p className="text-[11px] text-rose-800 mt-0.5 leading-relaxed">
                                        Billing access is paused, and all your existing store data remains safely preserved for at least 90 days. Renew below to restore full POS & staff access, and enable UPI AutoPay after activation for uninterrupted renewals.
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => document.getElementById('available-plans')?.scrollIntoView({ behavior: 'smooth' })}
                                      className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-xl shadow-sm cursor-pointer"
                                    >
                                      Renew Now
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* 2. AVAILABLE PLANS GRID */}
                              <div id="available-plans" className="space-y-3 scroll-mt-6">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-1">
                                  <div>
                                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
                                      Available Plans ({plans.length})
                                    </h3>
                                    <p className="text-[11px] text-slate-500 font-medium">
                                      Secure UPI, QR, Google Pay, PhonePe, Cards & NetBanking via Razorpay
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg shrink-0">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    <span>Razorpay Verified</span>
                                  </div>
                                </div>

                                {plans.length === 0 ? (
                                  <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 text-xs text-slate-400">
                                    No subscription plans available currently. Please contact Super Admin.
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                                    {plans.map((p) => {
                                      const isCurrent = current?.planId === (p.id || p._id);
                                      const isActivating = activatingId === (p.id || p._id);
                                      const isFree = p.price === 0 || p.planType === 'FREE_TRIAL';

                                      return (
                                        <div
                                          key={p.id || p._id}
                                          className={`bg-white rounded-3xl p-4 sm:p-5 border transition-all flex flex-col justify-between ${isCurrent
                                              ? 'border-emerald-500 shadow-md ring-2 ring-emerald-500/20'
                                              : 'border-slate-200/80 shadow-xs hover:border-slate-300'
                                            }`}
                                        >
                                          <div>
                                            <div className="flex items-start justify-between gap-3">
                                              <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                  <h4 className="font-black text-sm text-slate-900">{p.name}</h4>
                                                  {isCurrent && (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                                      Current
                                                    </span>
                                                  )}
                                                  {p.isPopular && (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                                                      Popular
                                                    </span>
                                                  )}
                                                </div>
                                                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                                                  {p.description || 'Full POS & Billing Access'}
                                                </p>
                                              </div>

                                              <div className="text-right shrink-0">
                                                <span className="text-xl sm:text-2xl font-black text-slate-950 block">
                                                  {isFree ? 'Free' : `₹${p.price}`}
                                                </span>
                                                <span className="text-[10px] font-bold text-slate-400 uppercase">
                                                  {p.durationType === 'MINUTES'
                                                    ? `${p.durationValue || 1} Min`
                                                    : p.durationType}
                                                </span>
                                              </div>
                                            </div>

                                            {/* Features List */}
                                            <div className="mt-3.5 pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-700">
                                              <div className="flex items-start gap-2">
                                                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                                <span className="leading-snug">Unlimited Invoices & Thermal Printing</span>
                                              </div>
                                              <div className="flex items-start gap-2">
                                                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                                <span className="leading-snug">Instant UPI / QR / SMS Receipt Sharing</span>
                                              </div>
                                              <div className="flex items-start gap-2">
                                                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                                <span className="leading-snug">Unlimited Products, Categories & Barcode Scanning</span>
                                              </div>
                                              <div className="flex items-start gap-2">
                                                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                                <span className="leading-snug">
                                                  {p.maxUsers > 0
                                                    ? `Up to ${p.maxUsers} Cashier Staff Logins`
                                                    : 'Unlimited Cashier Staff Logins (Multi-counter)'}
                                                </span>
                                              </div>
                                            </div>
                                          </div>

                                          {/* Action Section with 7-Day Window Rule */}
                                          <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                                            {isFree ? (
                                              hasEverHadPlan ? (
                                                <div className="w-full py-3 bg-slate-100 text-slate-400 text-xs font-bold rounded-2xl flex items-center justify-center gap-1.5 border border-slate-200/80">
                                                  <Lock className="w-3.5 h-3.5" />
                                                  <span>Trial Already Used</span>
                                                </div>
                                              ) : (
                                                <button
                                                  type="button"
                                                  disabled={isActivating}
                                                  onClick={() => handleActivatePlan(p)}
                                                  className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-95 text-white text-xs font-black rounded-2xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
                                                >
                                                  <Zap className="w-4 h-4 fill-white" />
                                                  <span>Activate Free Trial</span>
                                                </button>
                                              )
                                            ) : (
                                              <>
                                                <button
                                                  type="button"
                                                  disabled={isActivating}
                                                  onClick={() => handleActivatePlan(p)}
                                                  className={`w-full py-3 text-white text-xs font-black rounded-2xl shadow-md active:scale-95 flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer ${isCurrent
                                                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-600/20'
                                                      : 'bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 shadow-indigo-600/20'
                                                    }`}
                                                >
                                                  {isActivating ? (
                                                    <span>Processing with Razorpay...</span>
                                                  ) : (
                                                    <>
                                                      <Zap className="w-4 h-4 fill-white" />
                                                      <span>
                                                        {isCurrent
                                                          ? `Renew / Add Days (₹${p.price})`
                                                          : isTrial
                                                            ? `Upgrade to Plan (₹${p.price})`
                                                            : `Switch to Plan (₹${p.price})`}
                                                      </span>
                                                    </>
                                                  )}
                                                </button>

                                                <p className="text-[10px] text-center text-slate-400 font-medium flex items-center justify-center gap-1">
                                                  <CreditCard className="w-3 h-3 text-emerald-600" />
                                                  <span>{isCurrent ? '⚡ Days stacked: Remaining din waste nahi honge' : 'Instant Activation via UPI / Cards'}</span>
                                                </p>
                                              </>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>

                              {/* 2.5. ADD-ON RECHARGE BOOSTER PACKS */}
                              <div id="booster-packs" className="space-y-3 pt-2">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-1">
                                  <div>
                                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                                      <Sparkles className="w-4 h-4 text-indigo-600" />
                                      <span>SMS & WhatsApp Booster Packs</span>
                                    </h3>
                                    <p className="text-[11px] text-slate-500 font-medium">
                                      Top-up extra message credits instantly via Razorpay UPI or Cards
                                    </p>
                                  </div>

                                  {/* Filter Tabs */}
                                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start sm:self-auto">
                                    <button
                                      type="button"
                                      onClick={() => setBoosterTab('ALL')}
                                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${boosterTab === 'ALL' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                                        }`}
                                    >
                                      All ({addOnPacks.length})
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setBoosterTab('SMS')}
                                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${boosterTab === 'SMS' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600'
                                        }`}
                                    >
                                      SMS
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setBoosterTab('WHATSAPP')}
                                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${boosterTab === 'WHATSAPP' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-slate-600'
                                        }`}
                                    >
                                      WhatsApp
                                    </button>
                                  </div>
                                </div>

                                {filteredBoosterPacks.length === 0 ? (
                                  <div className="bg-white rounded-3xl p-6 text-center border border-slate-200 text-xs text-slate-400">
                                    No booster packs available right now. Contact Super Admin to create packs.
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                    {filteredBoosterPacks.map((pack) => {
                                      const isRecharging = rechargingId === (pack.id || pack._id);
                                      const isSMS = pack.type === 'SMS';
                                      const isPackServicePaused = isSMS
                                        ? quotas.isSmsGloballyEnabled === false
                                        : quotas.isWhatsAppGloballyEnabled === false;

                                      return (
                                        <div
                                          key={pack.id || pack._id}
                                          className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-xs flex flex-col justify-between hover:border-slate-300 relative overflow-hidden"
                                        >
                                          {pack.isPopular && (
                                            <div className="absolute top-0 right-0 bg-amber-500 text-white text-[9px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-bl-xl">
                                              Popular
                                            </div>
                                          )}

                                          <div className="space-y-3">
                                            <div className="flex items-center gap-2.5">
                                              <div
                                                className={`p-2.5 rounded-xl ${isSMS ? 'bg-indigo-50 text-indigo-600' : 'bg-emerald-50 text-emerald-600'
                                                  }`}
                                              >
                                                {isSMS ? <Smartphone className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
                                              </div>
                                              <div>
                                                <div className="flex items-center gap-1.5">
                                                  <span
                                                    className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${isSMS ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'
                                                      }`}
                                                  >
                                                    {pack.type} Booster
                                                  </span>
                                                  <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                                    ♾️ Never Expires
                                                  </span>
                                                </div>
                                                <h4 className="font-black text-sm text-slate-900 mt-0.5">{pack.title}</h4>
                                              </div>
                                            </div>

                                            <div className="p-3 bg-slate-50 rounded-2xl flex items-baseline justify-between">
                                              <div>
                                                <span className="text-xl font-black text-slate-950 font-mono">+{pack.credits}</span>
                                                <span className="text-xs font-bold text-slate-500 ml-1">Credits</span>
                                              </div>
                                              <div className="text-right">
                                                <span className="text-lg font-black text-slate-950 font-mono">₹{pack.price}</span>
                                              </div>
                                            </div>

                                            {pack.description && (
                                              <p className="text-[11px] text-slate-500 leading-relaxed">{pack.description}</p>
                                            )}
                                          </div>

                                          <div className="mt-4 pt-3 border-t border-slate-100">
                                            <button
                                              type="button"
                                              disabled={isRecharging || isPackServicePaused}
                                              onClick={() => handleRechargePack(pack)}
                                              className={`w-full py-2.5 text-xs font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 ${isPackServicePaused
                                                  ? 'bg-amber-100 text-amber-800 border border-amber-300 opacity-70 cursor-not-allowed'
                                                  : isSMS
                                                    ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white shadow-indigo-600/20 active:scale-95 cursor-pointer disabled:opacity-50'
                                                    : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-emerald-600/20 active:scale-95 cursor-pointer disabled:opacity-50'
                                                }`}
                                            >
                                              <Zap className="w-3.5 h-3.5 fill-current" />
                                              <span>
                                                {isPackServicePaused
                                                  ? '⚠️ Service Temp Band Hai'
                                                  : isRecharging
                                                    ? 'Opening Razorpay...'
                                                    : `Recharge Pack (₹${pack.price})`}
                                              </span>
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>

                              {/* 2.8. RECHARGE HISTORY */}
                              {rechargeHistory.length > 0 && (
                                <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-2.5">
                                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 pb-1 border-b border-slate-100">
                                    Booster Pack Recharge History
                                  </h3>
                                  <div className="space-y-2 divide-y divide-slate-100">
                                    {rechargeHistory.map((r) => (
                                      <div key={r.id} className="pt-2 flex items-center justify-between text-xs">
                                        <div>
                                          <span className="font-bold text-slate-800 block">{r.packTitle}</span>
                                          <span className="text-[10px] text-slate-400">
                                            {new Date(r.createdAt).toLocaleString('en-IN')}
                                          </span>
                                        </div>
                                        <div className="text-right">
                                          <span className="font-black text-slate-900 block">₹{r.amountPaid}</span>
                                          <span className="text-[10px] text-emerald-700 font-bold">
                                            +{r.creditsAdded} {r.type}
                                          </span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* 3. SUBSCRIPTION & RECEIPT HISTORY */}
                              {history.length > 0 && (
                                <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3">
                                  <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                                      License & Payment History
                                    </h3>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        try {
                                          const r = await api.post('/admin/subscription/reconcile');
                                          toastSuccess(r.data?.message || 'Synced with Razorpay');
                                          fetchSubscription();
                                        } catch (err) {
                                          toastError(err.response?.data?.error || 'Sync failed');
                                        }
                                      }}
                                      className="text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-200 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <RefreshCw className="w-3 h-3" />
                                      <span>Sync Status</span>
                                    </button>
                                  </div>
                                  <div className="space-y-2 divide-y divide-slate-100">
                                    {paymentRecords
                                      .filter((pr) => pr.status === 'FAILED')
                                      .map((fp) => (
                                        <div key={`fail_${fp.id}`} className="pt-2 flex items-center justify-between gap-2 text-xs">
                                          <div className="min-w-0">
                                            <span className="font-bold text-rose-800 block">
                                              {fp.planName || 'AutoPay Renewal'} (Debit Failed)
                                            </span>
                                            <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                              <span className="text-[10px] text-slate-500">
                                                {new Date(fp.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                              </span>
                                              {fp.notes && (
                                                <span className="text-[10px] text-rose-700 truncate max-w-xs">{fp.notes}</span>
                                              )}
                                            </div>
                                          </div>
                                          <div className="text-right shrink-0">
                                            <span className="font-black text-rose-700 block">₹{fp.amount}</span>
                                            <span className="text-[10px] text-rose-700 uppercase font-bold">
                                              FAILED • {fp.paymentMethod || 'UPI'}
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                    {history.map((h) => {
                                      const matchedPay = paymentRecords.find(
                                        (pr) =>
                                          pr.status === 'SUCCESS' &&
                                          ((pr.subscriptionId && String(pr.subscriptionId) === String(h.id)) ||
                                            (h.transactionRef && pr.razorpayPaymentId === h.transactionRef))
                                      );
                                      return (
                                        <div key={h.id} className="pt-2 flex items-center justify-between gap-2 text-xs">
                                          <div className="min-w-0">
                                            <span className="font-bold text-slate-800 block">{h.planName}</span>
                                            <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                              <span className="text-[10px] text-slate-400">
                                                {new Date(h.startDate).toLocaleDateString('en-IN')} -{' '}
                                                {new Date(h.endDate).toLocaleDateString('en-IN')}
                                              </span>
                                              {h.transactionRef && (
                                                <span className="text-[9px] font-mono text-emerald-700 bg-emerald-50 px-1 rounded">
                                                  Ref: {h.transactionRef}
                                                </span>
                                              )}
                                              {(matchedPay?.invoiceNumber || h.gstInvoiceNumber) && (
                                                <span className="text-[9px] font-mono text-indigo-700 bg-indigo-50 px-1 rounded">
                                                  Receipt: {matchedPay?.invoiceNumber || h.gstInvoiceNumber}
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-2 shrink-0">
                                            {matchedPay?.id && Number(h.amountPaid) > 0 && (
                                              <button
                                                type="button"
                                                onClick={async () => {
                                                  try {
                                                    const pdfRes = await api.get(`/admin/subscription/invoice/${matchedPay.id}/pdf`, { responseType: 'blob' });
                                                    const url = window.URL.createObjectURL(new Blob([pdfRes.data], { type: 'application/pdf' }));
                                                    const link = document.createElement('a');
                                                    link.href = url;
                                                    link.setAttribute('download', `${matchedPay.invoiceNumber || `Receipt-${matchedPay.id}`}.pdf`);
                                                    document.body.appendChild(link);
                                                    link.click();
                                                    link.remove();
                                                    window.URL.revokeObjectURL(url);
                                                  } catch (err) {
                                                    toastError('Failed to download receipt PDF');
                                                  }
                                                }}
                                                className="px-2 py-1 text-[10px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                                title="Download Payment Receipt PDF"
                                              >
                                                <Download className="w-3 h-3 text-emerald-600" />
                                                <span>Receipt PDF</span>
                                              </button>
                                            )}
                                            <div className="text-right">
                                              <span className="font-black text-slate-900 block">
                                                {h.amountPaid === 0 ? 'Free' : `₹${h.amountPaid}`}
                                              </span>
                                              <span className="text-[10px] text-emerald-700 uppercase font-bold">
                                                {h.status} • {h.paymentMethod}
                                              </span>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </>
        )}
                          </div>
                        </AppLayout>
                        );
}
