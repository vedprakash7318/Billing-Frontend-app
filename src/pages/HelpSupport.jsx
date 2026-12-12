import React, { useState, useEffect, useCallback, useRef } from 'react';
import AppLayout from '../components/AppLayout';
import {
  MessageCircle,
  Phone,
  Mail,
  ExternalLink,
  ChevronRight,
  Headphones,
  Ticket,
  Plus,
  Send,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  ShieldCheck,
} from 'lucide-react';
import api, { readApiCache } from '../services/api';
import { SkeletonBox } from '../components/Skeletons';

const LEGACY_CATEGORY_LABELS = {
  BILLING_POS: 'Billing & POS',
  PRINTER_HARDWARE: 'Thermal Printer / Bluetooth',
  SUBSCRIPTION_PAYMENT: 'Subscription & Payment',
  SMS_WHATSAPP: 'SMS & WhatsApp Receipts',
  ACCOUNT_ACCESS: 'Login & Account Access',
  BUG_ISSUE: 'App Bug / Error',
  OTHER: 'Other Issue',
};

const STATUS_BADGE = {
  OPEN: 'bg-amber-50 text-amber-800 border-amber-200',
  IN_PROGRESS: 'bg-sky-50 text-sky-800 border-sky-200',
  RESOLVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CLOSED: 'bg-slate-100 text-slate-600 border-slate-200',
};

function formatCategoryLabel(val) {
  return LEGACY_CATEGORY_LABELS[val] || val || 'Other Issue';
}

