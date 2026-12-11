// Lightweight zero-dependency floating toast notifications + native confirmDialog

const TOAST_STYLES = {
  success: {
    bg: '#ecfdf5',
    border: '#a7f3d0',
    text: '#065f46',
    iconBg: '#10b981',
    icon: '✓',
  },
  error: {
    bg: '#fff1f2',
    border: '#fecdd3',
    text: '#9f1239',
    iconBg: '#e11d48',
    icon: '!',
  },
  warning: {
    bg: '#fffbeb',
    border: '#fde68a',
    text: '#92400e',
    iconBg: '#d97706',
    icon: '!',
  },
  info: {
    bg: '#eef2ff',
    border: '#c7d2fe',
    text: '#3730a3',
    iconBg: '#4f46e5',
    icon: 'i',
  },
};

function getToastContainer() {
  if (typeof document === 'undefined') return null;
  let container = document.getElementById('billflow-toast-root');
  if (!container) {
    container = document.createElement('div');
    container.id = 'billflow-toast-root';
    container.style.cssText = [
      'position:fixed',
      'top:16px',
      'right:16px',
      'left:16px',
      'z-index:9999',
      'display:flex',
      'flex-direction:column',
      'align-items:flex-end',
      'gap:8px',
      'pointer-events:none',
    ].join(';');
    document.body.appendChild(container);
  }
  return container;
}

export const showToast = (message, type = 'success', duration = 3200) => {
  if (!message || typeof document === 'undefined') return;
  const container = getToastContainer();
  if (!container) return;

  const theme = TOAST_STYLES[type] || TOAST_STYLES.success;
  const toast = document.createElement('div');
  toast.setAttribute('role', 'status');
  toast.style.cssText = [
    'pointer-events:auto',
    `background:${theme.bg}`,
    `border:1px solid ${theme.border}`,
    `color:${theme.text}`,
    'border-radius:14px',
    'padding:10px 14px',
    'box-shadow:0 10px 25px -5px rgba(15,23,42,0.14),0 4px 10px -6px rgba(15,23,42,0.08)',
    'display:flex',
    'align-items:center',
    'gap:10px',
    'max-width:380px',
    'width:fit-content',
    'font-family:"Plus Jakarta Sans",sans-serif',
    'font-size:12px',
    'font-weight:700',
    'line-height:1.35',
    'opacity:0',
    'transform:translateY(-8px)',
    'transition:opacity 180ms ease,transform 180ms ease',
  ].join(';');

  const badge = document.createElement('span');
  badge.textContent = theme.icon;
  badge.style.cssText = [
    `background:${theme.iconBg}`,
    'color:#ffffff',
    'width:20px',
    'height:20px',
    'border-radius:9999px',
    'display:inline-flex',
    'align-items:center',
    'justify-content:center',
    'font-size:11px',
    'font-weight:900',
    'flex-shrink:0',
  ].join(';');

  const msgSpan = document.createElement('span');
  msgSpan.textContent = String(message);
  msgSpan.style.cssText = 'flex:1;word-break:break-word;';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Close');
  closeBtn.style.cssText = [
    'background:transparent',
    'border:none',
    `color:${theme.text}`,
    'opacity:0.65',
    'cursor:pointer',
    'font-size:16px',
    'font-weight:800',
    'line-height:1',
    'padding:0 2px',
    'flex-shrink:0',
  ].join(';');

  const dismiss = () => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-8px)';
    setTimeout(() => {
      toast.remove();
    }, 180);
  };

  closeBtn.onclick = dismiss;
  toast.appendChild(badge);
  toast.appendChild(msgSpan);
  toast.appendChild(closeBtn);
  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  });

  if (duration > 0) {
    setTimeout(dismiss, duration);
  }
};

export const toastSuccess = (message) => showToast(message, 'success');
export const toastError = (message) => {
  if (message) {
    console.warn('[App Error]:', message);
    showToast(message, 'error', 4000);
  }
};
export const toastInfo = (message) => showToast(message, 'info');
export const toastWarning = (message) => showToast(message, 'warning', 3600);

export const confirmDialog = ({
  title = 'Are you sure?',
  text = 'This action cannot be undone.',
}) => {
  const message = title ? `${title}\n${text}` : text;
  return Promise.resolve(window.confirm(message));
};

export default {
  showToast,
  toastSuccess,
  toastError,
  toastInfo,
  toastWarning,
  confirmDialog,
};
