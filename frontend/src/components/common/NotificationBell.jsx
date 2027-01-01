import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { useToast } from '../../context/ToastContext.jsx';
import { fmtDateTime } from '../../features/student/studentConstants.js';
import { getRequestArea } from './requestCategories.js';

const POLL_MS = 45_000;

export default function NotificationBell({ role }) {
  const isAdmin = role === 'ADMIN';
  const prefix = isAdmin ? '/admin' : '/hod';
  const { authorized } = useAuth();
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const [open, setOpen] = useState(false);
  const [activeRequests, setActiveRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef(null);
  const seenIdsRef = useRef(null);

  const fetchRequests = useCallback(async ({ silent = true } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await authorized(`${prefix}/contact-requests`);
      const all = Array.isArray(res?.requests) ? res.requests : [];
      const active = all.filter(r => r.status === 'OPEN' || r.status === 'IN_PROGRESS');
      setActiveRequests(active);

      const currentIds = new Set(active.map(r => String(r.id)));
      if (seenIdsRef.current === null) {
        seenIdsRef.current = currentIds;
      } else {
        const fresh = active.filter(r => !seenIdsRef.current.has(String(r.id)) && r.status === 'OPEN');
        if (fresh.length === 1) {
          const item = fresh[0];
          const area = getRequestArea(item.category);
          toastRef.current.info(`New ${area.short} request from ${item.fullName || 'a student'}: ${item.subject}`);
        } else if (fresh.length > 1) {
          toastRef.current.info(`${fresh.length} new student requests received.`);
        }
        seenIdsRef.current = currentIds;
      }
    } catch {
      // Silent background poll failure — don't spam error toasts in the header
    } finally {
      if (!silent) setLoading(false);
    }
  }, [authorized, prefix]);

  useEffect(() => {
    fetchRequests({ silent: true });
    const timer = setInterval(() => fetchRequests({ silent: true }), POLL_MS);
    const onFocus = () => fetchRequests({ silent: true });
    const onUpdated = () => fetchRequests({ silent: true });
    window.addEventListener('focus', onFocus);
    window.addEventListener('sb-requests-updated', onUpdated);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('sb-requests-updated', onUpdated);
    };
  }, [fetchRequests]);

  useEffect(() => {
    function handleOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    }
    function handleKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const count = activeRequests.length;
  const openCount = activeRequests.filter(r => r.status === 'OPEN').length;
  const badgeText = count > 99 ? '99+' : String(count);
  const preview = activeRequests.slice(0, 5);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) fetchRequests({ silent: false });
  }

  return (
    <div className="sb-bell-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`sb-bell-btn${count > 0 ? ' has-unread' : ''}`}
        aria-label={`Student requests notifications (${count} active)`}
        aria-haspopup="true"
        aria-expanded={open}
        title={count > 0 ? `${count} active student request${count === 1 ? '' : 's'}` : 'No active student requests'}
        onClick={toggle}
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {count > 0 && <span className="sb-bell-badge">{badgeText}</span>}
      </button>

      {open && (
        <div className="sb-bell-popover" role="dialog" aria-label="Student request notifications">
          <div className="sb-bell-head">
            <div>
              <strong>Student Requests</strong>
              <small>
                {openCount} open · {count - openCount} in progress
              </small>
            </div>
            <Link to={`${prefix}/requests`} className="sb-bell-all-link" onClick={() => setOpen(false)}>
              View all →
            </Link>
          </div>

          {loading && preview.length === 0 ? (
            <div className="sb-bell-empty">Checking requests…</div>
          ) : preview.length === 0 ? (
            <div className="sb-bell-empty">All caught up — no open student requests.</div>
          ) : (
            <ul className="sb-bell-list">
              {preview.map(r => {
                const area = getRequestArea(r.category);
                return (
                  <li key={r.id}>
                    <Link
                      to={`${prefix}/requests`}
                      className="sb-bell-item"
                      onClick={() => setOpen(false)}
                    >
                      <div className="sb-bell-item-top">
                        <span className={`sb-req-cat sb-req-cat-${area.tone}`}>{area.short}</span>
                        <small>{fmtDateTime(r.createdAt)}</small>
                      </div>
                      <b className="sb-bell-item-subj">{r.subject}</b>
                      <span className="sb-bell-item-meta">
                        {r.fullName}
                        {r.rollNumber ? ` · ${r.rollNumber}` : ''}
                        {r.branch ? ` · ${r.branch}` : ''}
                        {r.status === 'IN_PROGRESS' ? ' · In Progress' : ''}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="sb-bell-foot">
            <Link to={`${prefix}/requests`} onClick={() => setOpen(false)}>
              Open Requests Inbox ({count} active) →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
