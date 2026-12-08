import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const focusableSelector = [
  'a[href]',
  'button:not(:disabled)',
  'input:not(:disabled):not([type="hidden"])',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',');

const modalStack = [];
const originalInert = new Map();
let previousBodyOverflow = '';

function syncModalLayers() {
  const top = modalStack.at(-1)?.parentElement;
  if (top) {
    document.body.style.overflow = 'hidden';
    for (const element of document.body.children) {
      if (!originalInert.has(element)) originalInert.set(element, element.inert);
      element.inert = element !== top;
    }
  } else {
    for (const [element, inert] of originalInert) element.inert = inert;
    originalInert.clear();
    document.body.style.overflow = previousBodyOverflow;
  }
}

export default function Modal({ title, subtitle, onClose, children }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  const titleId = useId();
  const subtitleId = useId();
  closeRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    if (!modalStack.length) previousBodyOverflow = document.body.style.overflow;
    modalStack.push(dialog);
    syncModalLayers();
    const isTopModal = () => modalStack.at(-1) === dialog;

    const focusableElements = () => [...dialog.querySelectorAll(focusableSelector)]
      .filter((element) => element.tabIndex >= 0
        && !element.matches(':disabled')
        && !element.closest('[hidden], [inert], [aria-hidden="true"]')
        && element.getClientRects().length > 0);

    const focusFirst = () => {
      const elements = focusableElements();
      const firstField = elements.find((element) => element.matches('input, select, textarea'));
      (firstField || elements[0] || dialog).focus({ preventScroll: true });
    };

    const handleKeyDown = (event) => {
      if (!isTopModal()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const elements = focusableElements();
      if (!elements.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = elements[0];
      const last = elements[elements.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !elements.includes(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !elements.includes(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    const handleFocusIn = (event) => {
      if (isTopModal() && !dialog.contains(event.target)) focusFirst();
    };

    focusFirst();
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
      const wasTop = isTopModal();
      const index = modalStack.indexOf(dialog);
      if (index !== -1) modalStack.splice(index, 1);
      syncModalLayers();
      if (wasTop && previousFocus instanceof HTMLElement && previousFocus.isConnected && !previousFocus.closest('[inert]')) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  return createPortal(<div className="modal-backdrop" onMouseDown={(event) => {
    if (event.target === event.currentTarget) closeRef.current();
  }}>
    <section
      ref={dialogRef}
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
      tabIndex={-1}
    >
      <div className="modal-head">
        <div><h2 id={titleId}>{title}</h2>{subtitle && <p id={subtitleId}>{subtitle}</p>}</div>
        <button type="button" className="icon-button bordered" aria-label="Fechar" onClick={() => closeRef.current()}><X size={18} /></button>
      </div>
      {children}
    </section>
  </div>, document.body);
}
