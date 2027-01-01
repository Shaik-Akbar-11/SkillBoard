import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { BRANCHES, YEARS, fmtNum, initialsOf } from '../../features/student/studentConstants.js';
import PaginationBar from '../../features/student/components/PaginationBar.jsx';
import StudentDetailDrawer from './StudentDetailDrawer.jsx';
import '../../features/student/pages/student.css';

const PAGE_SIZE = 15;
const TOP_PRESETS = [0, 10, 25, 50, 100]; // 0 = All
const MIN_CGPA_PRESETS = [
  { value: '', label: 'All' },
  { value: '6.5', label: '6.5+' },
  { value: '7', label: '7.0+' },
  { value: '7.5', label: '7.5+' },
  { value: '8', label: '8.0+' },
  { value: '8.5', label: '8.5+' },
  { value: '9', label: '9.0+' },
];

const METRICS = [
  { key: 'skillScore', label: 'Skill Score', short: 'Score', pill: 'Score' },
  { key: 'cgpa', label: 'CGPA', short: 'CGPA', pill: 'CGPA' },
  { key: 'totalProblemsSolved', label: 'Problems Solved', short: 'Solved', pill: 'Solved' },
  { key: 'totalContestsAttended', label: 'Contests', short: 'Contests', pill: 'Contests' },
  { key: 'consistencyStreak', label: 'Streak', short: 'Streak', pill: 'Streak', suffix: 'd' },
  { key: 'leetcodeRating', label: 'LeetCode Rating', short: 'LC Rating', pill: 'LC' },
  { key: 'codechefRating', label: 'CodeChef Rating', short: 'CC Rating', pill: 'CC' },
  { key: 'codeforcesRating', label: 'Codeforces Rating', short: 'CF Rating', pill: 'CF' },
  { key: 'githubContributions', label: 'GitHub Contribs', short: 'GitHub', pill: 'GitHub' },
];

function isRealEmail(email) {
  return Boolean(email && !email.endsWith('@students.skillboard.local'));
}

function hasValidCgpa(student) {
  return student?.cgpa !== null && student?.cgpa !== undefined && student?.cgpa !== '' && Number.isFinite(Number(student.cgpa));
}

function metricValue(student, key) {
  if (key === 'cgpa') {
    return hasValidCgpa(student) ? Math.round(Number(student.cgpa) * 100 + 1e-9) / 100 : 0;
  }
  return Number(student?.[key] || 0);
}

function formatMetricValue(val, metricObj) {
  if (metricObj.key === 'cgpa') return Number(val).toFixed(2);
  return `${fmtNum(val)}${metricObj.suffix || ''}`;
}

function rankStudents(list, metricKey) {
  const ranked = [];
  const unranked = [];

  for (const s of list) {
    const eligible = metricKey === 'cgpa' ? hasValidCgpa(s) : (s.connectedCount || 0) > 0;
    if (eligible) ranked.push(s);
    else unranked.push(s);
  }

  ranked.sort((a, b) => {
    const diff = metricValue(b, metricKey) - metricValue(a, metricKey);
    if (diff !== 0) return diff;
    const scoreDiff = Number(b.skillScore || 0) - Number(a.skillScore || 0);
    if (scoreDiff !== 0) return scoreDiff;
    return String(a.rollNumber || '').localeCompare(String(b.rollNumber || ''));
  });

  unranked.sort((a, b) => String(a.rollNumber || '').localeCompare(String(b.rollNumber || '')));

  // Standard competition ranking (1, 1, 3) with tie detection
  const entries = [];
  for (let i = 0; i < ranked.length; i += 1) {
    const val = metricValue(ranked[i], metricKey);
    const prevVal = i > 0 ? metricValue(ranked[i - 1], metricKey) : null;
    const nextVal = i < ranked.length - 1 ? metricValue(ranked[i + 1], metricKey) : null;
    const rank = prevVal !== null && val === prevVal ? entries[i - 1].rank : i + 1;
    const isTied = (prevVal !== null && val === prevVal) || (nextVal !== null && val === nextVal);
    entries.push({ student: ranked[i], rank, isTied, isRanked: true, value: val });
  }

  for (const s of unranked) {
    entries.push({ student: s, rank: null, isTied: false, isRanked: false, value: 0 });
  }

  return entries;
}

