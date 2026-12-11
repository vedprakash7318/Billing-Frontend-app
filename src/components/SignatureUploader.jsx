import React, { useState, useRef } from 'react';
import {
  PenTool,
  Upload,
  Trash2,
  Eye,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import api, { resolveAssetUrl } from '../services/api';
import { extractSignatureFromFile } from '../utils/signatureExtractor';
import { toastSuccess, toastError } from '../utils/alerts';

export default function SignatureUploader({ settings, onUpdated }) {
  const fileInputRef = useRef(null);
  const [showSampleModal, setShowSampleModal] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [extracted, setExtracted] = useState(null); // { blob, dataUrl, width, height }
  const [extracting, setExtracting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [extractError, setExtractError] = useState('');

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPreviewModalOpen(true);
    setExtracting(true);
    setExtractError('');
    setExtracted(null);

    try {
      const result = await extractSignatureFromFile(file, 'AUTO');
      setExtracted(result);
    } catch (err) {
      setExtractError(err.message || 'Signature detect nahi ho paya. Safed kagaz par dark pen se sign karke upload karein.');
    } finally {
      setExtracting(false);
    }
  };

  const closePreviewModal = () => {
    setPreviewModalOpen(false);
    setExtracted(null);
    setExtractError('');
  };

  const handleUploadExtracted = async () => {
    if (!extracted?.blob) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('signature', extracted.blob, 'signature.png');
      const res = await api.post('/admin/bill-settings/signature', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        toastSuccess('Signature bill par save ho gaya!');
        closePreviewModal();
        if (onUpdated && res.data.data) {
          onUpdated(res.data.data);
        }
      }
    } catch (err) {
      toastError(err.response?.data?.error || err.message || 'Failed to upload signature');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveSignature = async () => {
    setRemoving(true);
    try {
      const res = await api.delete('/admin/bill-settings/signature');
      if (res.data?.success) {
        toastSuccess('Signature remove kar diya gaya.');
        if (onUpdated && res.data.data) {
          onUpdated(res.data.data);
        }
      }
    } catch (err) {
      toastError(err.response?.data?.error || 'Failed to remove signature');
    } finally {
      setRemoving(false);
    }
  };

  const handleToggleVisibility = async () => {
    try {
      const nextShow = settings?.showSignatureImage === false;
      const res = await api.put('/admin/bill-settings', {
        showSignatureImage: nextShow,
      });
      if (res.data?.success && onUpdated) {
        onUpdated(res.data.data);
        toastSuccess(nextShow ? 'Signature bill par dikhega' : 'Signature bill se hide kar diya gaya');
      }
    } catch (err) {
      toastError(err.response?.data?.error || 'Failed to update signature visibility');
    }
  };

  const savedUrl = settings?.signatureUrl ? resolveAssetUrl(settings.signatureUrl) : '';

  return (
    <>
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-xs space-y-3.5">
        {/* Clean Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <PenTool className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                  Bill Signature
                </h3>
                <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                  Optional
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                Safed paper par sign ki photo upload karein — sirf sign bill par lagega.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSampleModal(true)}
            className="h-8 px-2.5 rounded-xl text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Sample</span>
          </button>
        </div>

        {/* Saved Signature Preview (if uploaded) */}
        {savedUrl && (
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="bg-white rounded-xl border border-slate-200 px-4 py-2.5 inline-flex items-center justify-center self-start sm:self-auto">
              <img
                src={savedUrl}
                alt="Store Signature"
                className={`max-h-12 max-w-[170px] object-contain ${
                  settings?.showSignatureImage === false ? 'opacity-30 grayscale' : ''
                }`}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleVisibility}
                className={`h-8 px-3 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
                  settings?.showSignatureImage !== false
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {settings?.showSignatureImage !== false ? 'On Bill: Yes' : 'On Bill: Off'}
              </button>
              <button
                type="button"
                disabled={removing}
                onClick={handleRemoveSignature}
                className="h-8 px-3 rounded-xl text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{removing ? 'Removing...' : 'Remove'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Single Simple Upload Trigger */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full h-11 px-4 rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50 hover:bg-indigo-50/40 text-slate-800 hover:text-indigo-700 text-xs font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <Upload className="w-4 h-4 shrink-0" />
          <span>{savedUrl ? 'Change Signature Image' : 'Upload Signature Image'}</span>
        </button>
      </div>

      {/* Popup 1: Extracted Signature Preview & 1-Click Save */}
      {previewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">Signature Preview</h3>
              <button
                type="button"
                onClick={closePreviewModal}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {extracting ? (
              <div className="h-36 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-bold text-indigo-600">
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span>Sign detect ho raha hai...</span>
              </div>
            ) : extractError ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{extractError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-10 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 cursor-pointer"
                >
                  Choose Another Image
                </button>
              </div>
            ) : extracted ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 flex items-center justify-center min-h-[130px]">
                  <img
                    src={extracted.dataUrl}
                    alt="Detected Signature"
                    className="max-h-24 max-w-full object-contain"
                  />
                </div>

                <button
                  type="button"
                  disabled={uploading}
                  onClick={handleUploadExtracted}
                  className="w-full h-11 rounded-2xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/20 inline-flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-all disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{uploading ? 'Saving Signature...' : 'Save & Set on Bill'}</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Popup 2: Sample Signature Guide (Optional) */}
      {showSampleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">Sample Signature Guide</h3>
              <button
                type="button"
                onClick={() => setShowSampleModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex flex-col items-center justify-center space-y-2">
              <div className="w-full h-24 rounded-xl bg-white border border-dashed border-slate-300 flex items-center justify-center">
                <svg viewBox="0 0 260 90" className="w-44 h-16" fill="none">
                  <path
                    d="M28 62 C36 22, 48 16, 46 58 C45 68, 60 36, 72 44 C78 48, 72 60, 84 54 C96 48, 102 28, 114 34 C122 38, 108 62, 126 54 C142 46, 152 38, 162 46 C170 52, 182 34, 198 42 C210 48, 224 44, 236 38 M22 72 C75 64, 155 60, 228 63"
                    stroke="#0f172a"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <p className="text-[11px] text-slate-600 text-center leading-relaxed">
                Plain safed kagaz par dark blue ya black pen se sign karke photo upload karein. System background hata kar sirf sign bill par laga dega. (Optional hai)
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowSampleModal(false)}
              className="w-full h-10 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
