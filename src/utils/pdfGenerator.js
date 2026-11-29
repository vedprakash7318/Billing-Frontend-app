import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

/**
 * Generates and downloads a thermal-style receipt PDF matching the on-screen design
 * @param {Object} invoice - Invoice data object
 * @param {string} [elementIdOrClass] - Optional DOM ID or class of receipt element
 */
export async function downloadInvoicePdf(invoice, elementIdOrClass) {
  if (!invoice) return;

  // 1. Try to find the exact DOM receipt shown on screen for pixel-perfect match
  let element = null;
  if (elementIdOrClass) {
    element = document.getElementById(elementIdOrClass) || document.querySelector(`.${elementIdOrClass}`);
  }
  if (!element) {
    element = document.querySelector('.print-receipt-area');
  }

  if (element) {
    try {
      const canvas = await html2canvas(element, {
        scale: 3, // Ultra-sharp high-DPI rendering
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const imgWidth = 80; // 80mm thermal receipt roll width
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [imgWidth, imgHeight],
      });

      doc.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
      doc.save(`Bill_${invoice.invoiceNumber || 'receipt'}.pdf`);
      return;
    } catch (err) {
      console.warn('html2canvas capture failed, using vector thermal fallback:', err);
    }
  }

  // 2. Fallback: Pure thermal-style 80mm receipt generator
  generateThermalSlipPdf(invoice);
}

