import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Layers,
  Plus,
  Search,
  Edit2,
  Trash2,
  Package,
  Save,
  X,
  ExternalLink,
} from 'lucide-react';
import api, { readApiCache } from '../services/api';
import { confirmDialog, toastSuccess, toastError } from '../utils/alerts';

export default function ProfileCategoriesTab() {
  const initialCached = readApiCache('/admin/categories', null);
  const [categories, setCategories] = useState(() => initialCached?.data || []);
  const [loading, setLoading] = useState(() => !initialCached?.data);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);

  const fetchCategories = async () => {
    if (categories.length === 0) setLoading(true);
    try {
      const res = await api.get('/admin/categories', { params: { search: search.trim() } });
      if (res.data?.success) {
        setCategories(res.data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch categories:', err);
    } finally {
      setLoading(false);
    }
  };

  const firstLoadRef = useRef(true);
  useEffect(() => {
    if (firstLoadRef.current) {
      firstLoadRef.current = false;
      fetchCategories();
      return;
    }
    const t = setTimeout(fetchCategories, search.trim() ? 220 : 0);
    return () => clearTimeout(t);
  }, [search]);

  const openAddForm = () => {
    setEditingId(null);
    setFormData({ name: '', description: '' });
    setShowForm(true);
  };

  const openEditForm = (cat) => {
    setEditingId(cat.id || cat._id);
    setFormData({ name: cat.name || '', description: cat.description || '' });
    setShowForm(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toastError('Category name is required');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/admin/categories/${editingId}`, {
          name: formData.name.trim(),
          description: formData.description.trim(),
        });
        toastSuccess('Category updated!');
      } else {
        await api.post('/admin/categories', {
          name: formData.name.trim(),
          description: formData.description.trim(),
        });
        toastSuccess('Category created!');
      }
      setShowForm(false);
      setEditingId(null);
      setFormData({ name: '', description: '' });
      fetchCategories();
    } catch (err) {
      toastError(err.response?.data?.error || err.message || 'Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat) => {
    if (cat.productCount > 0) {
      toastError(`Cannot delete: ${cat.productCount} products are in this category.`);
      return;
    }
    const confirmed = await confirmDialog({
      title: 'Delete Category?',
      text: `Are you sure you want to delete category "${cat.name}"?`,
      confirmButtonText: 'Yes, Delete',
      isDangerous: true,
    });
    if (!confirmed) return;

    try {
      await api.delete(`/admin/categories/${cat.id || cat._id}`);
      toastSuccess('Category deleted');
      fetchCategories();
    } catch (err) {
      toastError(err.response?.data?.error || err.message || 'Failed to delete');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Quick Add */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600" />
              <span>Category Management ({categories.length})</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Store ke products ko organize karne ke liye categories add ya edit karein.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/categories"
              className="h-9 px-3 rounded-xl text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Full Page</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
            <button
              type="button"
              onClick={openAddForm}
              className="h-9 px-3.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Category</span>
            </button>
          </div>
        </div>

        {/* Inline Add/Edit Form */}
        {showForm && (
          <form onSubmit={handleSave} className="p-3.5 bg-emerald-50/60 border border-emerald-200 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-emerald-950">
                {editingId ? 'Edit Category' : 'New Product Category'}
              </span>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Category Name (e.g. Dairy & Bakery)"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Description (Optional)"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="h-8 px-3 rounded-xl text-[11px] font-bold text-slate-600 bg-white border border-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-8 px-4 rounded-xl text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : editingId ? 'Update' : 'Create Category'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search categories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Category List */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200/90 shadow-sm">
        {loading ? (
          <div className="space-y-2.5 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            No categories found. Click &quot;Add Category&quot; above to create one.
          </div>
        ) : (
          <div className="space-y-2.5">
            {categories.map((cat) => (
              <div
                key={cat.id || cat._id}
                className="p-3.5 rounded-2xl bg-slate-50/70 border border-slate-200/80 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-slate-900 truncate">{cat.name}</h4>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Package className="w-3 h-3 text-slate-400" />
                        {cat.productCount || 0} Products
                      </span>
                      {cat.description && <span className="truncate">• {cat.description}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditForm(cat)}
                    className="w-8 h-8 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center cursor-pointer"
                    title="Edit Category"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cat)}
                    className="w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 flex items-center justify-center cursor-pointer"
                    title="Delete Category"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
