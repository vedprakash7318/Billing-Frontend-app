import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import {
  Package,
  Edit2,
  Trash2,
  Tag,
  Barcode,
  Copy,
  Calendar,
  AlertTriangle,
  IndianRupee,
  FileText,
} from 'lucide-react';
import api from '../services/api';
import { confirmDialog, toastSuccess, toastError } from '../utils/alerts';
import { ProfileSkeleton } from '../components/Skeletons';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const fetchProduct = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/admin/products/${id}`);
      if (res.data?.success && res.data.data) {
        setProduct(res.data.data);
      } else {
        setError('Product not found');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load product details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  const handleToggleBilling = async () => {
    if (!product) return;
    const currentActive = product.isActive !== false;
    const nextActive = !currentActive;
    setProduct((prev) => ({ ...prev, isActive: nextActive }));
    try {
      await api.put(`/admin/products/${id}`, { isActive: nextActive });
      toastSuccess(nextActive ? 'Enabled for POS billing' : 'Disabled from POS billing');
    } catch (err) {
      setProduct((prev) => ({ ...prev, isActive: currentActive }));
      toastError(err.response?.data?.error || 'Failed to update status');
    }
  };

  const handleCopyCode = () => {
    if (!product?.uniqueCode) return;
    navigator.clipboard?.writeText(product.uniqueCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleDelete = async () => {
    if (!product) return;
    const confirmed = await confirmDialog({
      title: 'Delete Product?',
      text: `Are you sure you want to delete "${product.title}"?`,
      confirmButtonText: 'Yes, Delete',
      isDangerous: true,
    });
    if (!confirmed) return;

    setBusy(true);
    try {
      await api.delete(`/admin/products/${id}`);
      toastSuccess('Product deleted successfully');
      navigate('/products', { replace: true });
    } catch (err) {
      toastError(err.response?.data?.error || err.message || 'Failed to delete product');
      setBusy(false);
    }
  };

  const isAvailable = product?.isActive !== false;
  const hasDiscount = product && product.mrp && product.mrp > product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
    : 0;

  return (
    <AppLayout
      title={product?.title || 'Product Details'}
      subtitle={product ? `${product.categoryName || 'Uncategorized'} • Catalog Item` : 'Loading product...'}
      backTo="/products"
      hideBottomNav={true}
      actionButton={
        product ? (
          <Link
            to={`/products/${id}/edit`}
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
        ) : error || !product ? (
          <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 shadow-sm space-y-3">
            <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
            <h3 className="text-sm font-black text-slate-900">{error || 'Product not found'}</h3>
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl"
            >
              Back to Products
            </Link>
          </div>
        ) : (
          <>
            {/* 1. Product Summary Card */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border ${
                      isAvailable
                        ? 'bg-emerald-50 border-emerald-100 text-emerald-600'
                        : 'bg-slate-100 border-slate-200 text-slate-400'
                    }`}
                  >
                    <Package className="w-7 h-7" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-black text-slate-900 leading-tight break-words">
                      {product.title}
                    </h2>
                    <div className="flex items-center gap-2 flex-wrap mt-1.5">
                      <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                        <Tag className="w-3 h-3 text-slate-400" />
                        {product.categoryName || 'Uncategorized'}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                          isAvailable
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {isAvailable ? 'Available for Billing' : 'Disabled from Billing'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Price & MRP Box */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
                <div className="p-3 bg-emerald-50/70 border border-emerald-100 rounded-2xl">
                  <span className="text-[10px] font-black uppercase text-emerald-800 block">Selling Price</span>
                  <span className="text-xl font-black font-mono text-slate-950 flex items-center mt-0.5">
                    <IndianRupee className="w-4 h-4 text-emerald-700" />
                    {product.price}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200/70 rounded-2xl">
                  <span className="text-[10px] font-black uppercase text-slate-500 block">MRP</span>
                  <span className="text-xl font-black font-mono text-slate-800 flex items-center mt-0.5">
                    <IndianRupee className="w-4 h-4 text-slate-500" />
                    {product.mrp || product.price}
                  </span>
                </div>

                <div className="col-span-2 sm:col-span-1 p-3 bg-indigo-50/60 border border-indigo-100 rounded-2xl">
                  <span className="text-[10px] font-black uppercase text-indigo-800 block">Discount</span>
                  <span className="text-xl font-black font-mono text-indigo-900 block mt-0.5">
                    {hasDiscount ? `${discountPercent}% OFF` : '0%'}
                  </span>
                  {hasDiscount && (
                    <span className="text-[10px] text-indigo-700 font-semibold">
                      Save ₹{product.mrp - product.price}
                    </span>
                  )}
                </div>
              </div>

              {/* Billing Availability Toggle & Edit */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={handleToggleBilling}
                  className={`flex-1 py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-between transition-all ${
                    isAvailable
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <span>Available for POS Billing</span>
                  <span
                    className={`w-9 h-5 flex items-center rounded-full p-0.5 transition-colors ${
                      isAvailable ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`bg-white w-4 h-4 rounded-full shadow-xs transform transition-transform duration-200 ${
                        isAvailable ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>

                <Link
                  to={`/products/${id}/edit`}
                  className="py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit Product</span>
                </Link>
              </div>
            </div>

            {/* 2. Barcode / Code & Description Card */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Barcode className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">
                      Barcode / Product Code
                    </span>
                    <span className="font-mono font-black text-slate-900 truncate block">
                      {product.uniqueCode || 'Not assigned'}
                    </span>
                  </div>
                </div>
                {product.uniqueCode && (
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1 shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Description</span>
                  <p className="text-slate-700 font-medium mt-0.5 leading-relaxed">
                    {product.description || 'No description added.'}
                  </p>
                </div>
              </div>

              {product.createdAt && (
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Added On</span>
                    <span className="font-semibold text-slate-700">
                      {new Date(product.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Danger Zone: Delete Product */}
            <div className="bg-rose-50/70 rounded-3xl p-5 border border-rose-200/90 space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="p-2 bg-rose-100 text-rose-700 rounded-xl shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-rose-950">
                    Delete Product
                  </h3>
                  <p className="text-[11px] text-rose-800/90 mt-0.5 leading-relaxed">
                    Remove this product from your store catalog. Past bills already generated with this item remain unaffected.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleDelete}
                className="w-full py-3 bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white rounded-2xl text-xs font-black flex items-center justify-center gap-2 shadow-sm shadow-rose-600/20 transition-all disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{busy ? 'Deleting...' : 'Delete Product'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
