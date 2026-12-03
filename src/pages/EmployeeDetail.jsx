import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import {
  Mail,
  Phone,
  Briefcase,
  Calendar,
  Edit2,
  Ban,
  CheckCircle2,
  Trash2,
  Receipt,
  TrendingUp,
  AlertTriangle,
  History,
  IndianRupee,
} from 'lucide-react';
import api from '../services/api';
import { confirmDialog, toastSuccess, toastError } from '../utils/alerts';
import { ProfileSkeleton } from '../components/Skeletons';

export default function EmployeeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const fetchEmployee = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/admin/employees/${id}`);
      if (res.data?.success && res.data.data) {
        setEmployee(res.data.data);
      } else {
        setError('Employee not found');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load employee details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchEmployee();
  }, [fetchEmployee]);

  const handleToggleStatus = async () => {
    if (!employee) return;
    const isSuspended = employee.status === 'SUSPENDED';
    const newStatus = isSuspended ? 'ACTIVE' : 'SUSPENDED';

    const confirmed = await confirmDialog({
      title: isSuspended ? 'Activate Employee?' : 'Suspend Employee?',
      text: isSuspended
        ? `Allow "${employee.name}" to log in and bill customers again?`
        : `Temporarily block "${employee.name}" from logging into the store?`,
      confirmButtonText: isSuspended ? 'Yes, Activate' : 'Yes, Suspend',
      isDangerous: !isSuspended,
    });
    if (!confirmed) return;

    setActionBusy(true);
    try {
      await api.put(`/admin/employees/${id}`, { status: newStatus });
      toastSuccess(`Employee status updated to ${newStatus}`);
      await fetchEmployee();
    } catch (err) {
      toastError(err.response?.data?.error || 'Failed to update status');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSoftDelete = async () => {
    if (!employee) return;
    const confirmed = await confirmDialog({
      title: 'Delete Employee?',
      text: `"${employee.name}" will be removed from your active staff list and won't be able to log in. All past bills & sales history remain safely preserved.`,
      confirmButtonText: 'Yes, Delete Employee',
      isDangerous: true,
    });
    if (!confirmed) return;

    setActionBusy(true);
    try {
      await api.delete(`/admin/employees/${id}`);
      toastSuccess('Employee deleted successfully');
      navigate('/employees', { replace: true });
    } catch (err) {
      toastError(err.response?.data?.error || 'Failed to delete employee');
      setActionBusy(false);
    }
  };

  const isSuspended = employee?.status === 'SUSPENDED';
  const stats = employee?.stats || {};
  const recentInvoices = employee?.recentInvoices || [];

  return (
    <AppLayout
      title={employee?.name || 'Employee Profile'}
      subtitle={employee ? `${employee.designation || 'Cashier'} • Staff Details` : 'Loading staff profile...'}
      backTo="/employees"
      hideBottomNav={true}
      actionButton={
        employee ? (
          <Link
            to={`/employees/${id}/edit`}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-sm"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Edit</span>
          </Link>
        ) : null
      }
    >
      <div className="max-w-2xl mx-auto space-y-4 pb-8">
        {loading ? (
          <ProfileSkeleton />
        ) : error || !employee ? (
          <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 shadow-sm space-y-3">
            <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
            <h3 className="text-sm font-black text-slate-900">{error || 'Employee not found'}</h3>
            <Link
              to="/employees"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl"
            >
              Back to Staff List
            </Link>
          </div>
        ) : (
          <>
            {/* 1. Employee Header & Contact Info Card */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white flex items-center justify-center font-black text-xl shadow-md shadow-emerald-500/20 shrink-0">
                    {employee.name?.charAt(0)?.toUpperCase() || 'E'}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-black text-slate-900 leading-tight break-words">
                      {employee.name}
                    </h2>
                    <div className="flex items-center gap-2 flex-wrap mt-1">
                      <span className="text-xs font-bold text-indigo-600 inline-flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5" />
                        {employee.designation || 'Cashier'}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                          isSuspended
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {employee.status}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Login Email</span>
                    <span className="font-semibold text-slate-800 truncate block">{employee.email}</span>
                  </div>
                </div>

                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Phone Number</span>
                    <span className="font-mono font-bold text-slate-800 block">
                      {employee.phone || 'Not added'}
                    </span>
                  </div>
                </div>

                {employee.createdAt && (
                  <div className="sm:col-span-2 p-2.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Joined Store</span>
                      <span className="font-semibold text-slate-700">
                        {new Date(employee.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Edit & Suspend Actions */}
              <div className="pt-2 flex items-center gap-2.5">
                <Link
                  to={`/employees/${id}/edit`}
                  className="flex-1 py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit Details</span>
                </Link>

                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleToggleStatus}
                  className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 ${
                    isSuspended
                      ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                  }`}
                >
                  {isSuspended ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Activate Staff</span>
                    </>
                  ) : (
                    <>
                      <Ban className="w-3.5 h-3.5" />
                      <span>Suspend Staff</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* 2. Staff Billing Performance Metrics */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>Staff Billing Performance</span>
                </h3>
                <span className="text-[10px] font-bold text-slate-400">Personal Counter</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 bg-emerald-50/60 border border-emerald-100 rounded-2xl">
                  <span className="text-[10px] font-black uppercase text-emerald-800 block">Today's Sales</span>
                  <span className="text-lg font-black font-mono text-slate-950 block mt-0.5">
                    ₹{(stats.todaySales || 0).toLocaleString('en-IN')}
                  </span>
                  <span className="text-[10px] text-slate-500 font-semibold">
                    {stats.todayBills || 0} bills today
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200/70 rounded-2xl">
                  <span className="text-[10px] font-black uppercase text-slate-500 block">Yesterday's Sales</span>
                  <span className="text-lg font-black font-mono text-slate-900 block mt-0.5">
                    ₹{(stats.yesterdaySales || 0).toLocaleString('en-IN')}
                  </span>
                  <span className="text-[10px] text-slate-500 font-semibold">
                    {stats.yesterdayBills || 0} bills yesterday
                  </span>
                </div>

                <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-2xl">
                  <span className="text-[10px] font-black uppercase text-indigo-800 block">Total Sales Billed</span>
                  <span className="text-lg font-black font-mono text-slate-950 block mt-0.5">
                    ₹{(stats.totalSales || 0).toLocaleString('en-IN')}
                  </span>
                  <span className="text-[10px] text-slate-500 font-semibold">
                    {stats.totalBills || 0} total bills
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200/70 rounded-2xl">
                  <span className="text-[10px] font-black uppercase text-slate-500 block">Avg Bill Value</span>
                  <span className="text-lg font-black font-mono text-slate-900 block mt-0.5 flex items-center gap-0.5">
                    <IndianRupee className="w-4 h-4 text-slate-600" />
                    {(stats.avgBill || 0).toLocaleString('en-IN')}
                  </span>
                  <span className="text-[10px] text-slate-500 font-semibold">Per customer</span>
                </div>
              </div>
            </div>

            {/* 3. Recent Bills Created by Employee */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-emerald-600" />
                  <span>Recent Bills Created</span>
                </h3>
                <span className="text-[10px] font-bold text-slate-400">Latest {recentInvoices.length}</span>
              </div>

              {recentInvoices.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-1.5" />
                  No bills generated by {employee.name} yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentInvoices.map((inv) => (
                    <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          #{inv.invoiceNumber} • {inv.customerName}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {inv.paymentMode} • {inv.itemCount} {inv.itemCount === 1 ? 'item' : 'items'} •{' '}
                          {new Date(inv.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                      <span className="text-xs font-black font-mono text-slate-900 shrink-0">
                        ₹{Number(inv.grandTotal || 0).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Danger Zone: Soft Delete Employee */}
            <div className="bg-rose-50/70 rounded-3xl p-5 border border-rose-200/90 space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="p-2 bg-rose-100 text-rose-700 rounded-xl shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-rose-950">
                    Remove Staff Account
                  </h3>
                  <p className="text-[11px] text-rose-800/90 mt-1 leading-relaxed">
                    Deleting this staff member disables their login and frees up their plan quota slot. All past invoices and sales records billed by them stay safely preserved.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={actionBusy}
                onClick={handleSoftDelete}
                className="w-full py-3 bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white rounded-2xl text-xs font-black flex items-center justify-center gap-2 shadow-sm shadow-rose-600/20 transition-all disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{actionBusy ? 'Removing...' : 'Delete Employee'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
