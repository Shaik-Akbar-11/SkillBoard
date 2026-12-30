import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth.js';
import { fmtNum } from '../../student/studentConstants.js';
import '../admin.css';
import '../../student/pages/student.css';

const CHART_COLORS = [
  '#2563eb', '#10b981', '#f59e0b', '#f97316',
  '#8b5cf6', '#0ea5e9', '#14b8a6', '#e11d48',
  '#6366f1', '#84cc16', '#06b6d4', '#a855f7',
];

function KpiIcon({ kind }) {
  const p = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.1, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (kind) {
    case 'pulse': return <svg {...p}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>;
    case 'users': return <svg {...p}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'brief': return <svg {...p}><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>;
    case 'award': return <svg {...p}><circle cx="12" cy="8" r="6" /><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" /></svg>;
    case 'stack': return <svg {...p}><rect x="3" y="4" width="18" height="6" rx="1.5" /><rect x="3" y="14" width="18" height="6" rx="1.5" /><circle cx="7" cy="7" r="1" /><circle cx="7" cy="17" r="1" /></svg>;
    default: return null;
  }
}

function DonutChart({ segments, centerLabel, centerValue, activeKey, onSelect }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const size = 190;
  const stroke = 28;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;

  let offset = 0;
  const arcs = segments.map((seg, i) => {
    const frac = total > 0 ? seg.value / total : 0;
    const dash = Math.max(0, frac * circumference);
    const gap = segments.length > 1 ? Math.min(2.2, dash * 0.15) : 0;
    const node = {
      ...seg,
      color: CHART_COLORS[i % CHART_COLORS.length],
      dasharray: `${Math.max(0, dash - gap)} ${circumference}`,
      dashoffset: -offset,
      pct: total > 0 ? Math.round(frac * 100) : 0,
    };
    offset += dash;
    return node;
  });

  const active = arcs.find(a => a.key === activeKey);

  return (
    <div className="sb-donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Distribution donut chart">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth={stroke} />
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {arcs.map(arc => (
            <circle
              key={arc.key}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={arc.color}
              strokeWidth={activeKey === arc.key ? stroke + 4 : stroke}
              strokeDasharray={arc.dasharray}
              strokeDashoffset={arc.dashoffset}
              style={{ cursor: 'pointer', transition: 'stroke-width 0.15s, opacity 0.15s', opacity: activeKey && activeKey !== arc.key ? 0.45 : 1 }}
              onClick={() => onSelect(activeKey === arc.key ? '' : arc.key)}
            >
              <title>{`${arc.label}: ${fmtNum(arc.value)} (${arc.pct}%)`}</title>
            </circle>
          ))}
        </g>
        <text x="50%" y="46%" textAnchor="middle" fill="currentColor" fontSize="22" fontWeight="800" className="sb-donut-center-val">
          {active ? fmtNum(active.value) : fmtNum(centerValue)}
        </text>
        <text x="50%" y="59%" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="700">
          {active ? `${active.label} (${active.pct}%)` : centerLabel}
        </text>
      </svg>
    </div>
  );
}

