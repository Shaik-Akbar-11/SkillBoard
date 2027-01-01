import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

let nextId = 1;

function inferTone(el) {
  if (!el) return 'info';
  if (el.getAttribute('role') === 'alert' || el.classList?.contains('error')) return 'error';
  if (el.classList?.contains('sb-notice') || el.getAttribute('role') === 'status') return 'success';
  return 'info';
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const lastSeenRef = useRef(new Map());
  const timersRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const push = useCallback((message, tone = 'info') => {
    const clean = String(message ?? '').trim();
    if (!clean) return;
    const key = `${tone}:${clean}`;
    const now = Date.now();
    const prevTime = lastSeenRef.current.get(key) || 0;
    if (now - prevTime < 2200) return;
    lastSeenRef.current.set(key, now);

    // Prune old dedupe entries
    if (lastSeenRef.current.size > 40) {
      for (const [k, ts] of lastSeenRef.current.entries()) {
        if (now - ts > 10_000) lastSeenRef.current.delete(k);
      }
    }

    const id = nextId++;
    setToasts(prev => [...prev.slice(-3), { id, message: clean, tone }]);
    const duration = tone === 'error' ? 6500 : 4500;
    const timer = setTimeout(() => dismiss(id), duration);
    timersRef.current.set(id, timer);
  }, [dismiss]);

  // Automatically surface every inline status/error banner across Student, HOD, Admin, and Auth pages as a top popup
  useEffect(() => {
    if (typeof window === 'undefined' || typeof MutationObserver === 'undefined') return undefined;

    const inspectNode = (node) => {
      if (!node || node.nodeType !== 1) return;
      if (node.closest?.('.sb-toast-stack')) return;
      const targets = [];
      if (node.matches?.('[role="alert"], [role="status"], .sb-notice, .error')) {
        targets.push(node);
      }
      if (node.querySelectorAll) {
        node.querySelectorAll('[role="alert"], [role="status"], .sb-notice, .error').forEach(el => targets.push(el));
      }
      for (const el of targets) {
        if (el.closest?.('.sb-toast-stack')) continue;
        // Skip empty elements or non-banner input errors with no text
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text || text.length < 2) continue;
        // Skip purely decorative/loading live regions
        if (/^loading/i.test(text)) continue;
        push(text, inferTone(el));
      }
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'childList') {
          m.addedNodes.forEach(node => {
            if (node.nodeType === 1) inspectNode(node);
            else if (node.nodeType === 3 && node.parentElement) inspectNode(node.parentElement);
          });
        } else if (m.type === 'characterData' && m.target?.parentElement) {
          inspectNode(m.target.parentElement);
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      for (const timer of timersRef.current.values()) clearTimeout(timer);
      timersRef.current.clear();
    };
  }, [push]);

  const api = useMemo(() => ({
    push,
    success: msg => push(msg, 'success'),
    error: msg => push(msg, 'error'),
    info: msg => push(msg, 'info'),
    dismiss,
  }), [push, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toasts.length > 0 && (
        <div className="sb-toast-stack" aria-live="polite" aria-atomic="false">
          {toasts.map(t => (
            <div key={t.id} className={`sb-toast sb-toast-${t.tone}`} role={t.tone === 'error' ? 'alert' : 'status'}>
              <span className="sb-toast-icon" aria-hidden="true">
                {t.tone === 'error' ? '!' : t.tone === 'success' ? '✓' : 'i'}
              </span>
              <span className="sb-toast-msg">{t.message}</span>
              <button
                type="button"
                className="sb-toast-close"
                aria-label="Dismiss notification"
                onClick={() => dismiss(t.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext) || {
    push: () => {},
    success: () => {},
    error: () => {},
    info: () => {},
    dismiss: () => {},
  };
}