export default function HelpSupport() {
  const user = JSON.parse(localStorage.getItem('client_admin_user') || '{}');
  const isStaff = user?.role === 'STAFF';
  const storeName = user?.tenant?.businessName || user?.name || 'My Store';

  const initialTickets = readApiCache('/admin/tickets', { status: 'ALL' });
  const initialTicketCats = readApiCache('/admin/tickets/categories');
  const [activeTab, setActiveTab] = useState('tickets'); // 'tickets' | 'new' | 'contact'
  const [tickets, setTickets] = useState(() => initialTickets?.data || []);
  const [loading, setLoading] = useState(() => !initialTickets?.data);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Dynamic problem categories + Support team contact details from Super Admin
  const [dynamicCategories, setDynamicCategories] = useState(() => initialTicketCats?.data || []);
  const [supportContact, setSupportContact] = useState(
    () =>
      initialTicketCats?.supportContact || {
        whatsappNumber: '',
        callNumber: '',
        email: 'support@billingpos.com',
      }
  );
  const [category, setCategory] = useState(() => initialTicketCats?.data?.[0]?.label || '');
  const [customCategory, setCustomCategory] = useState('');

  // New Ticket Form
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState(null); // { type: 'success' | 'error', text: string }

  const fetchCategories = useCallback(async () => {
    try {
      const res = await api.get('/admin/tickets/categories');
      if (res.data?.success && Array.isArray(res.data.data)) {
        const list = res.data.data;
        setDynamicCategories(list);
        if (res.data.supportContact) {
          setSupportContact(res.data.supportContact);
        }
        if (list.length > 0) {
          setCategory((prev) => prev || list[0].label);
        } else {
          setCategory('Other Issue');
        }
      }
    } catch {
      setDynamicCategories([
        { id: 'default-1', label: 'Billing & POS' },
        { id: 'default-2', label: 'Other Issue' },
      ]);
      setCategory((prev) => prev || 'Billing & POS');
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const fetchTickets = useCallback(async () => {
    if (tickets.length === 0 && !search.trim() && statusFilter === 'ALL') setLoading(true);
    try {
      const res = await api.get('/admin/tickets', {
        params: {
          status: statusFilter,
          search: search.trim(),
        },
      });
      if (res.data?.success) {
        setTickets(res.data.data || []);
      }
    } catch (err) {
      console.error('Failed to load support tickets:', err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  const firstLoadRef = useRef(true);
  useEffect(() => {
    if (firstLoadRef.current) {
      firstLoadRef.current = false;
      fetchTickets();
      return;
    }
    const timer = setTimeout(fetchTickets, search.trim() ? 200 : 0);
    return () => clearTimeout(timer);
  }, [fetchTickets, search]);

  const isOtherCategory =
    category.toLowerCase().includes('other') || category === '__CUSTOM__';

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setFormMsg(null);

    if (!subject.trim()) {
      setFormMsg({ type: 'error', text: 'Please enter a short subject for your problem.' });
      return;
    }
    if (!description.trim()) {
      setFormMsg({ type: 'error', text: 'Please describe your issue in detail.' });
      return;
    }

    const finalCategory =
      isOtherCategory && customCategory.trim()
        ? customCategory.trim()
        : category === '__CUSTOM__'
        ? 'Other Issue'
        : category || 'Other Issue';

    setSubmitting(true);
    try {
      const res = await api.post('/admin/tickets', {
        category: finalCategory,
        subject: subject.trim(),
        description: description.trim(),
      });
      if (res.data?.success) {
        setFormMsg({
          type: 'success',
          text: `Support Token ${res.data.data?.ticketNumber} generated! Super Admin will review and update resolution notes here.`,
        });
        setSubject('');
        setDescription('');
        setCustomCategory('');
        setActiveTab('tickets');
        fetchTickets();
      }
    } catch (err) {
      setFormMsg({
        type: 'error',
        text: err.response?.data?.error || err.message || 'Failed to submit support ticket',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout
      title="Help & Support"
      subtitle="Support Tokens & Assistance"
      backTo="/profile"
      actionButton={
        activeTab !== 'new' ? (
          <button
            type="button"
            onClick={() => {
              setFormMsg(null);
              setActiveTab('new');
            }}
            className="h-9 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>New Token</span>
          </button>
        ) : null
      }
    >
      <div className="max-w-2xl mx-auto space-y-4 pb-12">
        {/* Top Banner */}
        <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-slate-950 text-white rounded-3xl p-5 shadow-xl relative overflow-hidden border border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
              <Headphones className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black text-white">Support Desk & Tokens</h2>
              <p className="text-xs text-indigo-200/90 mt-0.5 truncate">
                {storeName} • Raise a token & track resolutions
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Pills */}
        <div className="bg-white rounded-2xl p-1.5 border border-slate-200/80 shadow-xs flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px] sm:text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('tickets')}
            className={`flex-1 shrink-0 h-10 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
              activeTab === 'tickets'
                ? 'bg-slate-900 text-white font-black shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Ticket className="w-3.5 h-3.5 shrink-0" />
            <span>My Tickets</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFormMsg(null);
              setActiveTab('new');
            }}
            className={`flex-1 shrink-0 h-10 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
              activeTab === 'new'
                ? 'bg-emerald-600 text-white font-black shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Raise Token</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('contact')}
            className={`flex-1 shrink-0 h-10 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
              activeTab === 'contact'
                ? 'bg-slate-900 text-white font-black shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Phone className="w-3.5 h-3.5 shrink-0" />
            <span>Contact & FAQ</span>
          </button>
        </div>

        {/* Global Form Status Banner */}
        {formMsg && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-start gap-2.5 ${
              formMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {formMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <span>{formMsg.text}</span>
          </div>
        )}

        {/* ==================== TAB 1: RAISE NEW TICKET FORM ==================== */}
        {activeTab === 'new' && (
          <form
            onSubmit={handleCreateTicket}
            className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <Ticket className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                  Raise a Support Token
                </h3>
                <p className="text-[10px] text-slate-500">
                  Your issue goes directly to Super Admin support team
                </p>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                Problem Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-11 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
              >
                {dynamicCategories.map((c) => (
                  <option key={c.id || c.label} value={c.label}>
                    {c.label}
                  </option>
                ))}
                {!dynamicCategories.some((c) => c.label.toLowerCase().includes('other')) && (
                  <option value="__CUSTOM__">Other (Custom)</option>
                )}
              </select>
            </div>

            {isOtherCategory && (
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                  Custom Problem Category (Optional)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g. Barcode Label Printing, GST Invoice..."
                  className="w-full h-11 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                Subject / Problem Title *
              </label>
              <input
                type="text"
                required
                maxLength={180}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Bluetooth thermal printer alignment issue"
                className="w-full h-11 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                Describe Your Issue *
              </label>
              <textarea
                rows={4}
                required
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain the issue in detail so our support team can resolve it quickly..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white resize-none"
              />
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('tickets')}
                className="h-11 px-5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 h-11 px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 disabled:opacity-50 whitespace-nowrap transition-all"
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>{submitting ? 'Submitting...' : 'Submit Token'}</span>
              </button>
            </div>
          </form>
        )}

        {/* ==================== TAB 2: MY SUPPORT TICKETS & RESOLUTIONS ==================== */}
        {activeTab === 'tickets' && (
          <div className="space-y-3">
            {/* Search & Status Filter */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by token (#TKT-...), subject, note..."
                className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-500 shadow-xs"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {[
                { value: 'ALL', label: 'All Tickets' },
                { value: 'OPEN', label: 'Open' },
                { value: 'IN_PROGRESS', label: 'In Progress' },
                { value: 'RESOLVED', label: 'Resolved' },
                { value: 'CLOSED', label: 'Closed' },
              ].map((st) => (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => setStatusFilter(st.value)}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                    statusFilter === st.value
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Ticket Cards List */}
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="bg-white rounded-2xl p-4 border border-slate-200/80 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <SkeletonBox className="h-4 w-24" />
                      <SkeletonBox className="h-5 w-16 rounded-full" />
                    </div>
                    <SkeletonBox className="h-4 w-3/4" />
                    <SkeletonBox className="h-12 w-full rounded-xl" />
                  </div>
                ))}
              </div>
            ) : tickets.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center border border-slate-200/80 shadow-xs space-y-3">
                <Ticket className="w-11 h-11 text-slate-300 mx-auto" />
                <h3 className="text-sm font-bold text-slate-800">No support tokens yet</h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Facing an issue with billing, printer, or account? Raise a token and track Super Admin's resolution right here.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('new')}
                  className="h-10 px-5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Raise First Token</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {tickets.map((t) => (
                  <div
                    key={t.id || t._id}
                    className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[11px] font-black text-indigo-700 bg-indigo-50 border border-indigo-200/70 px-2 py-0.5 rounded-lg">
                          {t.ticketNumber}
                        </span>
                        <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md font-semibold">
                          {formatCategoryLabel(t.category)}
                        </span>
                      </div>

                      <span
                        className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                          STATUS_BADGE[t.status] || STATUS_BADGE.OPEN
                        }`}
                      >
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div>
                      <h4 className="text-xs font-black text-slate-900 leading-snug">{t.subject}</h4>
                      <p className="text-[11px] text-slate-600 mt-1 whitespace-pre-line leading-relaxed">
                        {t.description}
                      </p>
                    </div>

                    {/* Super Admin Resolution Note (Shown directly on user/admin panel!) */}
                    {t.resolutionNote && t.resolutionNote.trim() ? (
                      <div className="p-3 bg-emerald-50/90 border border-emerald-200 rounded-xl space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Support Resolution Note</span>
                          </span>
                          {t.resolvedAt && (
                            <span className="text-emerald-700 font-medium">
                              {new Date(t.resolvedAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-emerald-950 whitespace-pre-line leading-relaxed">
                          {t.resolutionNote}
                        </p>
                        {t.resolvedByName && (
                          <p className="text-[10px] text-emerald-700 font-medium">
                            Resolved by: {t.resolvedByName}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl flex items-center gap-1.5 text-[10px] text-slate-500 font-medium">
                        <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>
                          {t.status === 'IN_PROGRESS'
                            ? 'Super Admin team is reviewing your token.'
                            : 'Awaiting response from Super Admin support team.'}
                        </span>
                      </div>
                    )}

                    <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                      <span>
                        Raised by:{' '}
                        <strong className="text-slate-600">
                          {t.creatorName} ({t.creatorRole === 'STAFF' ? t.creatorDesignation || 'Staff' : 'Admin'})
                        </strong>
                      </span>
                      <span>
                        {new Date(t.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: DIRECT CONTACT & FAQS ==================== */}
        {activeTab === 'contact' && (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 pb-1 border-b border-slate-100">
                Contact Support
              </h3>

              {(() => {
                const rawWa = String(supportContact?.whatsappNumber || '').replace(/\D/g, '');
                const waNumber = rawWa ? (rawWa.length === 10 ? `91${rawWa}` : rawWa) : '';
                const callNumber = (supportContact?.callNumber || '').trim();
                const supportEmail = (supportContact?.email || 'support@billingpos.com').trim();

                return (
                  <>
                    {waNumber ? (
                      <a
                        href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                          `Hello Support, Store "${storeName}" ko Billing POS me help chahiye.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                            <MessageCircle className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900">WhatsApp Live Chat</p>
                            <p className="text-[11px] text-slate-600 font-mono">
                              +{waNumber} • Instant team support
                            </p>
                          </div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-emerald-700 shrink-0" />
                      </a>
                    ) : (
                      <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 text-slate-500 border border-slate-200">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <MessageCircle className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-700">WhatsApp Live Chat</p>
                            <p className="text-[11px] text-slate-400">
                              Raise a support token above or contact Super Admin
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {callNumber ? (
                      <a
                        href={`tel:${callNumber.replace(/\s+/g, '')}`}
                        className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200 transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                            <Phone className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900">Phone Support</p>
                            <p className="text-[11px] text-slate-600 font-mono">{callNumber}</p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </a>
                    ) : null}

                    {supportEmail && (
                      <a
                        href={`mailto:${supportEmail}`}
                        className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200 transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                            <Mail className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900">Email Support</p>
                            <p className="text-[11px] text-slate-500">{supportEmail}</p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </a>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 pb-1 border-b border-slate-100">
                Frequently Asked Questions
              </h3>

              <div className="space-y-2.5 text-xs">
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <h4 className="font-bold text-slate-900">How do I print receipts on a Bluetooth thermal printer?</h4>
                  <p className="text-slate-500 text-[11px] mt-1">
                    Tap "Print" after saving a bill. Your connected 58mm or 80mm Bluetooth thermal printer dialog opens with clean receipt formatting.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <h4 className="font-bold text-slate-900">How does barcode scanning work?</h4>
                  <p className="text-slate-500 text-[11px] mt-1">
                    Tap the "Scan" camera button on the POS screen or Product form to auto-detect product barcodes instantly.
                  </p>
                </div>

                {!isStaff && (
                  <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                    <h4 className="font-bold text-slate-900">When can I renew my subscription plan?</h4>
                    <p className="text-slate-500 text-[11px] mt-1">
                      You can renew or switch your subscription plan anytime. Any remaining days on your active plan automatically stack onto your new plan.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