function generateThermalSlipPdf(invoice) {
  const snapshot = invoice.billSnapshot || {};
  const storeName = snapshot.businessName || 'BILLING STORE';
  let tagline = snapshot.tagline || '';
  if (tagline.toLowerCase().includes('retail billing')) {
    tagline = '';
  }
  const address = snapshot.address || '';
  const phone = snapshot.phone || '';
  const gstin = snapshot.gstin || '';

  const items = invoice.items || [];
  // Calculate dynamic receipt height based on items and content
  const estimatedHeight = Math.max(140, 95 + items.length * 7 + (address ? 10 : 0) + (snapshot.termsAndConditions ? 18 : 0));

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [80, estimatedHeight],
  });

  const pageWidth = 80;
  const margin = 5;
  const contentWidth = pageWidth - margin * 2;
  let y = 8;

  // Store Header
  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(snapshot.headerTitle || 'TAX INVOICE', pageWidth / 2, y, { align: 'center' });

  y += 5;
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(storeName.toUpperCase(), pageWidth / 2, y, { align: 'center' });

  if (tagline) {
    y += 4;
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(tagline, pageWidth / 2, y, { align: 'center' });
  }

  if (snapshot.showAddress && address) {
    y += 4;
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    const splitAddr = doc.splitTextToSize(address, contentWidth);
    doc.text(splitAddr, pageWidth / 2, y, { align: 'center' });
    y += (splitAddr.length - 1) * 3.5;
  }

  if (snapshot.showPhone && phone) {
    y += 4;
    doc.setFont('courier', 'bold');
    doc.setFontSize(8);
    doc.text(`Ph: ${phone}`, pageWidth / 2, y, { align: 'center' });
  }

  if (snapshot.showGstin && gstin) {
    y += 3.5;
    doc.setFont('courier', 'bold');
    doc.setFontSize(8);
    doc.text(`GSTIN: ${gstin}`, pageWidth / 2, y, { align: 'center' });
  }

  // Dashed divider
  y += 4;
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('------------------------------------------', pageWidth / 2, y, { align: 'center' });

  // Bill Meta
  y += 4;
  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`Bill: #${invoice.invoiceNumber}`, margin, y);
  doc.text(`Date: ${new Date(invoice.createdAt || Date.now()).toLocaleDateString('en-IN')}`, pageWidth - margin, y, { align: 'right' });

  y += 3.5;
  doc.setFont('courier', 'normal');
  const custName = invoice.customerName || 'Walk-in Customer';
  doc.text(`Cust: ${custName.slice(0, 20)}`, margin, y);
  const timeStr = new Date(invoice.createdAt || Date.now()).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  doc.text(`Time: ${timeStr}`, pageWidth - margin, y, { align: 'right' });

  if (invoice.customerPhone) {
    y += 3.5;
    doc.text(`Ph: ${invoice.customerPhone}`, margin, y);
    doc.setFont('courier', 'bold');
    doc.text(`${invoice.paymentMode || 'CASH'} (PAID)`, pageWidth - margin, y, { align: 'right' });
    doc.setFont('courier', 'normal');
  } else {
    y += 3.5;
    doc.setFont('courier', 'bold');
    doc.text(`Mode: ${invoice.paymentMode || 'CASH'} (PAID)`, pageWidth - margin, y, { align: 'right' });
    doc.setFont('courier', 'normal');
  }

  // Dashed divider
  y += 3.5;
  doc.text('------------------------------------------', pageWidth / 2, y, { align: 'center' });

  // Items Header
  y += 4;
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Item', margin, y);
  doc.text('Qty x Rate', margin + 35, y);
  doc.text('Amount', pageWidth - margin, y, { align: 'right' });

  y += 3;
  doc.setFont('courier', 'normal');
  doc.text('------------------------------------------', pageWidth / 2, y, { align: 'center' });

  // Items List
  y += 4;
  items.forEach((item) => {
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    const itemTitle = String(item.title || 'Item').slice(0, 18);
    doc.text(itemTitle, margin, y);
    doc.text(`${item.quantity} x Rs.${Number(item.price || 0).toFixed(0)}`, margin + 35, y);
    doc.setFont('courier', 'bold');
    doc.text(`Rs.${Number(item.total || 0).toFixed(2)}`, pageWidth - margin, y, { align: 'right' });
    y += 4.5;
  });

  // Dashed divider
  doc.setFont('courier', 'normal');
  doc.text('------------------------------------------', pageWidth / 2, y, { align: 'center' });
  y += 4;

  // Totals
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.text('Subtotal:', margin + 25, y);
  doc.text(`Rs.${Number(invoice.subtotal || invoice.grandTotal || 0).toFixed(2)}`, pageWidth - margin, y, { align: 'right' });

  if (Number(invoice.discount || 0) > 0) {
    y += 4;
    doc.text('Discount:', margin + 25, y);
    doc.text(`- Rs.${Number(invoice.discount).toFixed(2)}`, pageWidth - margin, y, { align: 'right' });
  }

  y += 4.5;
  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.text('TOTAL PAID:', margin + 25, y);
  doc.text(`Rs.${Number(invoice.grandTotal || 0).toFixed(2)}`, pageWidth - margin, y, { align: 'right' });

  // Dashed divider
  y += 4.5;
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.text('------------------------------------------', pageWidth / 2, y, { align: 'center' });

  // Footer / UPI / Terms
  if (snapshot.upiId) {
    y += 4;
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.5);
    doc.text(`UPI: ${snapshot.upiId}`, pageWidth / 2, y, { align: 'center' });
  }

  if (snapshot.footerMessage) {
    y += 4;
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.5);
    doc.text(snapshot.footerMessage, pageWidth / 2, y, { align: 'center' });
  }

  if (snapshot.termsAndConditions) {
    y += 4;
    doc.setFont('courier', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    const splitTerms = doc.splitTextToSize(`Terms: ${snapshot.termsAndConditions.replace(/\n/g, ' ')}`, contentWidth);
    doc.text(splitTerms, pageWidth / 2, y, { align: 'center' });
    y += (splitTerms.length - 1) * 3;
  }

  if (snapshot.showSignatory) {
    y += 6;
    doc.setFont('courier', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(51, 65, 85);
    doc.text(snapshot.authorizedSignatoryText || 'Authorized Signatory', pageWidth - margin, y, { align: 'right' });
  }

  doc.save(`Bill_${invoice.invoiceNumber || 'receipt'}.pdf`);
}
