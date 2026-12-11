import React from 'react';
import { resolveAssetUrl } from '../services/api';

/**
 * Shared Authorized Signatory + optional extracted signature image renderer
 * Used across Checkout Print, Invoices Modal, Public Digital Receipt, and BillSettings Preview.
 */
export default function ReceiptSignatureBlock({ snapshot }) {
  if (!snapshot?.showSignatory) return null;

  const hasImage =
    Boolean(snapshot?.signatureUrl) && snapshot?.showSignatureImage !== false;

  return (
    <div className="pt-3 text-right">
      {hasImage ? (
        <img
          src={resolveAssetUrl(snapshot.signatureUrl)}
          alt="Authorized Signature"
          crossOrigin="anonymous"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className="max-h-12 max-w-[150px] object-contain ml-auto"
        />
      ) : (
        <p className="border-t border-slate-400 inline-block px-3 pt-0.5 text-[9px] font-bold text-slate-700">
          {snapshot?.authorizedSignatoryText || 'Authorized Signatory'}
        </p>
      )}
    </div>
  );
}
