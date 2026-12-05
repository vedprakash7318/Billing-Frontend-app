import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  ArrowRight,
  AlertCircle,
  ShoppingCart,
  TrendingUp,
  Settings,
  Check,
  Code2,
  X,
  ShieldCheck,
} from 'lucide-react';
import api from '../services/api';
import { toastSuccess } from '../utils/alerts';

const REMEMBER_EMAIL_KEY = 'billing_remembered_email';

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForgotModal, setShowForgotModal] = useState(false);

  // Restore remembered email & redirect if already authenticated
  useEffect(() => {
    const token = localStorage.getItem('client_admin_token');
    if (token) {
      navigate('/', { replace: true });
      return;
    }
    const savedEmail = localStorage.getItem(REMEMBER_EMAIL_KEY);
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const cleanEmail = email.trim();
      const res = await api.post('/auth/admin/login', { email: cleanEmail, password });
      if (res.data?.success) {
        if (rememberMe && cleanEmail) {
          localStorage.setItem(REMEMBER_EMAIL_KEY, cleanEmail);
        } else {
          localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
        localStorage.setItem('client_admin_token', res.data.token);
        localStorage.setItem('client_admin_user', JSON.stringify(res.data.user));
        toastSuccess(`Welcome back, ${res.data.user.name || 'Store Admin'}!`);
        navigate('/');
      } else {
        throw new Error(res.data?.error || 'Login failed');
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Invalid login credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-slate-100 via-blue-50/40 to-slate-100 flex items-stretch sm:items-center justify-center sm:p-5">
      {/* Main App Shell */}
      <div className="w-full max-w-[430px] min-h-[100dvh] sm:min-h-0 bg-[#f6f9ff] sm:rounded-[34px] flex flex-col justify-between relative overflow-hidden shadow-2xl shadow-slate-900/15 sm:border sm:border-white">
        {/* ==================== TOP ROYAL NAVY HERO ==================== */}
        <div className="relative bg-gradient-to-br from-[#071b49] via-[#0c2d73] to-[#1245a3] text-white pt-8 pb-16 px-5 sm:px-6 overflow-hidden">
          {/* Decorative Ambient & Diagonal Orange Swoop */}
          <div className="absolute -top-16 -left-16 w-48 h-48 rounded-full bg-blue-400/15 blur-2xl pointer-events-none" />
          <div className="absolute top-6 right-0 w-44 h-44 rounded-full bg-sky-400/10 blur-2xl pointer-events-none" />
          <svg
            viewBox="0 0 430 96"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 w-full h-14 pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M0,70 C140,86 290,54 430,8 L430,96 L0,96 Z"
              fill="#f97316"
              fillOpacity="0.92"
            />
            <path
              d="M0,78 C150,92 300,62 430,22 L430,96 L0,96 Z"
              fill="#f6f9ff"
            />
          </svg>

          {/* Subtle Shelf Grid Silhouette in Background */}
          <div
            className="absolute inset-y-0 right-0 w-1/2 opacity-15 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 70% 35%, rgba(147,197,253,0.45) 0%, transparent 65%)',
            }}
          />

          <div className="relative z-10 flex items-center justify-between gap-3">
            {/* Left Branding Column */}
            <div className="min-w-0 flex-1 space-y-3">
              {/* Crisp White Rounded App Logo */}
              <div className="w-16 h-16 rounded-2xl bg-white shadow-xl shadow-slate-950/30 flex items-center justify-center p-2.5">
                <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
                  {/* Thermal Receipt Paper */}
                  <path
                    d="M21 10 L43 10 L43 27 L21 27 Z"
                    fill="#eff6ff"
                    stroke="#0c2d73"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <line x1="26" y1="15.5" x2="38" y2="15.5" stroke="#0c2d73" strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="26" y1="20.5" x2="35" y2="20.5" stroke="#0c2d73" strokeWidth="2.4" strokeLinecap="round" />
                  {/* Printer Body */}
                  <rect
                    x="13"
                    y="25"
                    width="38"
                    height="22"
                    rx="5"
                    fill="#0c2d73"
                  />
                  <rect x="19" y="30" width="26" height="4" rx="2" fill="#93c5fd" />
                  <circle cx="43" cy="39" r="2.2" fill="#34d399" />
                  {/* Dynamic Orange Speed Swoop */}
                  <path
                    d="M11 46 C22 52 40 49 52 33 C47 45 30 56 11 48 Z"
                    fill="#f97316"
                  />
                </svg>
              </div>

              <div>
                <h1 className="text-[28px] sm:text-[30px] font-black tracking-tight leading-none">
                  <span className="text-white">Billing </span>
                  <span className="text-[#fb923c]">App</span>
                </h1>
                <p className="text-[11px] sm:text-xs font-medium text-blue-100/90 mt-1.5 tracking-wide">
                  Smart Billing • Better Business
                </p>
                <div className="w-24 h-0.5 bg-gradient-to-r from-[#fb923c] to-transparent rounded-full mt-2" />
              </div>

              {/* Mini Feature Pills */}
              <div className="flex items-center gap-3 pt-1">
                <div className="flex flex-col items-center text-center gap-1 pr-3 border-r border-white/15">
                  <ShoppingCart className="w-3.5 h-3.5 text-blue-200" />
                  <span className="text-[9.5px] leading-tight text-blue-100/90 font-semibold">
                    Easy
                    <br />
                    Billing
                  </span>
                </div>
                <div className="flex flex-col items-center text-center gap-1 pr-3 border-r border-white/15">
                  <TrendingUp className="w-3.5 h-3.5 text-blue-200" />
                  <span className="text-[9.5px] leading-tight text-blue-100/90 font-semibold">
                    Sales
                    <br />
                    Reports
                  </span>
                </div>
                <div className="flex flex-col items-center text-center gap-1">
                  <Settings className="w-3.5 h-3.5 text-blue-200" />
                  <span className="text-[9.5px] leading-tight text-blue-100/90 font-semibold">
                    Manage
                    <br />
                    Store
                  </span>
                </div>
              </div>
            </div>

            {/* Right POS Terminal & Thermal Printer Illustration */}
            <div className="w-[142px] sm:w-[158px] shrink-0 self-start pt-2">
              <div className="relative">
                {/* POS Monitor */}
                <div className="bg-[#1e293b] p-1.5 rounded-2xl shadow-2xl border border-white/15 transform -rotate-2">
                  <div className="bg-gradient-to-b from-white to-slate-50 rounded-xl px-3 py-3 text-center space-y-1.5">
                    <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto shadow-sm shadow-emerald-500/40">
                      <Check className="w-4 h-4 stroke-[3]" />
                    </div>
                    <p className="text-[11px] font-black text-slate-800 tracking-tight">
                      Thank You!
                    </p>
                    <div className="space-y-1 pt-0.5 px-1">
                      <div className="h-1 bg-slate-200 rounded-full w-full" />
                      <div className="h-1 bg-slate-200 rounded-full w-4/5 mx-auto" />
                      <div className="h-1 bg-blue-100 rounded-full w-3/5 mx-auto" />
                    </div>
                  </div>
                </div>
                {/* Monitor Stand */}
                <div className="w-7 h-3 bg-slate-800 mx-auto rounded-b-md" />
                <div className="w-16 h-1.5 bg-slate-900/90 mx-auto rounded-full shadow-md" />

                {/* Mini Bluetooth Thermal Printer Overlay */}
                <div className="absolute -bottom-3 -right-1 w-20 bg-gradient-to-b from-[#1e40af] to-[#0f296b] rounded-xl p-1.5 border border-blue-300/30 shadow-xl">
                  {/* Printed Paper Strip */}
                  <div className="w-12 mx-auto -mt-5 mb-1 bg-white rounded-t-sm px-1.5 py-1 shadow-xs border border-slate-200 space-y-0.5">
                    <div className="h-0.5 bg-slate-400 rounded-full w-full" />
                    <div className="h-0.5 bg-slate-300 rounded-full w-4/5" />
                    <div className="h-0.5 bg-slate-400 rounded-full w-full" />
                  </div>
                  <div className="h-1.5 bg-slate-900/60 rounded-full mx-1 mb-1" />
                  <div className="flex items-center justify-between px-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-[7px] font-bold text-blue-100 uppercase tracking-wider">
                      POS 80mm
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ==================== FLOATING LOGIN CARD ==================== */}
        <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 -mt-8 relative z-20 pb-4">
          <div className="bg-white rounded-[28px] p-6 sm:p-7 shadow-[0_18px_45px_-12px_rgba(15,23,42,0.16)] border border-slate-100 space-y-5">
            <div className="text-center space-y-1">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                Welcome Back!
              </h2>
              <p className="text-xs sm:text-[13px] font-medium text-slate-500">
                Login to access your Billing App
              </p>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-semibold flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                <span className="leading-snug">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Email Input */}
              <div className="flex items-center gap-3 px-3.5 h-[54px] bg-slate-50/90 border border-slate-200 rounded-2xl focus-within:bg-white focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-500/10 transition-all">
                <div className="w-9 h-9 rounded-full bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1 min-w-0 bg-transparent text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none"
                />
              </div>

              {/* Password Input */}
              <div className="flex items-center gap-3 px-3.5 h-[54px] bg-slate-50/90 border border-slate-200 rounded-2xl focus-within:bg-white focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-500/10 transition-all">
                <div className="w-9 h-9 rounded-full bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="flex-1 min-w-0 bg-transparent text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg transition-colors shrink-0"
                >
                  {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between pt-1 pb-1">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer accent-blue-600"
                  />
                  <span className="text-xs font-semibold text-slate-700">Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Primary CTA Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 px-5 bg-gradient-to-r from-[#0284c7] via-[#1d6ff2] to-[#0ea5e9] hover:from-[#0369a1] hover:via-[#1d4ed8] hover:to-[#0284c7] active:scale-[0.99] text-white font-bold text-sm rounded-2xl shadow-lg shadow-blue-600/30 inline-flex items-center justify-center gap-2.5 whitespace-nowrap transition-all disabled:opacity-60"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{loading ? 'Signing In...' : 'Login to My Store'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </form>
          </div>
        </div>

        {/* ==================== FOOTER ==================== */}
        <div className="py-5 text-center relative z-10">
          <p className="inline-flex items-center justify-center gap-1.5 text-xs text-slate-500 font-medium">
            <Code2 className="w-4 h-4 text-[#f97316]" />
            <span>
              Powered by <strong className="text-slate-700 font-bold">DigiCoders</strong>
            </span>
          </p>
        </div>

        {/* ==================== FORGOT PASSWORD HELPER MODAL ==================== */}
        {showForgotModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-100 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">Password Recovery</h3>
                    <p className="text-[11px] text-slate-500">Store Admin &amp; Staff Help</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs text-slate-600 bg-slate-50 rounded-2xl p-3.5 border border-slate-100 leading-relaxed">
                <p>
                  <strong className="text-slate-800">Cashier / Staff:</strong> Apne Store Admin se{' '}
                  <em>Employees &rarr; Edit</em> me naya password set karwayein.
                </p>
                <p>
                  <strong className="text-slate-800">Store Admin:</strong> Password reset karne ke
                  liye apne DigiCoders Super Admin support se contact karein.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="w-full h-11 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center transition-colors"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
