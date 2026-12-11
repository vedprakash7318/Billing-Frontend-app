import React, { useState, useEffect } from 'react';
import AppLayout from '../components/AppLayout';
import { BillSettingsSkeleton } from '../components/Skeletons';
import {
  Save,
  Printer,
  Sparkles,
  Store,
  FileText,
} from 'lucide-react';
import api, { readApiCache } from '../services/api';
import { toastSuccess, toastError } from '../utils/alerts';
import { printThermalReceipt } from '../utils/thermalPrint';
import SignatureUploader from '../components/SignatureUploader';
import ReceiptSignatureBlock from '../components/ReceiptSignatureBlock';

export default function BillSettings() {
  const cachedBill = readApiCache('/admin/bill-settings')?.data;
  const [loading, setLoading] = useState(() => !cachedBill);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('HEADER'); // 'HEADER' | 'FOOTER' | 'PREVIEW'

  const [settings, setSettings] = useState(() => ({
    headerTitle: 'TAX INVOICE',
    businessName: '',
    tagline: '',
    address: '',
    phone: '',
    email: '',
    gstin: '',
    showGstin: true,
    showPhone: true,
    showAddress: true,
    footerMessage: 'Thank You for Shopping With Us! Visit Again 🙏',
    termsAndConditions: '1. Goods once sold cannot be returned without bill.\n2. Warranty as per manufacturer terms.\n3. Subject to local jurisdiction.',
    upiId: '',
    authorizedSignatoryText: 'Authorized Signatory',
    showSignatory: true,
    signatureUrl: '',
    showSignatureImage: true,
    paperSize: 'THERMAL_80MM',
    ...(cachedBill || {}),
  }));

  const fetchSettings = async () => {
    try {
      const setRes = await api.get('/admin/bill-settings');
      if (setRes.data?.data) {
        const loaded = setRes.data.data;
        if (loaded.tagline && loaded.tagline.toLowerCase().includes('retail billing')) {
          loaded.tagline = '';
        }
        setSettings((prev) => ({ ...prev, ...loaded }));
      }
    } catch (err) {
      console.error('Error fetching settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/admin/bill-settings', settings);
      if (res.data?.success) {
        toastSuccess('Bill Header & Footer settings saved successfully!');
      }
    } catch (err) {
      toastError(err.response?.data?.error || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      title="Receipt Header & Footer"
      subtitle="Customize Thermal Invoice Branding & Terms"
      backTo="/profile"
      actionButton={
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-sm disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Save'}</span>
        </button>
      }
    >
      <div className="max-w-3xl mx-auto space-y-4">
        {/* Navigation Tabs (Header | Footer | Preview) */}
        <div className="grid grid-cols-3 gap-1 bg-slate-200/70 p-1 rounded-2xl text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('HEADER')}
            className={`py-2 rounded-xl transition-all ${activeTab === 'HEADER'
              ? 'bg-white text-slate-900 shadow-sm font-black'
              : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            Header
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('FOOTER')}
            className={`py-2 rounded-xl transition-all ${activeTab === 'FOOTER'
              ? 'bg-white text-slate-900 shadow-sm font-black'
              : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            Footer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('PREVIEW')}
            className={`py-2 rounded-xl transition-all ${activeTab === 'PREVIEW'
              ? 'bg-white text-slate-900 shadow-sm font-black'
              : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            Preview
          </button>
        </div>

        {loading ? (
          <BillSettingsSkeleton />
        ) : (
          <div>
            {/* TAB 1: HEADER SETTINGS */}
            {activeTab === 'HEADER' && (
              <form onSubmit={handleSave} className="space-y-4">
                <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-4">
                  <div className="pb-3 border-b border-slate-100 flex items-center gap-2">
                    <Store className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                      Receipt Header Configuration
                    </h3>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Receipt Header Title</label>
                    <input
                      type="text"
                      value={settings.headerTitle}
                      onChange={(e) => setSettings({ ...settings, headerTitle: e.target.value })}
                      placeholder="TAX INVOICE / RETAIL INVOICE"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Business / Store Name</label>
                      <input
                        type="text"
                        value={settings.businessName}
                        onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                        placeholder="Apex Mega Mart"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Tagline / Motto</label>
                      <input
                        type="text"
                        value={settings.tagline}
                        onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                        placeholder="Best Quality Groceries & Household Needs"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Store Address (Printed on Receipt)</label>
                    <textarea
                      rows={2}
                      value={settings.address}
                      onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                      placeholder="Shop 101, Central Market, MG Road, Mumbai"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Contact Phone</label>
                      <input
                        type="text"
                        value={settings.phone}
                        onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                        placeholder="+91 9876543210"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Store GSTIN</label>
                      <input
                        type="text"
                        value={settings.gstin}
                        onChange={(e) => setSettings({ ...settings, gstin: e.target.value.toUpperCase() })}
                        placeholder="27AABCT3518Q1ZY"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium text-slate-900 uppercase focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {/* Print Visibility Toggles */}
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <span className="text-[11px] font-bold text-slate-500 block uppercase">Show on Print:</span>
                    <div className="flex flex-wrap gap-4 text-xs font-bold text-slate-700">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.showAddress}
                          onChange={(e) => setSettings({ ...settings, showAddress: e.target.checked })}
                          className="rounded text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>Print Address</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.showPhone}
                          onChange={(e) => setSettings({ ...settings, showPhone: e.target.checked })}
                          className="rounded text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>Print Phone</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.showGstin}
                          onChange={(e) => setSettings({ ...settings, showGstin: e.target.checked })}
                          className="rounded text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>Print GSTIN</span>
                      </label>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Header Configuration'}</span>
                </button>
              </form>
            )}

            {/* TAB 2: FOOTER SETTINGS */}
            {activeTab === 'FOOTER' && (
              <form onSubmit={handleSave} className="space-y-4">
                <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-4">
                  <div className="pb-3 border-b border-slate-100 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                      Receipt Footer Configuration
                    </h3>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Thank You / Footer Note</label>
                    <input
                      type="text"
                      value={settings.footerMessage}
                      onChange={(e) => setSettings({ ...settings, footerMessage: e.target.value })}
                      placeholder="Thank You for Shopping With Us! Visit Again 🙏"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Terms & Conditions</label>
                    <textarea
                      rows={3}
                      value={settings.termsAndConditions}
                      onChange={(e) => setSettings({ ...settings, termsAndConditions: e.target.value })}
                      placeholder="1. Goods once sold cannot be returned without bill."
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Authorized Signatory Label</label>
                    <input
                      type="text"
                      value={settings.authorizedSignatoryText}
                      onChange={(e) => setSettings({ ...settings, authorizedSignatoryText: e.target.value })}
                      placeholder="Authorized Signatory"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-500"
                    />
                    <label className="flex items-center gap-2 mt-2 text-[11px] font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.showSignatory !== false}
                        onChange={(e) => setSettings({ ...settings, showSignatory: e.target.checked })}
                        className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>Show Signatory Block on Printed & Digital Bills</span>
                    </label>
                  </div>

                  {/* Optional Signature Auto-Detect & Upload */}
                  <SignatureUploader
                    settings={settings}
                    onUpdated={(next) => setSettings((prev) => ({ ...prev, ...next }))}
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Footer Configuration'}</span>
                </button>
              </form>
            )}

            {/* TAB 3: LIVE PREVIEW */}
            {activeTab === 'PREVIEW' && (
              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-3">
                <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                    Thermal Print Preview (80mm)
                  </h3>
                  <button
                    type="button"
                    onClick={() => printThermalReceipt('bill-settings-preview-receipt')}
                    className="h-9 px-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>Print Test</span>
                  </button>
                </div>

                {/* Receipt Mock */}
                <div
                  id="bill-settings-preview-receipt"
                  className="max-w-xs mx-auto p-4 bg-white border border-slate-300 rounded-2xl font-mono text-[11px] text-slate-900 space-y-3 shadow-xs print-receipt-area"
                >
                  <div className="text-center space-y-1 pb-3 border-b border-dashed border-slate-400">
                    <p className="font-extrabold text-xs uppercase tracking-wide">{settings.headerTitle}</p>
                    <h2 className="font-black text-sm uppercase">{settings.businessName || 'YOUR STORE NAME'}</h2>
                    {settings.tagline && !settings.tagline.toLowerCase().includes('retail billing') && (
                      <p className="text-[10px] text-slate-600 italic">{settings.tagline}</p>
                    )}
                    {settings.showAddress && settings.address && (
                      <p className="text-[10px] text-slate-600 leading-tight">{settings.address}</p>
                    )}
                    {settings.showPhone && settings.phone && (
                      <p className="text-[10px] text-slate-800 font-bold">Ph: {settings.phone}</p>
                    )}
                    {settings.showGstin && settings.gstin && (
                      <p className="text-[10px] text-slate-800 font-bold">GSTIN: {settings.gstin}</p>
                    )}
                  </div>

                  <div className="flex justify-between text-[10px] py-1 border-b border-dashed border-slate-300">
                    <div>
                      <p className="font-bold">Bill: INV-SAMPLE-101</p>
                      <p>Customer: Walk-in Customer</p>
                    </div>
                    <div className="text-right">
                      <p>{new Date().toLocaleDateString('en-IN')}</p>
                      <p className="font-bold text-emerald-700">CASH (PAID)</p>
                    </div>
                  </div>

                  <div className="space-y-1 py-1 border-b border-dashed border-slate-400 text-[10px]">
                    <div className="flex justify-between">
                      <span>1. Cadbury Silk 60g</span>
                      <span>1 x ₹85</span>
                      <span>₹85.00</span>
                    </div>
                    <div className="flex justify-between">
                      <span>2. Amul Butter 100g</span>
                      <span>2 x ₹56</span>
                      <span>₹112.00</span>
                    </div>
                  </div>

                  <div className="space-y-1 text-right text-[10px]">
                    <div className="flex justify-between font-black text-xs pt-1 border-t border-slate-800">
                      <span>TOTAL AMOUNT:</span>
                      <span>₹197.00</span>
                    </div>
                  </div>

                  <div className="text-center pt-2 border-t border-dashed border-slate-400 space-y-1.5">
                    {settings.upiId && (
                      <p className="text-[10px] bg-slate-100 p-1 rounded font-bold">Pay via UPI: {settings.upiId}</p>
                    )}
                    {settings.footerMessage && (
                      <p className="font-bold text-[10px] text-slate-900">{settings.footerMessage}</p>
                    )}
                    {settings.termsAndConditions && (
                      <p className="text-[8.5px] text-slate-500 whitespace-pre-line text-left border-t border-dotted border-slate-300 pt-1">
                        {settings.termsAndConditions}
                      </p>
                    )}
                    <ReceiptSignatureBlock snapshot={settings} />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
