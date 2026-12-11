import React, { useState, useEffect } from 'react';
import AppLayout from '../components/AppLayout';
import {
  CreditCard,
  Banknote,
  QrCode,
  Tag,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileText,
  Landmark,
  BookOpen,
  Smartphone,
} from 'lucide-react';
import api, { readApiCache } from '../services/api';
import { confirmDialog } from '../utils/alerts';
import { PaymentModesSkeleton } from '../components/Skeletons';

const ICON_MAP = {
  Banknote,
  QrCode,
  CreditCard,
  Tag,
  BookOpen,
  Smartphone,
  Landmark,
  FileText,
};

const ALL_SUGGESTIONS = [
  { name: 'Cash', code: 'CASH', icon: 'Banknote', color: 'text-emerald-600', description: 'Cash payment at counter' },
  { name: 'UPI', code: 'UPI', icon: 'QrCode', color: 'text-purple-600', description: 'Google Pay, PhonePe, Paytm QR' },
  { name: 'Card', code: 'CARD', icon: 'CreditCard', color: 'text-blue-600', description: 'Credit / Debit card payment' },
  { name: 'Credit (Khata / Udhar)', code: 'CREDIT', icon: 'BookOpen', color: 'text-amber-600', description: 'Customer store credit book' },
  { name: 'Paytm / PhonePe Direct', code: 'PAYTM', icon: 'Smartphone', color: 'text-cyan-600', description: 'Direct mobile wallet' },
  { name: 'Bank Transfer / NEFT', code: 'BANK_TRANSFER', icon: 'Landmark', color: 'text-indigo-600', description: 'Direct bank account transfer' },
  { name: 'Cheque', code: 'CHEQUE', icon: 'FileText', color: 'text-slate-600', description: 'Bank cheque payment' },
  { name: 'Food / Shopping Voucher', code: 'VOUCHER', icon: 'Tag', color: 'text-rose-600', description: 'Sodexo or store vouchers' },
];

