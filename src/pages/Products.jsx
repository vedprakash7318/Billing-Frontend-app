import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import {
  Package,
  Plus,
  Search,
  Edit2,
  Eye,
  Tag,
  Filter,
  Layers,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import api, { readApiCache } from '../services/api';
import { toastSuccess, toastError } from '../utils/alerts';
import { ProductsSkeleton } from '../components/Skeletons';

export default function Products() {
  const initialProds = readApiCache('/admin/products', { page: 1, limit: 10, categoryId: 'ALL' });
  const initialCats = readApiCache('/admin/categories');
  const [products, setProducts] = useState(() => initialProds?.data || []);
  const [categories, setCategories] = useState(() => initialCats?.data || []);
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(() => !initialProds?.data);
  const [pagination, setPagination] = useState(
    () => initialProds?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 }
  );

  // Load categories for filter bar
  useEffect(() => {
    api.get('/admin/categories').then((res) => {
      if (res.data?.data) setCategories(res.data.data);
    }).catch(() => {});
  }, []);

  const fetchProducts = useCallback(async () => {
    if (products.length === 0 && !search.trim()) setLoading(true);
    try {
      const res = await api.get('/admin/products', {
        params: {
          page: pagination.page,
          limit: pagination.limit,
          search: search.trim(),
          categoryId: selectedCat,
        },
      });
      if (res.data?.success) {
        setProducts(res.data.data || []);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, search, selectedCat]);

  const firstLoadRef = useRef(true);
  useEffect(() => {
    if (firstLoadRef.current) {
      firstLoadRef.current = false;
      fetchProducts();
      return;
    }
    const timer = setTimeout(fetchProducts, search.trim() ? 200 : 0);
    return () => clearTimeout(timer);
  }, [fetchProducts, search]);

  const handleToggleBilling = async (prod) => {
    const currentActive = prod.isActive !== false;
    const nextActive = !currentActive;

    // Instant optimistic update
    setProducts((prev) =>
      prev.map((p) =>
        (p.id || p._id) === (prod.id || prod._id) ? { ...p, isActive: nextActive } : p
      )
    );

    try {
      await api.put(`/admin/products/${prod.id || prod._id}`, {
        isActive: nextActive,
      });
      toastSuccess(nextActive ? 'Enabled for POS billing' : 'Disabled from POS billing');
    } catch (err) {
      // Revert on failure
      setProducts((prev) =>
        prev.map((p) =>
          (p.id || p._id) === (prod.id || prod._id) ? { ...p, isActive: currentActive } : p
        )
      );
      toastError(err.response?.data?.error || 'Failed to update status');
    }
  };

  return (
    <AppLayout
      title="Products Catalog"
      subtitle={`${pagination.total} catalog items`}
      actionButton={
        <Link
          to="/products/new"
          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </Link>
      }
    >
      <div className="space-y-3.5">
        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by title, code (e.g. PRD-), des..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-500 shadow-sm"
          />
        </div>

        {/* Horizontal Category Pill Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            onClick={() => {
              setSelectedCat('ALL');
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
              selectedCat === 'ALL'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200'
            }`}
          >
            All Items
          </button>
          <button
            onClick={() => {
              setSelectedCat('UNCATEGORIZED');
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
              selectedCat === 'UNCATEGORIZED'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200'
            }`}
          >
            Uncategorized
          </button>
          {categories.map((c) => (
            <button
              key={c.id || c._id}
              onClick={() => {
                setSelectedCat(c.id || c._id);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                selectedCat === (c.id || c._id)
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Products List */}
        {loading ? (
          <ProductsSkeleton />
        ) : products.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/80 shadow-sm space-y-3">
            <Package className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">No products found</h3>
            <p className="text-xs text-slate-500">
              Add products with title, description, price, category, and auto-generated unique code.
            </p>
            <Link
              to="/products/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Product</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {products.map((p) => {
              const prodId = p.id || p._id;
              const isAvailable = p.isActive !== false;
              return (
                <div
                  key={prodId}
                  className={`rounded-2xl p-3.5 border transition-all space-y-3 ${
                    isAvailable
                      ? 'bg-white border-slate-200/80 shadow-2xs hover:shadow-md hover:border-emerald-200'
                      : 'bg-slate-50/70 border-slate-200/60 opacity-85'
                  }`}
                >
                  {/* Top Info Row */}
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      to={`/products/${prodId}`}
                      className="flex items-start gap-3 min-w-0 flex-1 group"
                    >
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                          isAvailable
                            ? 'bg-emerald-50 border-emerald-100 text-emerald-600'
                            : 'bg-slate-100 border-slate-200 text-slate-400'
                        }`}
                      >
                        <Package className="w-5 h-5" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4
                            className={`font-bold text-sm leading-snug break-words group-hover:text-emerald-700 transition-colors ${
                              isAvailable ? 'text-slate-900' : 'text-slate-500 line-through decoration-slate-300'
                            }`}
                          >
                            {p.title}
                          </h4>
                          {!isAvailable && (
                            <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded-md shrink-0">
                              Disabled
                            </span>
                          )}
                        </div>
                        {p.description && (
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {p.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md font-semibold truncate max-w-[140px]">
                            {p.categoryName}
                          </span>
                        </div>
                      </div>
                    </Link>

                    <div className="text-right shrink-0">
                      <span className="font-black text-sm text-slate-900 block font-mono">
                        ₹{p.price}
                      </span>
                      {p.mrp && p.mrp > p.price && (
                        <div className="flex items-center gap-1 justify-end mt-0.5">
                          <span className="text-[10px] text-slate-400 line-through font-mono">
                            ₹{p.mrp}
                          </span>
                          <span className="text-[9px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-1 py-0.2 rounded">
                            {Math.round(((p.mrp - p.price) / p.mrp) * 100)}% OFF
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom Actions Row (Billing Switch | Edit | View) */}
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleBilling(p)}
                      title={
                        isAvailable
                          ? 'Available for Billing (Click to Disable)'
                          : 'Disabled from Billing (Click to Enable)'
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[10px] font-bold transition-all active:scale-95 ${
                        isAvailable
                          ? 'bg-emerald-50/90 border-emerald-200 text-emerald-800 hover:bg-emerald-100 shadow-2xs'
                          : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-[9.5px] uppercase tracking-wider font-extrabold">
                        {isAvailable ? 'Billing' : 'Off'}
                      </span>
                      <span
                        className={`w-6 h-3.5 flex items-center rounded-full p-0.5 transition-colors ${
                          isAvailable ? 'bg-emerald-600' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`bg-white w-2.5 h-2.5 rounded-full shadow-xs transform transition-transform duration-200 ${
                            isAvailable ? 'translate-x-2.5' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`/products/${prodId}/edit`}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                        title="Edit Product"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </Link>
                      <Link
                        to={`/products/${prodId}`}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-xs transition-all active:scale-95"
                        title="View Product Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Pagination Controls */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between p-3 bg-white rounded-2xl border border-slate-200 text-xs">
                <span className="text-slate-500">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={!pagination.hasPrev}
                    onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
                    className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-30"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={!pagination.hasNext}
                    onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
                    className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-30"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
