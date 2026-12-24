import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import {
  Receipt,
  Search,
  Printer,
  X,
  Plus,
  Download,
  User,
  Copy,
  MessageSquare,
  MessageCircle,
  Send,
} from 'lucide-react';
import api, { getPublicWebOrigin, readApiCache } from '../services/api';
import { downloadInvoicePdf } from '../utils/pdfGenerator';
import { printThermalReceipt } from '../utils/thermalPrint';
import { InvoicesSkeleton } from '../components/Skeletons';
import ReceiptSignatureBlock from '../components/ReceiptSignatureBlock';

export default function Invoices() {
  const currentUser = JSON.parse(localStorage.getItem('client_admin_user') || '{}');
  const isStaff = currentUser?.role === 'STAFF';
  const initialInv = readApiCache('/admin/invoices', { page: 1, limit: 15 });
  const [invoices, setInvoices] = useState(() => initialInv?.data || []);
  const [loading, setLoading] = useState(() => !initialInv?.data);
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState(
    () => initialInv?.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 }
  );
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const fetchInvoices = async () => {
    if (invoices.length === 0 && !search.trim()) setLoading(true);
    try {
      const res = await api.get('/admin/invoices', {
        params: { page: pagination.page, limit: pagination.limit, search: search.trim() },
      });
      if (res.data?.success) {
        setInvoices(res.data.data || []);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const firstLoadRef = useRef(true);
  useEffect(() => {
    if (firstLoadRef.current) {
      firstLoadRef.current = false;
      fetchInvoices();
      return;
    }
    const timer = setTimeout(fetchInvoices, search.trim() ? 200 : 0);
    return () => clearTimeout(timer);
  }, [pagination.page, search]);

  const [copiedId, setCopiedId] = useState(null);
  const [quotas, setQuotas] = useState(null);
  const [sendingMethod, setSendingMethod] = useState(''); // 'SMS' | 'WHATSAPP' | ''
  const [sharePhone, setSharePhone] = useState('');
  const [showPhonePromptFor, setShowPhonePromptFor] = useState(''); // 'SMS' | 'WHATSAPP' | ''
  const [shareFeedback, setShareFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  const openInvoicePreview = (inv) => {
    setSelectedInvoice(inv);
    setSharePhone(inv.customerPhone || '');
    setShowPhonePromptFor('');
    setShareFeedback(null);
    if (!quotas) {
      api
        .get('/admin/stats')
        .then((res) => {
          if (res.data?.data?.quotas) {
            setQuotas(res.data.data.quotas);
          }
        })
        .catch(() => {});
    }
  };

  const handlePrint = () => {
    printThermalReceipt('invoice-printable-receipt');
  };

  const getPublicBillUrl = (inv) => {
    const shop = inv?.shopSlug || currentUser?.tenant?.slug || 'store';
    if (!inv?.slug) return '';
    return `${getPublicWebOrigin()}/${shop}/${inv.slug}`;
  };

  const handleCopyBillLink = (inv) => {
    const url = getPublicBillUrl(inv);
    if (!url) return;
    navigator.clipboard?.writeText(url);
    setCopiedId(inv.id || inv._id);
    setShareFeedback({ type: 'success', text: 'Bill link copied to clipboard!' });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSendReceipt = async (method, phoneOverride) => {
    if (!selectedInvoice) return;
    const invId = selectedInvoice.id || selectedInvoice._id;
    const targetPhone = (phoneOverride ?? sharePhone ?? selectedInvoice.customerPhone ?? '').replace(/\D/g, '');

    if (targetPhone.length < 10) {
      setShowPhonePromptFor(method);
      setShareFeedback({ type: 'error', text: `Enter 10-digit customer mobile number for ${method}` });
      return;
    }

    setSendingMethod(method);
    setShareFeedback(null);
    try {
      const res = await api.post(`/admin/invoices/${invId}/send-receipt`, {
        method,
        phone: targetPhone,
        clientOrigin: getPublicWebOrigin(),
      });

      if (res.data?.success) {
        setShowPhonePromptFor('');
        setShareFeedback({
          type: 'success',
          text: res.data.message || `${method} bill sent successfully!`,
        });
        if (method === 'WHATSAPP' && res.data.whatsappUrl) {
          window.open(res.data.whatsappUrl, '_blank', 'noopener,noreferrer');
        }
      }
    } catch (err) {
      setShareFeedback({
        type: 'error',
        text: err.response?.data?.error || err.message || `Failed to send via ${method}`,
      });
    } finally {
      setSendingMethod('');
    }
  };

  return (
    <AppLayout
      title={isStaff ? 'My Past Bills' : 'Past Bills & Invoices'}
      subtitle={isStaff ? `${pagination.total} bills created by you` : `${pagination.total} sales receipts`}
      backTo="/"
    >
      <div className="space-y-3.5">
        {/* Search & CSV Export (Available even in Grace Period) */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search invoice number, customer name, mobile..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-500 shadow-sm"
            />
          </div>
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await api.get('/admin/invoices/export/csv', { responseType: 'blob' });
                const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
                const link = document.createElement('a');
                link.href = url;
                link.setAttribute('download', `invoices_export_${new Date().toISOString().slice(0, 10)}.csv`);
                document.body.appendChild(link);
                link.click();
                link.remove();
                window.URL.revokeObjectURL(url);
              } catch (err) {
                console.error('CSV export failed:', err);
              }
            }}
            className="px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-2xl shadow-sm flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* List */}
        {loading ? (
          <InvoicesSkeleton />
        ) : invoices.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/80 shadow-sm space-y-3">
            <Receipt className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">No invoices generated yet</h3>
            <p className="text-xs text-slate-500">
              Start billing customers to generate printable thermal receipts.
            </p>
            <Link
              to="/billing"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl"
            >
              <span>Create First Bill</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {invoices.map((inv) => (
              <div
                key={inv.id || inv._id}
                onClick={() => openInvoicePreview(inv)}
                className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer select-none space-y-2.5"
              >
                {/* 1. Header: Invoice Number, Mode & Grand Total */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <Receipt className="w-4 h-4" />
                    </div>
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="font-mono text-xs font-black text-slate-900 tracking-tight">
                        #{inv.invoiceNumber}
                      </span>
                      <span
                        className={`text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider ${inv.paymentMode === 'CASH'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                          : inv.paymentMode === 'UPI'
                            ? 'bg-purple-50 text-purple-700 border border-purple-200/60'
                            : inv.paymentMode === 'CARD'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200/60'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                      >
                        {inv.paymentMode}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono text-sm sm:text-base font-black text-slate-900 tracking-tight">
                      ₹{inv.grandTotal?.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* 2. Customer & Date Row */}
                <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-100">
                  <div className="min-w-0 truncate pr-2">
                    <span className="font-bold text-slate-800">
                      {inv.customerName || 'Walk-in Customer'}
                    </span>
                    {inv.customerPhone && (
                      <span className="text-[11px] text-slate-400 font-mono ml-1.5">
                        ({inv.customerPhone})
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium shrink-0">
                    {new Date(inv.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    • {inv.items?.length || 0} {inv.items?.length === 1 ? 'item' : 'items'}
                  </div>
                </div>

                {/* 3. Footer: Employee Name & Action Buttons */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-dashed border-slate-100">
                  <div className="flex items-center gap-1.5 text-xs text-slate-700 min-w-0 truncate">
                    <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="font-bold text-slate-800 truncate">
                      {inv.billedBy?.name || 'Ved Prakash'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        downloadInvoicePdf(inv);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-indigo-700 font-bold bg-indigo-50 hover:bg-indigo-100 active:scale-95 px-2.5 py-1 rounded-lg border border-indigo-200/50 transition-all"
                      title="Download PDF Invoice"
                    >
                      <Download className="w-3 h-3" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openInvoicePreview(inv);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-bold bg-emerald-50 hover:bg-emerald-100 active:scale-95 px-2.5 py-1 rounded-lg border border-emerald-200/50 transition-all"
                      title="Print Thermal Receipt"
                    >
                      <Printer className="w-3 h-3" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* REPRINT / PREVIEW MODAL */}
        {selectedInvoice && (
          <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
            <div className="bg-white rounded-3xl w-full max-w-sm max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">

              {/* Clean Modal Header */}
              <div className="px-4 py-3 bg-white border-b border-slate-100 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Receipt className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-900 leading-tight">
                      Invoice #{selectedInvoice.invoiceNumber}
                    </h4>
                    <p className="text-[10px] text-slate-400 font-medium">Thermal Receipt Preview</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedInvoice(null)}
                  className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Printable Receipt Paper */}
              <div
                id="invoice-printable-receipt"
                className="flex-1 p-4 sm:p-5 overflow-y-auto font-mono text-[11px] text-slate-900 space-y-3 print-receipt-area bg-white"
              >
                <div className="text-center space-y-1 pb-3 border-b border-dashed border-slate-400">
                  <p className="font-extrabold text-xs uppercase tracking-wide text-slate-500">
                    {selectedInvoice.billSnapshot?.headerTitle || 'TAX INVOICE'}
                  </p>
                  <h2 className="font-black text-base uppercase leading-tight text-slate-950">
                    {selectedInvoice.billSnapshot?.businessName || 'BILLING STORE'}
                  </h2>
                  {selectedInvoice.billSnapshot?.tagline &&
                    !selectedInvoice.billSnapshot?.tagline.toLowerCase().includes('retail billing') && (
                      <p className="text-[10px] text-slate-600 italic">
                        {selectedInvoice.billSnapshot?.tagline}
                      </p>
                    )}
                  {selectedInvoice.billSnapshot?.showAddress && selectedInvoice.billSnapshot?.address && (
                    <p className="text-[10px] text-slate-600 leading-tight">
                      {selectedInvoice.billSnapshot?.address}
                    </p>
                  )}
                  {selectedInvoice.billSnapshot?.showPhone && selectedInvoice.billSnapshot?.phone && (
                    <p className="text-[10px] text-slate-800 font-bold">
                      Ph: {selectedInvoice.billSnapshot?.phone}
                    </p>
                  )}
                  {selectedInvoice.billSnapshot?.showGstin && selectedInvoice.billSnapshot?.gstin && (
                    <p className="text-[10px] text-slate-800 font-bold">
                      GSTIN: {selectedInvoice.billSnapshot?.gstin}
                    </p>
                  )}
                </div>

                <div className="flex justify-between text-[10px] py-1 border-b border-dashed border-slate-300">
                  <div className="space-y-0.5">
                    <p className="font-bold">Bill: #{selectedInvoice.invoiceNumber}</p>
                    <p>Customer: {selectedInvoice.customerName}</p>
                    {selectedInvoice.customerPhone && <p>Ph: {selectedInvoice.customerPhone}</p>}
                  </div>
                  <div className="text-right space-y-0.5">
                    <p>Date: {new Date(selectedInvoice.createdAt).toLocaleDateString('en-IN')}</p>
                    <p>Time: {new Date(selectedInvoice.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
                    <p className="font-bold text-emerald-700">{selectedInvoice.paymentMode} (PAID)</p>
                  </div>
                </div>

                <div className="space-y-1.5 py-2 border-b border-dashed border-slate-400 text-[10px]">
                  <div className="flex justify-between font-bold border-b border-slate-200 pb-1">
                    <span>Item</span>
                    <span>Qty × Rate</span>
                    <span className="text-right">Amount</span>
                  </div>
                  {selectedInvoice.items?.map((it, i) => (
                    <div key={i} className="flex justify-between">
                      <span className="truncate max-w-[130px] font-medium">{it.title}</span>
                      <span>{it.quantity} × ₹{it.price}</span>
                      <span className="font-bold text-right">₹{it.total.toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1 text-right text-[10px]">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Subtotal:</span>
                    <span>₹{selectedInvoice.subtotal?.toFixed(2)}</span>
                  </div>
                  {selectedInvoice.discount > 0 && (
                    <div className="flex justify-between text-rose-600 font-bold">
                      <span>Discount:</span>
                      <span>- ₹{selectedInvoice.discount?.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs font-black text-slate-950 pt-1.5 border-t border-slate-800">
                    <span>TOTAL AMOUNT:</span>
                    <span>₹{selectedInvoice.grandTotal?.toFixed(2)}</span>
                  </div>
                </div>

                <div className="text-center pt-3 border-t border-dashed border-slate-400 space-y-2">
                  {selectedInvoice.billSnapshot?.upiId && (
                    <p className="text-[10px] bg-slate-100 p-1 rounded font-bold">
                      UPI: {selectedInvoice.billSnapshot?.upiId}
                    </p>
                  )}
                  {selectedInvoice.billSnapshot?.footerMessage && (
                    <p className="font-bold text-[10px] text-slate-950">
                      {selectedInvoice.billSnapshot?.footerMessage}
                    </p>
                  )}
                  {selectedInvoice.billSnapshot?.termsAndConditions && (
                    <div className="text-[8.5px] text-slate-500 whitespace-pre-line text-left border-t border-dotted border-slate-300 pt-1">
                      <span className="font-bold block uppercase text-slate-700">Terms & Conditions:</span>
                      {selectedInvoice.billSnapshot?.termsAndConditions}
                    </div>
                  )}
                  <ReceiptSignatureBlock snapshot={selectedInvoice.billSnapshot} />
                </div>
              </div>

              {/* Share Actions Bar (No raw link displayed: Copy, SMS & WhatsApp if enabled by Super Admin) */}
              {selectedInvoice.slug && (
                <div className="px-3.5 py-2.5 bg-emerald-50/70 border-t border-emerald-100 space-y-2 shrink-0">
                  {shareFeedback && (
                    <div
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold ${
                        shareFeedback.type === 'success'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {shareFeedback.text}
                    </div>
                  )}

                  {showPhonePromptFor && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="tel"
                        maxLength={10}
                        value={sharePhone}
                        onChange={(e) => setSharePhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="Enter 10-digit mobile..."
                        className="flex-1 px-2.5 py-1.5 bg-white border border-emerald-200 rounded-lg text-[11px] font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        disabled={Boolean(sendingMethod)}
                        onClick={() => handleSendReceipt(showPhonePromptFor, sharePhone)}
                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <Send className="w-3 h-3" />
                        <span>Send</span>
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyBillLink(selectedInvoice)}
                      className="flex-1 py-2 px-2.5 bg-white border border-emerald-200 rounded-xl text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 inline-flex items-center justify-center gap-1.5 shadow-2xs transition-all"
                      title="Copy Bill Link"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedId === (selectedInvoice.id || selectedInvoice._id) ? 'Copied!' : 'Copy'}</span>
                    </button>

                    {quotas?.isSmsGloballyEnabled !== false && (
                      <button
                        type="button"
                        disabled={Boolean(sendingMethod)}
                        onClick={() => handleSendReceipt('SMS')}
                        className="flex-1 py-2 px-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-all disabled:opacity-50"
                        title="Send via SMS"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{sendingMethod === 'SMS' ? 'Sending...' : 'SMS'}</span>
                      </button>
                    )}

                    {quotas?.isWhatsAppGloballyEnabled !== false && (
                      <button
                        type="button"
                        disabled={Boolean(sendingMethod)}
                        onClick={() => handleSendReceipt('WHATSAPP')}
                        className="flex-1 py-2 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-all disabled:opacity-50"
                        title="Send via WhatsApp"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{sendingMethod === 'WHATSAPP' ? 'Opening...' : 'WhatsApp'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Clean Footer Buttons */}
              <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
                  className="h-10 px-4 bg-white border border-slate-200 hover:bg-slate-100 active:scale-95 text-slate-700 text-xs font-bold rounded-xl inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-all"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => downloadInvoicePdf(selectedInvoice, 'invoice-printable-receipt')}
                  className="flex-1 h-10 px-3 bg-indigo-50 hover:bg-indigo-100 active:scale-95 text-indigo-700 border border-indigo-200/80 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex-1 h-10 px-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-2 shadow-md shadow-emerald-600/25 whitespace-nowrap transition-all"
                >
                  <Printer className="w-3.5 h-3.5 shrink-0" />
                  <span>Print Bill</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