function DualAxisComboChart({ students }) {
  const [hovered, setHovered] = useState(null);
  const top = students.slice(0, 40);

  if (!top.length) {
    return <div className="sb-empty-inline">No matching students for this filter.</div>;
  }

  const W = 760;
  const H = 268;
  const padL = 52;
  const padR = 52;
  const padT = 18;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxScore = Math.max(100, Math.ceil((Math.max(...top.map(s => s.skillScore || 0)) * 1.12) / 100) * 100);
  const maxSolved = Math.max(10, Math.ceil((Math.max(...top.map(s => s.totalProblemsSolved || 0)) * 1.12) / 10) * 10);

  const step = plotW / top.length;
  const barW = Math.max(4, Math.min(18, step * 0.68));
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  const xOf = idx => padL + idx * step + step / 2;
  const yScore = val => padT + plotH - (Math.max(0, val) / maxScore) * plotH;
  const ySolved = val => padT + plotH - (Math.max(0, val) / maxSolved) * plotH;

  const linePath = top
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${ySolved(s.totalProblemsSolved || 0).toFixed(1)}`)
    .join(' ');

  return (
    <div className="sb-combo-wrap" onMouseLeave={() => setHovered(null)}>
      {hovered && (
        <div className="sb-combo-tooltip">
          <b>{hovered.fullName}</b>
          <div>{hovered.rollNumber || '—'} · {hovered.branch}{hovered.section ? ` / ${hovered.section}` : ''}</div>
          <div>Score: <strong>{fmtNum(hovered.skillScore)}</strong> · Solved: <strong>{fmtNum(hovered.totalProblemsSolved)}</strong></div>
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="sb-combo-svg" role="img" aria-label="Student score and problems solved analytics chart">
        {ticks.map(t => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(148,163,184,0.28)" strokeWidth="1" strokeDasharray={t === 0 ? '' : '3 3'} />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#3b82f6" fontWeight="600">
                {Math.round(maxScore * t)}
              </text>
              <text x={W - padR + 8} y={y + 4} textAnchor="start" fontSize="11" fill="#16a34a" fontWeight="600">
                {Math.round(maxSolved * t)}
              </text>
            </g>
          );
        })}

        {/* Vertical axes */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#93c5fd" strokeWidth="1.2" />
        <line x1={W - padR} y1={padT} x2={W - padR} y2={padT + plotH} stroke="#86efac" strokeWidth="1.2" />

        {/* Score Bars */}
        {top.map((s, i) => {
          const y = yScore(s.skillScore || 0);
          const h = Math.max(0, padT + plotH - y);
          const isActive = hovered?.userId === s.userId;
          return (
            <rect
              key={s.userId}
              x={xOf(i) - barW / 2}
              y={y}
              width={barW}
              height={h}
              rx="2"
              fill={isActive ? '#1d4ed8' : '#3b82f6'}
              opacity={hovered && !isActive ? 0.55 : 0.92}
              style={{ cursor: 'pointer', transition: 'opacity 0.12s' }}
              onMouseEnter={() => setHovered(s)}
            />
          );
        })}

        {/* Solved Line */}
        <path d={linePath} fill="none" stroke="#16a34a" strokeWidth="2.2" strokeLinejoin="round" />

        {/* Solved Markers */}
        {top.map((s, i) => (
          <circle
            key={'pt-' + s.userId}
            cx={xOf(i)}
            cy={ySolved(s.totalProblemsSolved || 0)}
            r={hovered?.userId === s.userId ? 5 : 3.2}
            fill="#ffffff"
            stroke="#16a34a"
            strokeWidth="2"
            style={{ cursor: 'pointer' }}
            onMouseEnter={() => setHovered(s)}
          />
        ))}
      </svg>

      <div className="sb-combo-legend">
        <span><i className="sb-leg-dot" /> Questions Solved</span>
        <span><i className="sb-leg-bar" /> Total Score</span>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { authorized } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [donutMode, setDonutMode] = useState('dept'); // 'dept' | 'section'
  const [deptFilter, setDeptFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    else setSyncing(true);
    setError('');
    try {
      const res = await authorized('/admin/analytics');
      setData(res);
    } catch (err) {
      setError(err.message || 'Could not load live analytics.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, [authorized]);

  useEffect(() => {
    load();
    const timer = setInterval(() => load({ silent: true }), 30_000);
    return () => clearInterval(timer);
  }, [load]);

  const branches = data?.branches || [];
  const allStudents = data?.students || [];
  const kpis = data?.kpis || {
    totalSolved: 0,
    activeStudents: 0,
    totalStudents: 0,
    totalContests: 0,
    activeHods: 0,
  };

  // Switch donut default to sections when only 1 branch exists so the chart is rich immediately
  useEffect(() => {
    if (branches.length === 1 && donutMode === 'dept') {
      setDonutMode('section');
    }
  }, [branches.length, donutMode]);

  const filteredStudents = useMemo(() => {
    return allStudents.filter(s => {
      if (deptFilter && (s.branch || '').toUpperCase() !== deptFilter) return false;
      if (yearFilter && String(s.year || '') !== yearFilter) return false;
      if (sectionFilter && (s.section || '').toUpperCase() !== sectionFilter) return false;
      return true;
    });
  }, [allStudents, deptFilter, yearFilter, sectionFilter]);

  const avgScore = filteredStudents.length
    ? Math.round((filteredStudents.reduce((a, s) => a + (s.skillScore || 0), 0) / filteredStudents.length) * 10) / 10
    : 0;
  const filteredSolved = filteredStudents.reduce((a, s) => a + (s.totalProblemsSolved || 0), 0);

  const availableYears = useMemo(
    () => Array.from(new Set(allStudents.map(s => s.year).filter(Boolean))).sort((a, b) => a - b),
    [allStudents]
  );
  const availableSections = useMemo(
    () => Array.from(new Set(allStudents
      .filter(s => (!deptFilter || (s.branch || '').toUpperCase() === deptFilter) && (!yearFilter || String(s.year || '') === yearFilter))
      .map(s => (s.section || '').toUpperCase())
      .filter(Boolean))).sort(),
    [allStudents, deptFilter, yearFilter]
  );

  const donutSegments = useMemo(() => {
    if (donutMode === 'section') {
      return (data?.sections || []).map(x => ({ key: x.section, label: `Sec ${x.section}`, value: x.count }));
    }
    return branches.map(b => ({ key: b.branch, label: b.branch, value: b.totalStudents }));
  }, [donutMode, branches, data?.sections]);

  function exportFilteredCsv() {
    if (!filteredStudents.length) return;
    const header = ['Roll No', 'Full Name', 'Branch', 'Section', 'Year', 'Skill Score', 'Problems Solved', 'Contests', 'Streak', 'Linked Platforms'];
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      header.join(','),
      ...filteredStudents.map(s => [
        s.rollNumber, s.fullName, s.branch, s.section, s.year || '',
        s.skillScore, s.totalProblemsSolved, s.totalContestsAttended,
        s.consistencyStreak, s.connectedCount,
      ].map(esc).join(',')),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skillboard-analytics-${deptFilter || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const lastUpdated = data?.generatedAt
    ? new Date(data.generatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '—';

  return (
    <main className="sb-page">
      <header className="sb-la-head">
        <div>
          <h1>Live Analytics Dashboard</h1>
          <div className="sb-la-live-row">
            <span className="sb-live-dot" aria-hidden="true" />
            <span>System Live · Updates every 30s</span>
            <span>· Last refresh {lastUpdated}</span>
          </div>
        </div>
        <button
          type="button"
          className="sb-sync-blue-btn"
          onClick={() => load({ silent: true })}
          disabled={syncing || loading}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <polyline points="21 3 21 9 15 9" />
          </svg>
          <span>{syncing ? 'Syncing…' : 'Sync Now'}</span>
        </button>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      {/* 5 KPI Cards */}
      <section className="sb-la-kpi-row" aria-label="Key college metrics">
        <article className="sb-la-kpi">
          <div className="sb-la-kpi-icon purple"><KpiIcon kind="pulse" /></div>
          <div className="sb-la-kpi-meta">
            <strong>{loading ? '—' : fmtNum(kpis.totalSolved)}</strong>
            <span>Questions Solved</span>
          </div>
        </article>
        <article className="sb-la-kpi">
          <div className="sb-la-kpi-icon green"><KpiIcon kind="users" /></div>
          <div className="sb-la-kpi-meta">
            <strong>{loading ? '—' : fmtNum(kpis.activeStudents)}</strong>
            <span>Active Students</span>
          </div>
        </article>
        <article className="sb-la-kpi">
          <div className="sb-la-kpi-icon blue"><KpiIcon kind="brief" /></div>
          <div className="sb-la-kpi-meta">
            <strong>{loading ? '—' : fmtNum(kpis.totalStudents)}</strong>
            <span>Total Students</span>
          </div>
        </article>
        <article className="sb-la-kpi">
          <div className="sb-la-kpi-icon orange"><KpiIcon kind="award" /></div>
          <div className="sb-la-kpi-meta">
            <strong>{loading ? '—' : fmtNum(kpis.totalContests)}</strong>
            <span>Total Contests</span>
          </div>
        </article>
        <article className="sb-la-kpi">
          <div className="sb-la-kpi-icon rose"><KpiIcon kind="stack" /></div>
          <div className="sb-la-kpi-meta">
            <strong>{loading ? '—' : fmtNum(kpis.activeHods)}</strong>
            <span>Active HODs</span>
          </div>
        </article>
      </section>

      {/* Main 2-Column Analytics Panels */}
      <section className="sb-la-main-grid">
        {/* Left: Department / Section Distribution */}
        <article className="sb-la-panel">
          <div className="sb-la-panel-head">
            <h2>{donutMode === 'section' ? 'Section Distribution' : 'Department Distribution'}</h2>
            <div className="sb-segmented" role="tablist" aria-label="Distribution view">
              <button type="button" role="tab" aria-pressed={donutMode === 'dept'} onClick={() => setDonutMode('dept')}>Dept</button>
              <button type="button" role="tab" aria-pressed={donutMode === 'section'} onClick={() => setDonutMode('section')}>Section</button>
            </div>
          </div>

          {loading ? (
            <div className="sb-loading">Loading chart…</div>
          ) : (
            <>
              <DonutChart
                segments={donutSegments}
                centerLabel="Total Students"
                centerValue={kpis.totalStudents}
                activeKey={donutMode === 'section' ? sectionFilter : deptFilter}
                onSelect={key => {
                  if (donutMode === 'section') setSectionFilter(key);
                  else setDeptFilter(key);
                }}
              />
              <div className="sb-donut-legend">
                {donutSegments.map((seg, i) => {
                  const active = (donutMode === 'section' ? sectionFilter : deptFilter) === seg.key;
                  return (
                    <button
                      type="button"
                      key={seg.key}
                      className={'sb-donut-legend-item' + (active ? ' active' : '')}
                      onClick={() => {
                        if (donutMode === 'section') setSectionFilter(active ? '' : seg.key);
                        else setDeptFilter(active ? '' : seg.key);
                      }}
                    >
                      <span className="sb-donut-swatch" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span>{seg.label}: <b>{fmtNum(seg.value)}</b></span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </article>

        {/* Right: Real-Time Performance Analytics */}
        <article className="sb-la-panel">
          <div className="sb-la-panel-head">
            <h2>Real-Time Performance Analytics</h2>
            <div className="sb-la-panel-tools">
              <button
                type="button"
                className={'sb-icon-btn' + (deptFilter || yearFilter || sectionFilter ? ' active' : '')}
                title="Reset filters"
                aria-label="Reset filters"
                onClick={() => { setDeptFilter(''); setYearFilter(''); setSectionFilter(''); }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
              </button>
              <button
                type="button"
                className="sb-icon-btn"
                title="Download filtered CSV"
                aria-label="Download filtered CSV"
                onClick={exportFilteredCsv}
                disabled={!filteredStudents.length}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
              </button>
            </div>
          </div>

          <div className="sb-la-filters">
            <label className="sb-la-field">
              Department
              <select value={deptFilter} onChange={e => { setDeptFilter(e.target.value); setSectionFilter(''); }}>
                <option value="">All Departments</option>
                {branches.map(b => (
                  <option key={b.branch} value={b.branch}>{b.branch} ({b.totalStudents})</option>
                ))}
              </select>
            </label>
            <label className="sb-la-field">
              Year
              <select value={yearFilter} onChange={e => setYearFilter(e.target.value)}>
                <option value="">All Years</option>
                {availableYears.map(yr => (
                  <option key={yr} value={String(yr)}>Year {yr}</option>
                ))}
              </select>
            </label>
            <label className="sb-la-field">
              Section
              <select value={sectionFilter} onChange={e => setSectionFilter(e.target.value)}>
                <option value="">All Sections</option>
                {availableSections.map(sec => (
                  <option key={sec} value={sec}>Section {sec}</option>
                ))}
              </select>
            </label>
          </div>

          {loading ? (
            <div className="sb-loading">Loading performance chart…</div>
          ) : (
            <DualAxisComboChart students={filteredStudents} />
          )}

          <div className="sb-la-chart-summary">
            <div>
              <small>Students Found</small>
              <strong>{fmtNum(filteredStudents.length)}</strong>
            </div>
            <div>
              <small>Avg Score</small>
              <strong className="blue">{fmtNum(avgScore)}</strong>
            </div>
            <div>
              <small>Total Questions Solved</small>
              <strong className="green">{fmtNum(filteredSolved)}</strong>
            </div>
          </div>
        </article>
      </section>
    </main>
  );
}
