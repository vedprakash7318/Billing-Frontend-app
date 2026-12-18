import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import {
  User,
  Building2,
  Lock,
  Save,
  Edit3,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  LogOut,
  ChevronRight,
  Printer,
  Receipt,
  Users,
  HelpCircle,
  Briefcase,
  Phone,
  Mail,
  Layers,
  Upload,
  Trash2,
} from 'lucide-react';
import api, { readApiCache, clearAllApiCache, resolveAssetUrl } from '../services/api';
import { confirmDialog, toastSuccess, toastError } from '../utils/alerts';
import { ProfileSkeleton } from '../components/Skeletons';
import ProfileCategoriesTab from '../components/ProfileCategoriesTab';

export default function StoreProfile() {
  const navigate = useNavigate();
  const localUser = JSON.parse(localStorage.getItem('client_admin_user') || '{}');
  const cachedProf = readApiCache('/auth/profile')?.data;
  const initUser = cachedProf?.user || (localUser?.email || localUser?.name ? localUser : null);
  const initTenant = cachedProf?.tenant || localUser?.tenant || null;

  const [loading, setLoading] = useState(() => !initUser);
  const [saving, setSaving] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const logoInputRef = useRef(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);
  const [activeTab, setActiveTab] = useState('PROFILE'); // 'PROFILE' | 'CATEGORIES'

  // Profile data pre-hydrated immediately from cache/localStorage
  const [profileData, setProfileData] = useState(() => ({
    user: initUser,
    tenant: initTenant,
  }));

  const [profileForm, setProfileForm] = useState(() => ({
    name: initUser?.name || '',
    phone: initUser?.phone || initTenant?.phone || '',
    businessName: initTenant?.businessName || '',
    address: initTenant?.address || '',
    city: initTenant?.city || '',
    state: initTenant?.state || '',
    pincode: initTenant?.pincode || '',
    gstin: initTenant?.gstin || '',
    logo: initTenant?.logo || '',
    password: '',
  }));

  // Fetch full profile and store details quietly in background
  const loadData = async () => {
    if (!initUser) setLoading(true);
    try {
      const profRes = await api.get('/auth/profile');

      if (profRes.data?.success) {
        const { user, tenant } = profRes.data.data;
        setProfileData({ user, tenant });
        setProfileForm({
          name: user?.name || '',
          phone: user?.phone || tenant?.phone || '',
          businessName: tenant?.businessName || '',
          address: tenant?.address || '',
          city: tenant?.city || '',
          state: tenant?.state || '',
          pincode: tenant?.pincode || '',
          gstin: tenant?.gstin || '',
          logo: tenant?.logo || '',
          password: '',
        });
      }
    } catch (err) {
      console.error('Failed to load profile & settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const user = profileData.user;
  const tenant = profileData.tenant;
  const isStaff = (user?.role || localUser?.role) === 'STAFF';

  // Save Profile (Staff: Personal only; Admin: Personal & Store Info)
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!profileForm.name.trim()) {
      setErrorMsg(isStaff ? 'Name is required' : 'Admin Name is required');
      return;
    }
    if (!isStaff && !profileForm.businessName.trim()) {
      setErrorMsg('Business / Store Name is required');
      return;
    }

    if (profileForm.password.trim() && profileForm.password.trim().length < 6) {
      setErrorMsg('New password must be at least 6 characters');
      return;
    }

    setSaving(true);
    try {
      const payload = isStaff
        ? {
            name: profileForm.name.trim(),
            phone: profileForm.phone.trim(),
          }
        : {
            name: profileForm.name.trim(),
            phone: profileForm.phone.trim(),
            businessName: profileForm.businessName.trim(),
            address: profileForm.address.trim(),
            city: profileForm.city.trim(),
            state: profileForm.state.trim(),
            pincode: profileForm.pincode.trim(),
            gstin: profileForm.gstin.trim(),
            logo: profileForm.logo.trim(),
          };

      if (profileForm.password.trim()) {
        payload.password = profileForm.password.trim();
      }

      const res = await api.put('/auth/profile', payload);
      if (res.data?.success) {
        const { user: updatedUser, tenant: updatedTenant } = res.data.data;
        setProfileData({ user: updatedUser, tenant: updatedTenant });

        // Update localStorage
        const storedUser = JSON.parse(localStorage.getItem('client_admin_user') || '{}');
        const updatedLocal = {
          ...storedUser,
          name: updatedUser.name,
          phone: updatedUser.phone,
          tenant: isStaff
            ? storedUser.tenant
            : {
                ...storedUser.tenant,
                ...updatedTenant,
              },
        };
        localStorage.setItem('client_admin_user', JSON.stringify(updatedLocal));

        setProfileForm((prev) => ({ ...prev, password: '' }));
        toastSuccess(
          isStaff
            ? 'Your personal profile updated successfully!'
            : 'Profile & Store details updated successfully!'
        );
        setSuccessMsg(
          isStaff
            ? 'Your personal profile updated successfully!'
            : 'Profile & Store details updated successfully!'
        );
        setIsEditingProfile(false);
        setTimeout(() => setSuccessMsg(''), 3500);
      } else {
        throw new Error(res.data?.error || 'Failed to update profile');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || err.message || 'Error updating profile');
    } finally {
      setSaving(false);
    }
  };

  const syncLogoState = (nextLogoUrl, updatedTenant = null) => {
    setProfileForm((prev) => ({ ...prev, logo: nextLogoUrl || '' }));
    setProfileData((prev) => ({
      ...prev,
      tenant: updatedTenant || { ...(prev.tenant || {}), logo: nextLogoUrl || '' },
    }));
    try {
      const storedUser = JSON.parse(localStorage.getItem('client_admin_user') || '{}');
      if (storedUser?.tenant) {
        storedUser.tenant = updatedTenant
          ? { ...storedUser.tenant, ...updatedTenant }
          : { ...storedUser.tenant, logo: nextLogoUrl || '' };
        localStorage.setItem('client_admin_user', JSON.stringify(storedUser));
      }
    } catch {}
  };

  const handleLogoFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      toastError('Kripya PNG, JPG ya WebP image upload karein.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toastError('Logo image max 3MB se chhoti honi chahiye.');
      return;
    }

    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('logo', file);
      const res = await api.post('/auth/profile/logo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        const nextLogo = res.data.logo || res.data.data?.logo || '';
        syncLogoState(nextLogo, res.data.data?.tenant || null);
        toastSuccess('Store logo uploaded successfully!');
      } else {
        throw new Error(res.data?.error || 'Failed to upload store logo');
      }
    } catch (err) {
      toastError(err.response?.data?.error || err.message || 'Store logo upload failed');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    setRemovingLogo(true);
    try {
      const res = await api.delete('/auth/profile/logo');
      if (res.data?.success) {
        syncLogoState('', res.data.data?.tenant || null);
        toastSuccess('Store logo removed.');
      }
    } catch (err) {
      toastError(err.response?.data?.error || 'Failed to remove store logo');
    } finally {
      setRemovingLogo(false);
    }
  };

  // Safe Logout
  const handleLogout = async () => {
    const confirmed = await confirmDialog({
      title: isStaff ? 'Log Out?' : 'Log Out of Store?',
      text: 'You will need your login credentials to sign in again.',
    });
    if (!confirmed) return;

    clearAllApiCache();
    localStorage.removeItem('client_admin_token');
    localStorage.removeItem('client_admin_user');
    navigate('/login');
  };

  return (
    <AppLayout
      title={isStaff ? 'My Profile' : 'Store Profile & Settings'}
      subtitle={isStaff ? 'Personal Account Settings' : 'Account & Store Details'}
      actionButton={
        !isEditingProfile ? (
          <button
            type="button"
            onClick={() => setIsEditingProfile(true)}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-sm transition-all"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Profile</span>
          </button>
        ) : null
      }
    >
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Global Notifications */}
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

        {!isEditingProfile && (
          <div className="grid grid-cols-2 gap-1 bg-slate-200/75 p-1 rounded-2xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('PROFILE')}
              className={`py-2.5 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'PROFILE'
                  ? 'bg-white text-slate-900 shadow-sm font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>{isStaff ? 'My Profile' : 'Store Profile'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('CATEGORIES')}
              className={`py-2.5 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'CATEGORIES'
                  ? 'bg-white text-slate-900 shadow-sm font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Category Management</span>
            </button>
          </div>
        )}

        {!isEditingProfile && activeTab === 'CATEGORIES' ? (
          <ProfileCategoriesTab />
        ) : loading ? (
          <ProfileSkeleton />
        ) : (
          <div className="space-y-4">
            {isEditingProfile ? (
              /* ==================== EDIT MODE ==================== */
              <form onSubmit={handleSaveProfile} className="space-y-4">
                {/* Admin Personal Details */}
                <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <User className="w-4 h-4" />
                      </div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                        {isStaff ? 'My Personal Details' : 'Admin Personal Details'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="text-slate-400 hover:text-slate-700 text-xs font-bold"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        {isStaff ? 'Your Full Name *' : 'Owner / Admin Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-bold focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                        placeholder="e.g. Ramesh Sharma"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Phone / Mobile Number
                      </label>
                      <input
                        type="tel"
                        maxLength={10}
                        value={profileForm.phone}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            phone: e.target.value.replace(/\D/g, ''),
                          })
                        }
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-mono font-bold focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                        placeholder="10-digit mobile"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">
                        Login Email (Registered Identity)
                      </label>
                      <input
                        type="email"
                        disabled
                        value={user?.email || ''}
                        className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-500 font-medium cursor-not-allowed select-all"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        Login email cannot be changed directly for account security.
                      </p>
                    </div>

                    {isStaff && (
                      <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-400 mb-1">
                            Assigned Role / Designation
                          </label>
                          <input
                            type="text"
                            disabled
                            value={user?.designation || 'Cashier'}
                            className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-500 font-bold cursor-not-allowed"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-400 mb-1">
                            Assigned Store
                          </label>
                          <input
                            type="text"
                            disabled
                            value={tenant?.businessName || ''}
                            className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-500 font-bold cursor-not-allowed"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Store & Business Information (Store Admin Only) */}
                {!isStaff && (
                  <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                      Store & Business Information
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Business / Store Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={profileForm.businessName}
                        onChange={(e) => setProfileForm({ ...profileForm, businessName: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-bold focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                        placeholder="e.g. Apex Mart Superstore"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        GSTIN (Tax Identification)
                      </label>
                      <input
                        type="text"
                        maxLength={15}
                        value={profileForm.gstin}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, gstin: e.target.value.toUpperCase() })
                        }
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-mono font-bold uppercase focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                        placeholder="e.g. 09AAACH7409R1ZZ"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        City
                      </label>
                      <input
                        type="text"
                        value={profileForm.city}
                        onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                        placeholder="e.g. Mumbai"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        State
                      </label>
                      <input
                        type="text"
                        value={profileForm.state}
                        onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                        placeholder="e.g. Maharashtra"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Pincode
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        value={profileForm.pincode}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            pincode: e.target.value.replace(/\D/g, ''),
                          })
                        }
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-mono font-bold focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                        placeholder="e.g. 400001"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Store Address
                      </label>
                      <input
                        type="text"
                        value={profileForm.address}
                        onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                        placeholder="Shop No., Market, Road"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                        Store Logo (Optional)
                      </label>
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoFileChange}
                        className="hidden"
                      />
                      <div className="flex flex-wrap items-center gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white flex items-center justify-center font-black text-xl shadow-sm shrink-0 overflow-hidden border border-slate-200">
                          {profileForm.logo ? (
                            <img
                              src={resolveAssetUrl(profileForm.logo)}
                              alt={profileForm.businessName || 'Store Logo'}
                              className="w-full h-full object-cover bg-white"
                            />
                          ) : (
                            <span>
                              {(profileForm.businessName || 'S').trim().charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>

                        <div className="flex-1 min-w-[180px] space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={uploadingLogo}
                              onClick={() => logoInputRef.current?.click()}
                              className="px-3.5 py-2 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Upload className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {uploadingLogo
                                  ? 'Uploading...'
                                  : profileForm.logo
                                    ? 'Change Logo'
                                    : 'Upload Logo'}
                              </span>
                            </button>

                            {profileForm.logo && (
                              <button
                                type="button"
                                disabled={removingLogo || uploadingLogo}
                                onClick={handleRemoveLogo}
                                className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                <span>{removingLogo ? 'Removing...' : 'Remove'}</span>
                              </button>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400">
                            PNG, JPG ya WebP image upload karein (Max 3MB). Khali rehne par store ke naam ka pehla letter dikhega.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                  </div>
                )}

                {/* Change Password (Optional) */}
                <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                        Security: Update Password
                      </h3>
                      <p className="text-[10px] text-slate-400">Leave blank if you don't wish to change password</p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      New Password (Optional)
                    </label>
                    <input
                      type="password"
                      value={profileForm.password}
                      onChange={(e) => setProfileForm({ ...profileForm, password: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-mono font-bold focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                      placeholder="Min 6 characters to update password"
                    />
                  </div>
                </div>

                {/* Submit Actions */}
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingProfile(false)}
                    className="h-11 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-2xl inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 h-11 px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-2xl shadow-md shadow-emerald-600/25 inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all"
                  >
                    <Save className="w-4 h-4 shrink-0" />
                    <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </form>
            ) : (
              /* ==================== VIEW MODE ==================== */
              <div className="space-y-4">
                {/* Profile Overview Card */}
                <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm relative space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white flex items-center justify-center font-black text-xl shadow-md shadow-emerald-500/25 shrink-0 overflow-hidden">
                        {!isStaff && tenant?.logo ? (
                          <img
                            src={resolveAssetUrl(tenant.logo)}
                            alt={tenant.businessName}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.target.style.display = 'none';
                            }}
                          />
                        ) : (
                          <span>
                            {isStaff
                              ? (user?.name || 'S').trim().charAt(0).toUpperCase()
                              : (tenant?.businessName || user?.name || 'S')
                                  .trim()
                                  .charAt(0)
                                  .toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-base font-black text-slate-900 truncate">
                            {user?.name || (isStaff ? 'Store Staff' : 'Store Admin')}
                          </h2>
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                            {isStaff
                              ? user?.designation || 'Cashier'
                              : user?.role === 'SUPER_ADMIN'
                              ? 'Super Admin'
                              : 'Store Admin'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5 font-bold">
                          {tenant?.businessName || 'My Store'}
                        </p>
                        {!isStaff && tenant?.slug && (
                          <p className="text-[10px] text-emerald-700 font-mono mt-0.5">
                            @{tenant.slug}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(true)}
                      className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/70 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 active:scale-95 shadow-xs"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  </div>

                  {isStaff && (
                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-medium text-slate-700">{user?.email}</span>
                      </span>
                      {user?.phone && (
                        <span className="flex items-center gap-1.5 font-mono">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span className="font-bold text-slate-700">{user.phone}</span>
                        </span>
                      )}
                      <span className="flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-semibold text-indigo-600">
                          {user?.designation || 'Cashier'}
                        </span>
                      </span>
                    </div>
                  )}
                </div>

                {/* Quick Store Links */}
                {isStaff ? (
                  <div className="bg-white rounded-3xl p-4 border border-slate-200/90 shadow-sm space-y-2">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider px-1 pb-1">
                      Counter & Account Shortcuts
                    </h3>

                    <Link
                      to="/billing"
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                          <Receipt className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">Quick POS Billing</p>
                          <p className="text-[10px] text-slate-500">Create new customer bill & print receipt</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>

                    <Link
                      to="/invoices"
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                          <Receipt className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">My Past Bills & Invoices</p>
                          <p className="text-[10px] text-slate-500">View & reprint bills created by you</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>

                    <Link
                      to="/categories"
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                          <Layers className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">Category Management</p>
                          <p className="text-[10px] text-slate-500">Add, edit or organize product categories</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>

                    <Link
                      to="/help"
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                          <HelpCircle className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">Help & Support</p>
                          <p className="text-[10px] text-slate-500">POS billing guides & assistance</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="bg-white rounded-3xl p-4 border border-slate-200/90 shadow-sm space-y-2">
                      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider px-1 pb-1">
                        Store Management Shortcuts
                      </h3>

                      {/* 0. Category Management */}
                      <Link
                        to="/categories"
                        className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <Layers className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900">Category Management</p>
                            <p className="text-[10px] text-slate-500">Add, edit & organize product categories</p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </Link>

                    {/* 1. Store Employees */}
                    <Link
                      to="/employees"
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                          <Users className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">Store Employees (Cashiers)</p>
                          <p className="text-[10px] text-slate-500">Manage cashier accounts & counter staff</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>

                    {/* 2. Store Payment Modes & UPI */}
                    <Link
                      to="/payment-modes"
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                          <CreditCard className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">Store Payment Modes & UPI</p>
                          <p className="text-[10px] text-slate-500">Configure Store UPI QR, Cash, Card & checkout modes</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>

                    {/* 3. Receipt Header & Footer */}
                    <Link
                      to="/bill-settings"
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                          <Printer className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">Receipt Header & Footer</p>
                          <p className="text-[10px] text-slate-500">Customize thermal invoice branding & terms</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>

                    {/* 4. Past Bills & Invoices */}
                    <Link
                      to="/invoices"
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                          <Receipt className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">Past Bills & Invoices</p>
                          <p className="text-[10px] text-slate-500">Sales records & PDF receipt downloads</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>

                    {/* 5. Subscription & License */}
                    <Link
                      to="/subscription"
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">Store Subscription & License</p>
                          <p className="text-[10px] text-slate-500">View active plan, quotas & renewals</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>

                    {/* 6. Help & Support Tickets */}
                    <Link
                      to="/categories"
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                          <Layers className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">Category Management</p>
                          <p className="text-[10px] text-slate-500">Add, edit or organize product categories</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>

                    <Link
                      to="/help"
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                          <HelpCircle className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">Help & Support Tickets</p>
                          <p className="text-[10px] text-slate-500">Raise support token & view resolution notes</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>
                  </div>
                  </>
                )}

                {/* Logout */}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-3.5 bg-rose-50 hover:bg-rose-100 active:scale-95 text-rose-700 font-bold text-xs rounded-2xl border border-rose-200 flex items-center justify-center gap-2 transition-all shadow-xs"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{isStaff ? 'Log Out' : 'Log Out of Store'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
