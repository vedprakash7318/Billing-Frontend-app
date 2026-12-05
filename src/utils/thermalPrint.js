/**
 * Prints a receipt cleanly on Bluetooth 58mm/80mm thermal printers as well as standard browsers.
 * Clones the exact on-screen receipt element into a top-level `#thermal-print-root` container
 * outside `#root` so fixed modals / max-height / overflow-y-auto never clip or distort the bill.
 */
export function printThermalReceipt(elementIdOrClass = 'print-receipt-area') {
  const source =
    document.getElementById(elementIdOrClass) ||
    document.querySelector(`.${elementIdOrClass}`) ||
    document.querySelector('.print-receipt-area');

  if (!source) {
    window.print();
    return;
  }

  // Remove any leftover print root from a prior cancelled print
  const existing = document.getElementById('thermal-print-root');
  if (existing) {
    existing.remove();
  }

  const printRoot = document.createElement('div');
  printRoot.id = 'thermal-print-root';

  const clone = source.cloneNode(true);
  clone.removeAttribute('id');
  clone.classList.remove('flex-1', 'overflow-y-auto', 'p-4', 'sm:p-5', 'p-6', 'shadow-xl', 'border');
  clone.style.maxHeight = 'none';
  clone.style.overflow = 'visible';
  clone.style.padding = '0';
  clone.style.margin = '0';
  clone.style.width = '100%';
  clone.style.background = '#ffffff';
  clone.style.color = '#000000';

  printRoot.appendChild(clone);
  document.body.appendChild(printRoot);
  document.body.classList.add('printing-thermal-receipt');

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.body.classList.remove('printing-thermal-receipt');
    const node = document.getElementById('thermal-print-root');
    if (node) node.remove();
    window.removeEventListener('afterprint', cleanup);
  };

  window.addEventListener('afterprint', cleanup);

  // Allow browser layout to settle before opening the system/Bluetooth print dialog
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (window.AndroidPrintBridge && typeof window.AndroidPrintBridge.print === 'function') {
        window.AndroidPrintBridge.print();
      } else {
        window.print();
      }
      // Fallback cleanup for mobile WebViews that do not reliably fire afterprint
      setTimeout(cleanup, 4000);
    });
  });
}