function downloadCsv(entries, filename) {
  const header = [
    'Rank', 'Tied', 'Roll No', 'Full Name', 'Branch', 'Section', 'Year', 'CGPA', 'Email',
    'Skill Score', 'Problems Solved', 'Contests', 'Streak (days)',
    'LeetCode Rating', 'CodeChef Rating', 'Codeforces Rating', 'GitHub Contributions', 'Linked Platforms',
  ];
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    header.join(','),
    ...entries.map(e => {
      const s = e.student;
      return [
        e.isRanked ? e.rank : 'Unranked',
        e.isTied ? 'Yes' : 'No',
        s.rollNumber,
        s.fullName,
        s.branch,
        s.section,
        s.year ? `Year ${s.year}` : '',
        s.cgpa !== null && s.cgpa !== undefined ? Number(s.cgpa).toFixed(2) : '',
        isRealEmail(s.email) ? s.email : '',
        s.skillScore || 0,
        s.totalProblemsSolved || 0,
        s.totalContestsAttended || 0,
        s.consistencyStreak || 0,
        s.leetcodeRating || 0,
        s.codechefRating || 0,
        s.codeforcesRating || 0,
        s.githubContributions || 0,
        s.connectedCount || 0,
      ].map(esc).join(',');
    }),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function RoleLeaderboardPage({ role }) {
  const isAdmin = role === 'ADMIN';
  const { authorized } = useAuth();
  const [params, setParams] = useSearchParams();

  const [students, setStudents] = useState([]);
  const [branchLabel, setBranchLabel] = useState('');
  const [availableBranches, setAvailableBranches] = useState([]);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [branchFilter, setBranchFilter] = useState(params.get('branch') || '');
  const [sectionFilter, setSectionFilter] = useState(params.get('section') || '');
  const [yearFilter, setYearFilter] = useState(params.get('year') || '');
  const [minCgpa, setMinCgpa] = useState(params.get('minCgpa') || '');
  const [search, setSearch] = useState('');
  const [metric, setMetric] = useState(METRICS.some(m => m.key === params.get('metric')) ? params.get('metric') : 'skillScore');
  const [topN, setTopN] = useState(() => {
    const raw = Number.parseInt(params.get('top') || '0', 10);
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  });
  const [customTop, setCustomTop] = useState('');
  const [linkedOnly, setLinkedOnly] = useState(true);
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedProjects, setSelectedProjects] = useState([]);
  const [selectedAchievements, setSelectedAchievements] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (isAdmin) {
        const qs = new URLSearchParams();
        if (branchFilter) qs.set('branch', branchFilter);
        if (sectionFilter) qs.set('section', sectionFilter);
        const [res, ov] = await Promise.all([
          authorized('/admin/students' + (qs.toString() ? '?' + qs.toString() : '')),
          authorized('/admin/overview'),
        ]);
        setStudents(res.students || []);
        setAvailableBranches((ov.branches || []).map(b => b.branch));
        const loadedSections = res.sections?.length
          ? res.sections
          : Array.from(new Set((res.students || []).map(s => s.section).filter(Boolean))).sort();
        if (!sectionFilter) setSections(loadedSections);
        else setSections(prev => Array.from(new Set([...prev, ...loadedSections])).sort());
      } else {
        const qs = new URLSearchParams();
        if (sectionFilter) qs.set('section', sectionFilter);
        const res = await authorized('/hod/students' + (qs.toString() ? '?' + qs.toString() : ''));
        setBranchLabel(res.branch || '');
        setSections(res.sections || []);
        setStudents(res.students || []);
      }
      setPage(1);
    } catch (err) {
      setError(err.message || 'Could not load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [authorized, isAdmin, branchFilter, sectionFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const activeMetric = METRICS.find(m => m.key === metric) || METRICS[0];

  const { rankedAll, filteredEntries, displayedEntries, rankedCount, unrankedCount } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minCgpaNum = minCgpa !== '' && Number.isFinite(Number(minCgpa)) ? Number(minCgpa) : null;
    const scoped = students.filter(s => {
      if (yearFilter && String(s.year || '') !== yearFilter) return false;
      if (minCgpaNum !== null) {
        if (!hasValidCgpa(s) || Number(s.cgpa) < minCgpaNum) return false;
      }
      return true;
    });
    const allRanked = rankStudents(scoped, metric);
    const rankedOnlyCount = allRanked.filter(e => e.isRanked).length;
    const unrankedOnlyCount = allRanked.length - rankedOnlyCount;

    const afterLink = linkedOnly ? allRanked.filter(e => e.isRanked) : allRanked;
    const afterSearch = q
      ? afterLink.filter(e =>
          [e.student.rollNumber, e.student.fullName, e.student.branch, e.student.section]
            .some(v => String(v || '').toLowerCase().includes(q))
        )
      : afterLink;
    const sliced = topN > 0 ? afterSearch.slice(0, topN) : afterSearch;

    return {
      rankedAll: allRanked,
      filteredEntries: afterSearch,
      displayedEntries: sliced,
      rankedCount: rankedOnlyCount,
      unrankedCount: unrankedOnlyCount,
    };
  }, [students, metric, linkedOnly, search, topN, yearFilter, minCgpa]);

  useEffect(() => {
    setPage(1);
  }, [metric, linkedOnly, search, topN, yearFilter, minCgpa]);

  function applyTop(n) {
    setTopN(n);
    if (TOP_PRESETS.includes(n)) setCustomTop('');
    const next = new URLSearchParams(params);
    if (n > 0) next.set('top', String(n));
    else next.delete('top');
    setParams(next);
  }

  function applyCustomTop(e) {
    e.preventDefault();
    const n = Number.parseInt(customTop, 10);
    if (Number.isFinite(n) && n > 0) {
      applyTop(n);
    } else if (customTop.trim() === '') {
      applyTop(0);
    }
  }

  function selectBranch(b) {
    setBranchFilter(b);
    const next = new URLSearchParams(params);
    if (b) next.set('branch', b);
    else next.delete('branch');
    setParams(next);
  }

  function selectSection(sec) {
    setSectionFilter(sec);
    const next = new URLSearchParams(params);
    if (sec) next.set('section', sec);
    else next.delete('section');
    setParams(next);
  }

  function selectYear(yr) {
    setYearFilter(yr);
    const next = new URLSearchParams(params);
    next.delete('semester');
    if (yr) next.set('year', yr);
    else next.delete('year');
    setParams(next);
  }

  function selectMetric(nextMetric) {
    setMetric(nextMetric);
    const next = new URLSearchParams(params);
    if (nextMetric && nextMetric !== 'skillScore') next.set('metric', nextMetric);
    else next.delete('metric');
    setParams(next);
  }

  function selectMinCgpa(val) {
    setMinCgpa(val);
    const next = new URLSearchParams(params);
    if (val) next.set('minCgpa', val);
    else next.delete('minCgpa');
    setParams(next);
  }

  function toggleOne(userId) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  function selectAllDisplayed() {
    setSelectedIds(new Set(displayedEntries.map(e => e.student.userId)));
    setNotice(`Selected ${displayedEntries.length} ${displayedEntries.length === 1 ? 'student' : 'students'} from current shortlist.`);
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  const allDisplayedSelected =
    displayedEntries.length > 0 && displayedEntries.every(e => selectedIds.has(e.student.userId));

  function toggleAllDisplayed() {
    if (allDisplayedSelected) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        for (const e of displayedEntries) next.delete(e.student.userId);
        return next;
      });
    } else {
      selectAllDisplayed();
    }
  }

  const selectedEntries = useMemo(() => {
    if (selectedIds.size === 0) return [];
    return rankedAll.filter(e => selectedIds.has(e.student.userId));
  }, [rankedAll, selectedIds]);

  const realSelectedEmails = useMemo(
    () => selectedEntries.map(e => e.student.email).filter(isRealEmail),
    [selectedEntries]
  );

  async function copySelectedRolls() {
    const rolls = selectedEntries.map(e => e.student.rollNumber).filter(Boolean).join(', ');
    if (!rolls) {
      setNotice('No roll numbers found for selected students.');
      return;
    }
    try {
      await navigator.clipboard.writeText(rolls);
      setNotice(`Copied ${selectedEntries.length} roll numbers to clipboard.`);
    } catch {
      setError('Clipboard permission denied.');
    }
  }

  async function copySelectedEmails() {
    if (!realSelectedEmails.length) {
      setNotice('None of the selected students have an official email yet (placeholder emails skipped).');
      return;
    }
    try {
      await navigator.clipboard.writeText(realSelectedEmails.join(', '));
      setNotice(`Copied ${realSelectedEmails.length} official email${realSelectedEmails.length === 1 ? '' : 's'} to clipboard.`);
    } catch {
      setError('Clipboard permission denied.');
    }
  }

  function exportList(entries, label) {
    if (!entries.length) return;
    const scopeSlug = isAdmin ? (branchFilter || 'college') : (branchLabel || 'branch');
    const secSlug = sectionFilter ? `-sec-${sectionFilter}` : '';
    const file = `rvrjc-${scopeSlug}${secSlug}-${label}-${metric}.csv`.toLowerCase();
    downloadCsv(entries, file);
    setNotice(`Exported ${entries.length} student${entries.length === 1 ? '' : 's'} to ${file}.`);
  }

  async function openStudent(userId) {
    if (!userId) return;
    setSelectedStudent(null);
    setSelectedProjects([]);
    setSelectedAchievements([]);
    setDetailError('');
    setDetailLoading(true);
    try {
      const endpoint = isAdmin ? `/admin/students/${encodeURIComponent(userId)}` : `/hod/students/${encodeURIComponent(userId)}`;
      const res = await authorized(endpoint);
      setSelectedStudent(res.student);
      setSelectedProjects(res.projects || []);
      setSelectedAchievements(res.achievements || []);
    } catch (err) {
      setDetailError(err.message || 'Could not load student details.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function resetSingleStudent(roll) {
    setNotice('');
    setError('');
    try {
      await authorized(`/admin/students/${encodeURIComponent(roll)}/reset-password`, { method: 'POST', body: {} });
      setNotice(`Password for ${roll} reset to the current common default password.`);
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }

  const sectionChoices = Array.from(new Set([...sections, sectionFilter].filter(Boolean))).sort();

  const branchChoices = Array.from(new Set([...availableBranches, ...BRANCHES])).sort();
  const visible = displayedEntries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const podium = rankedAll.filter(e => e.isRanked).slice(0, 3);
  const topLabel = topN > 0 ? `top-${topN}` : 'all';
  const heading = isAdmin
    ? (branchFilter ? `${branchFilter} Rankings` : 'College Rankings')
    : (branchLabel ? `${branchLabel} Rankings` : 'Department Rankings');

  const mailtoHref = realSelectedEmails.length
    ? `mailto:?bcc=${encodeURIComponent(realSelectedEmails.join(','))}&subject=${encodeURIComponent('SkillKrama — Selected Students Notice')}`
    : '';

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>{heading}</h1>
          <p>Shortlist Top 10, Top 25, Top 50, or Top 100 by CGPA or coding metric.</p>
        </div>
        <div className="sb-compact-right">
          <span className="sb-stat-badge">
            <span>RANKED</span>
            <strong>{fmtNum(rankedCount)}</strong>
          </span>
          <span className="sb-stat-badge">
            <span>SHOWN</span>
            <strong>{fmtNum(displayedEntries.length)}</strong>
          </span>
          <button
            type="button"
            className="secondary"
            onClick={selectAllDisplayed}
            disabled={displayedEntries.length === 0}
          >
            ☑ Select {topN > 0 ? `Top ${displayedEntries.length}` : `All ${displayedEntries.length}`}
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => exportList(displayedEntries, topLabel)}
            disabled={displayedEntries.length === 0}
          >
            ↓ Export {topN > 0 ? `Top ${displayedEntries.length}` : 'List'} CSV
          </button>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      {/* Controls Card */}
      <section className="sb-card sb-lb-controls">
        <div className="sb-lb-row sb-lb-row-split">
          <div className="sb-lb-inline-group">
            <span className="sb-lb-label">Shortlist</span>
            <div className="sb-segmented" role="tablist" aria-label="Select top N students">
              {TOP_PRESETS.map(n => (
                <button
                  key={n}
                  type="button"
                  role="tab"
                  aria-pressed={topN === n}
                  onClick={() => applyTop(n)}
                >
                  {n === 0 ? `All (${filteredEntries.length})` : `Top ${n}`}
                </button>
              ))}
            </div>
            <form className="sb-custom-top" onSubmit={applyCustomTop}>
              <input
                type="number"
                min="1"
                max="5000"
                className="input"
                placeholder="N…"
                aria-label="Custom top N count"
                value={customTop}
                onChange={e => setCustomTop(e.target.value)}
              />
              <button type="submit" className="sb-link-pill">Apply</button>
            </form>
          </div>

          <div className="sb-lb-inline-group">
            <span className="sb-lb-label">Rank By</span>
            <div className="sb-segmented" role="tablist" aria-label="Rank students by metric">
              {METRICS.map(m => (
                <button
                  key={m.key}
                  type="button"
                  role="tab"
                  title={m.label}
                  aria-pressed={metric === m.key}
                  onClick={() => selectMetric(m.key)}
                >
                  {m.pill || m.short}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="sb-lb-row sb-lb-row-split">
          <div className="sb-filter-controls">
            <div className="sb-lb-inline-group">
              <span className="sb-lb-label">Year</span>
              <div className="sb-segmented" role="tablist" aria-label="Filter by year">
                <button type="button" role="tab" aria-pressed={yearFilter === ''} onClick={() => selectYear('')}>
                  All
                </button>
                {YEARS.map(yr => (
                  <button
                    key={yr}
                    type="button"
                    role="tab"
                    aria-pressed={yearFilter === String(yr)}
                    onClick={() => selectYear(String(yr))}
                  >
                    Y{yr}
                  </button>
                ))}
              </div>
            </div>

            <div className="sb-lb-inline-group">
              <span className="sb-lb-label">CGPA</span>
              <div className="sb-segmented" role="tablist" aria-label="Filter by minimum CGPA">
                {MIN_CGPA_PRESETS.map(p => (
                  <button
                    key={p.value || 'all'}
                    type="button"
                    role="tab"
                    aria-pressed={minCgpa === p.value}
                    onClick={() => selectMinCgpa(p.value)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {isAdmin && (
              <div className="sb-segmented" role="tablist" aria-label="Filter by branch">
                <button type="button" role="tab" aria-pressed={branchFilter === ''} onClick={() => selectBranch('')}>
                  All Branches
                </button>
                {branchChoices.filter(b => availableBranches.includes(b) || b === branchFilter).map(b => (
                  <button key={b} type="button" role="tab" aria-pressed={branchFilter === b} onClick={() => selectBranch(b)}>
                    {b}
                  </button>
                ))}
              </div>
            )}

            <select
              className="input sb-lb-select"
              aria-label="Filter by section"
              value={sectionFilter}
              onChange={e => selectSection(e.target.value)}
            >
              <option value="">All Sections</option>
              {sectionChoices.map(sec => (
                <option key={sec} value={sec}>Section {sec}</option>
              ))}
            </select>

            <div className="sb-segmented" role="tablist" aria-label="Linked filter">
              <button type="button" role="tab" aria-pressed={linkedOnly} onClick={() => setLinkedOnly(true)}>
                {metric === 'cgpa' ? `CGPA (${rankedCount})` : `Linked (${rankedCount})`}
              </button>
              <button type="button" role="tab" aria-pressed={!linkedOnly} onClick={() => setLinkedOnly(false)}>
                + Unranked ({unrankedCount})
              </button>
            </div>
          </div>

          <input
            className="input sb-lb-search"
            type="search"
            placeholder="Search roll no or name…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </section>

      {/* Podium */}
      {!loading && podium.length > 0 && (
        <section className="sb-podium-grid" aria-label="Top 3 leaders">
          {podium.map((entry, idx) => {
            const s = entry.student;
            const rankClass = `sb-rank-${Math.min(entry.rank || idx + 1, 3)}`;
            return (
              <article
                key={s.userId}
                className={`sb-podium-card ${rankClass} sb-row-clickable`}
                onClick={() => openStudent(s.userId)}
              >
                <div className="spread">
                  <span className="sb-medal">
                    #{entry.rank} {entry.isTied ? '· Tied' : ''}
                  </span>
                  <span className="sb-score-chip">
                    {formatMetricValue(entry.value, activeMetric)} {activeMetric.short}
                  </span>
                </div>
                <div className="sb-podium-person">
                  <span className="sb-avatar lg">{initialsOf(s.fullName)}</span>
                  <div className="sb-identity-copy">
                    <b>{s.fullName}</b>
                    <small>
                      {s.rollNumber || '—'} · {s.branch || branchLabel}{s.section ? ` / ${s.section}` : ''}
                      {s.year ? ` · Year ${s.year}` : ''}
                      {hasValidCgpa(s) ? ` · CGPA ${Number(s.cgpa).toFixed(2)}` : ''}
                    </small>
                  </div>
                </div>
                <div className="sb-podium-stats">
                  <span><b>{fmtNum(s.skillScore)}</b>Score</span>
                  <span><b>{fmtNum(s.totalProblemsSolved)}</b>Solved</span>
                  <span><b>{fmtNum(s.totalContestsAttended)}</b>Contests</span>
                  <span><b>{fmtNum(s.consistencyStreak)}d</b>Streak</span>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Selection Bar */}
      {selectedEntries.length > 0 && (
        <section className="sb-select-bar" role="region" aria-label="Selected students actions">
          <div className="sb-select-info">
            <strong>{selectedEntries.length} selected</strong>
            <span className="sb-muted">
              {realSelectedEmails.length > 0
                ? `${realSelectedEmails.length} with official email`
                : 'No official emails on selected rows yet'}
            </span>
          </div>
          <div className="sb-hero-actions">
            {mailtoHref && (
              <a className="primary" href={mailtoHref}>
                ✉ Email Selected ({realSelectedEmails.length})
              </a>
            )}
            <button type="button" className="secondary" onClick={copySelectedEmails}>
              Copy Emails
            </button>
            <button type="button" className="secondary" onClick={copySelectedRolls}>
              Copy Roll Nos
            </button>
            <button type="button" className="primary" onClick={() => exportList(selectedEntries, `selected-${selectedEntries.length}`)}>
              ↓ Export Selected CSV
            </button>
            <button type="button" className="secondary" onClick={clearSelection}>
              Clear
            </button>
          </div>
        </section>
      )}

      {/* Table */}
      <section className="sb-card">
        {loading ? (
          <div className="sb-loading">Loading rankings…</div>
        ) : displayedEntries.length === 0 ? (
          <div className="sb-empty-state">
            <h3>No students match this shortlist</h3>
            <p className="sb-muted">
              {linkedOnly && unrankedCount > 0
                ? (metric === 'cgpa'
                    ? 'No students with CGPA match this filter yet. Switch to "+ Unranked" to view missing CGPA rows.'
                    : 'No linked students match yet. Switch to "+ Unranked" to view pending accounts.')
                : 'Adjust your search query or branch/section/CGPA filters above.'}
            </p>
            {linkedOnly && unrankedCount > 0 && (
              <button type="button" className="secondary sb-inline-btn" onClick={() => setLinkedOnly(false)}>
                Show All ({unrankedCount} unranked)
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th className="sb-check-col">
                      <input
                        type="checkbox"
                        aria-label="Select all students in current shortlist"
                        checked={allDisplayedSelected}
                        onChange={toggleAllDisplayed}
                      />
                    </th>
                    <th>Rank</th>
                    <th>Roll No</th>
                    <th>Student Name</th>
                    <th>{isAdmin ? 'Branch / Sec' : 'Sec'}</th>
                    <th>Year</th>
                    <th className={metric === 'cgpa' ? 'sb-th-active' : ''}>CGPA</th>
                    <th className={metric === 'skillScore' ? 'sb-th-active' : ''}>Score</th>
                    <th className={metric === 'totalProblemsSolved' ? 'sb-th-active' : ''}>Solved</th>
                    <th className={metric === 'totalContestsAttended' ? 'sb-th-active' : ''}>Contests</th>
                    <th className={metric === 'consistencyStreak' ? 'sb-th-active' : ''}>Streak</th>
                    <th className={['leetcodeRating', 'codechefRating', 'codeforcesRating'].includes(metric) ? 'sb-th-active' : ''}>LC / CC / CF</th>
                    <th className={metric === 'githubContributions' ? 'sb-th-active' : ''}>GitHub</th>
                    <th>Portfolio</th>
                    <th>Handles</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(entry => {
                    const s = entry.student;
                    const checked = selectedIds.has(s.userId);
                    const hasHandles = (s.connectedCount || 0) > 0;
                    return (
                      <tr
                        key={s.userId}
                        className={`sb-row-clickable${checked ? ' sb-row-selected' : ''}${entry.isRanked ? '' : ' sb-row-unranked'}`}
                        onClick={() => openStudent(s.userId)}
                      >
                        <td className="sb-check-col" onClick={e => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${s.fullName}`}
                            checked={checked}
                            onChange={() => toggleOne(s.userId)}
                          />
                        </td>
                        <td>
                          {entry.isRanked ? (
                            <span className="sb-rank-cell">
                              <strong>#{entry.rank}</strong>
                              {entry.isTied && <span className="sb-tied-badge">Tied</span>}
                            </span>
                          ) : (
                            <span className="sb-status sb-status-unranked">Unranked</span>
                          )}
                        </td>
                        <td><strong>{s.rollNumber || '—'}</strong></td>
                        <td className="sb-col-name" title={s.fullName}>{s.fullName}</td>
                        <td>{isAdmin ? `${s.branch || '—'}${s.section ? ` / ${s.section}` : ''}` : (s.section || '—')}</td>
                        <td className="sb-nowrap">
                          {s.year ? `Y${s.year}` : '—'}
                        </td>
                        <td className={`sb-nowrap${metric === 'cgpa' ? ' sb-td-active' : ''}`}>
                          {hasValidCgpa(s)
                            ? (metric === 'cgpa' ? <strong>{Number(s.cgpa).toFixed(2)}</strong> : Number(s.cgpa).toFixed(2))
                            : '—'}
                        </td>
                        <td className={metric === 'skillScore' ? 'sb-td-active' : ''}>
                          <strong>{hasHandles || s.skillScore > 0 ? fmtNum(s.skillScore) : '—'}</strong>
                        </td>
                        <td className={metric === 'totalProblemsSolved' ? 'sb-td-active' : ''}>
                          {hasHandles ? fmtNum(s.totalProblemsSolved) : '—'}
                        </td>
                        <td className={metric === 'totalContestsAttended' ? 'sb-td-active' : ''}>
                          {hasHandles ? fmtNum(s.totalContestsAttended) : '—'}
                        </td>
                        <td className={metric === 'consistencyStreak' ? 'sb-td-active' : ''}>
                          {hasHandles ? `${fmtNum(s.consistencyStreak)}d` : '—'}
                        </td>
                        <td className={`sb-nowrap${['leetcodeRating', 'codechefRating', 'codeforcesRating'].includes(metric) ? ' sb-td-active' : ''}`}>
                          {hasHandles
                            ? `${s.leetcodeRating || '—'} / ${s.codechefRating || '—'} / ${s.codeforcesRating || '—'}`
                            : '—'}
                        </td>
                        <td className={metric === 'githubContributions' ? 'sb-td-active' : ''}>
                          {hasHandles ? fmtNum(s.githubContributions) : '—'}
                        </td>
                        <td className="sb-nowrap">
                          {(s.achievementsCount || 0) + (s.certificatesCount || 0) + (s.projectsCount || 0) > 0 ? (
                            <span className="sb-chip-row">
                              {s.achievementsCount > 0 && <span className="sb-mini-chip">{s.achievementsCount} Ach</span>}
                              {s.certificatesCount > 0 && <span className="sb-mini-chip">{s.certificatesCount} Cert</span>}
                              {s.projectsCount > 0 && <span className="sb-mini-chip">{s.projectsCount} Proj</span>}
                            </span>
                          ) : '—'}
                        </td>
                        <td>
                          <span className={`sb-status ${hasHandles ? 'sb-status-synced' : 'sb-status-unranked'}`}>
                            {hasHandles ? `${s.connectedCount} linked` : 'Unranked'}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="sb-link-pill"
                            onClick={e => {
                              e.stopPropagation();
                              openStudent(s.userId);
                            }}
                          >
                            View →
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={page}
              totalItems={displayedEntries.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="students"
            />
          </>
        )}
      </section>

      {(selectedStudent || detailLoading || detailError) && (() => {
        const isCollegeScoreBoard = isAdmin && !branchFilter && !sectionFilter && !yearFilter && !minCgpa && metric === 'skillScore';
        const matchedEntry = isCollegeScoreBoard && selectedStudent
          ? rankedAll.find(e => String(e.student?.userId) === String(selectedStudent.userId))
          : null;
        return (
          <StudentDetailDrawer
            student={selectedStudent}
            projects={selectedProjects}
            achievements={selectedAchievements}
            rank={matchedEntry?.isRanked ? matchedEntry.rank : null}
            totalStudents={isCollegeScoreBoard ? rankedAll.length : 0}
            loading={detailLoading}
            error={detailError}
            onClose={() => {
              setSelectedStudent(null);
              setSelectedProjects([]);
              setSelectedAchievements([]);
              setDetailError('');
              setDetailLoading(false);
            }}
            onResetPassword={isAdmin ? resetSingleStudent : undefined}
          />
        );
      })()}
    </main>
  );
}