export default function PaymentModes() {
  const initialModes = readApiCache('/admin/payment-modes');
  const initialBill = readApiCache('/admin/bill-settings');
  const [loading, setLoading] = useState(() => !initialModes?.data);
  const [paymentModes, setPaymentModes] = useState(() => initialModes?.data || []);
  const [upiId, setUpiId] = useState(() => initialBill?.data?.upiId || '');
  const [savingUpi, setSavingUpi] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadPaymentData = async () => {
    if (paymentModes.length === 0) setLoading(true);
    try {
      const [modesRes, billRes] = await Promise.all([
        api.get('/admin/payment-modes'),
        api.get('/admin/bill-settings'),
      ]);
      if (modesRes.data?.success) {
        setPaymentModes(modesRes.data.data || []);
      }
      if (billRes.data?.data?.upiId) {
        setUpiId(billRes.data.data.upiId);
      }
    } catch (err) {
      console.error('Failed to load payment modes:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveUpi = async (e) => {
    if (e) e.preventDefault();
    setSavingUpi(true);
    try {
      const res = await api.put('/admin/bill-settings', {
        upiId: upiId.toLowerCase().trim(),
      });
      if (res.data?.success) {
        showSuccess('Store UPI ID updated successfully for receipts & QR!');
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to update UPI ID');
    } finally {
      setSavingUpi(false);
    }
  };

  useEffect(() => {
    loadPaymentData();
  }, []);

  const showSuccess = (msg) => {
    setSuccessMsg(msg);
    setErrorMsg('');
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const showError = (msg) => {
    setErrorMsg(msg);
    setSuccessMsg('');
    setTimeout(() => setErrorMsg(''), 4000);
  };

  const handleAddSuggestion = async (sugg) => {
    try {
      const res = await api.post('/admin/payment-modes', {
        name: sugg.name,
        code: sugg.code,
        icon: sugg.icon,
        color: sugg.color,
        description: sugg.description,
      });
      if (res.data?.success) {
        setPaymentModes((prev) => [...prev, res.data.data]);
        showSuccess(`Payment mode "${sugg.name}" added successfully!`);
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to add payment mode');
    }
  };

  const handleToggleMode = async (id) => {
    try {
      const res = await api.put(`/admin/payment-modes/${id}/toggle`);
      if (res.data?.success) {
        setPaymentModes((prev) =>
          prev.map((m) => (m.id === id || m._id === id ? res.data.data : m))
        );
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to toggle mode');
    }
  };

  const handleDeleteMode = async (id, name) => {
    const confirmed = await confirmDialog({
      title: `Delete "${name}"?`,
      text: 'This payment mode will be removed from POS checkout.',
      isDangerous: true,
    });
    if (!confirmed) return;

    try {
      const res = await api.delete(`/admin/payment-modes/${id}`);
      if (res.data?.success) {
        setPaymentModes((prev) => prev.filter((m) => m.id !== id && m._id !== id));
        showSuccess(`Payment mode "${name}" removed`);
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to delete payment mode');
    }
  };

  // Dynamically filter suggestions: Any mode already created in the store is hidden from suggestions!
  const configuredCodes = new Set(paymentModes.map((m) => (m.code || '').toUpperCase()));
  const configuredNames = new Set(paymentModes.map((m) => (m.name || '').toUpperCase().trim()));

  const availableSuggestions = ALL_SUGGESTIONS.filter((s) => {
    const codeMatch = configuredCodes.has(s.code.toUpperCase());
    const nameMatch =
      configuredNames.has(s.name.toUpperCase().trim()) ||
      (s.code === 'UPI' && Array.from(configuredNames).some((n) => n.includes('UPI')));
    return !codeMatch && !nameMatch;
  });

  return (
    <AppLayout
      title="Store Payment Modes"
      subtitle="POS Checkout Payment Methods"
      backTo="/profile"
    >
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Status Alerts */}
        {successMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-2xl flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold rounded-2xl flex items-center gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loading ? (
          <PaymentModesSkeleton />
        ) : (
          <>
            {/* 1. STORE UPI ID FOR DYNAMIC QR */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
                    Store UPI ID for Dynamic QR
                  </h4>
                  <p className="text-[10px] text-slate-400">
                    Printed on thermal receipt so customers can scan with GPay / PhonePe / Paytm
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveUpi} className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value.toLowerCase().trim())}
                  placeholder="e.g. apexmart@upi / 9876543210@paytm"
                  className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-purple-500 focus:bg-white transition-all"
                />
                <button
                  type="submit"
                  disabled={savingUpi}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-xs font-bold shadow-xs disabled:opacity-50 transition-all shrink-0"
                >
                  {savingUpi ? 'Saving...' : 'Save UPI'}
                </button>
              </form>
            </div>

            {/* 2. Quick Add Suggestions (1-Click) */}
            {availableSuggestions.length > 0 && (
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
                Quick Add Suggestions (1-Click)
              </h4>
              <p className="text-[10px] text-slate-400">
                Tap any mode below to instantly enable it for your store:
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {availableSuggestions.map((sugg) => (
                <button
                  key={sugg.code}
                  type="button"
                  onClick={() => handleAddSuggestion(sugg)}
                  className="px-3.5 py-2 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 border border-slate-200 text-slate-700 hover:text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{sugg.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 2. Active Store Payment Modes List */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
              Active Store Modes ({paymentModes.length})
            </h4>
            <span className="text-[10px] text-slate-400 font-medium">Used at POS Checkout</span>
          </div>

          {paymentModes.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No payment modes configured. Tap suggestions above to add modes.
            </div>
          ) : (
            <div className="space-y-2">
              {paymentModes.map((mode) => {
                const Icon = ICON_MAP[mode.icon] || CreditCard;
                return (
                  <div
                    key={mode.id || mode._id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition-all ${mode.isActive
                      ? 'bg-white border-slate-200 shadow-2xs'
                      : 'bg-slate-50 border-slate-200/50 opacity-60'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${mode.isActive
                          ? 'bg-emerald-50 text-emerald-600'
                          : 'bg-slate-200 text-slate-500'
                          }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-black text-slate-900 truncate">
                            {mode.name}
                          </p>
                          {mode.isDefault && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 font-mono">
                          Code: {mode.code}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleMode(mode.id || mode._id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${mode.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-200 text-slate-600'
                          }`}
                      >
                        {mode.isActive ? 'Active' : 'Disabled'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMode(mode.id || mode._id, mode.name)}
                        className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-all"
                        title="Delete payment mode"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        </>
        )}
      </div>
    </AppLayout>
  );
}
