import { useCallback, useEffect, useState } from 'react';
import RoleDashboard from '../../../components/common/RoleDashboard.jsx';
import { useAuth } from '../../../hooks/useAuth.js';

export default function HODDashboard() {
  const { authorized, authorizedFetch } = useAuth();
  const [branch, setBranch] = useState('');
  const [summary, setSummary] = useState(null);
  const [sections, setSections] = useState([]);
  const [students, setStudents] = useState([]);
  const [section, setSection] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (sec = '', q = '') => {
    setError('');
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (sec) qs.set('section', sec);
      if (q.trim()) qs.set('q', q.trim());
      const res = await authorized('/hod/students' + (qs.toString() ? '?' + qs.toString() : ''));
      setBranch(res.branch);
      setSummary(res.summary);
      setSections(res.sections || []);
      setStudents(res.students || []);
    } catch (err) {
      setError(err.message || 'Could not load department students.');
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => {
    const t = setTimeout(() => load(section, search), 180);
    return () => clearTimeout(t);
  }, [section, search, load]);

  async function exportCsv() {
    setError('');
    try {
      const res = await authorizedFetch('/hod/students/export');
      if (!res.ok) throw new Error('Could not export CSV report.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rvrjc-${(branch || 'branch').toLowerCase()}-students.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <RoleDashboard role="HOD">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="eyebrow">RVR &amp; JC · Department View</p>
            <h2 className="text-2xl font-bold">
              {branch ? `${branch} Department Students` : 'Department Students'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Showing only students assigned to your department ({branch || 'unassigned'}).
            </p>
          </div>
          <button type="button" className="primary" onClick={exportCsv} disabled={!branch || !students.length}>
            ↓ Export {branch || 'Branch'} CSV
          </button>
        </div>

        {error && <p role="alert" className="error">{error}</p>}

        {summary && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl bg-[#061b3d] p-4 text-white">
              <div className="text-xs text-sky-200">Total Students</div>
              <div className="text-2xl font-extrabold">{summary.totalStudents}</div>
            </div>
            <div className="rounded-xl bg-sky-50 p-4">
              <div className="text-xs text-slate-600">Connected</div>
              <div className="text-2xl font-extrabold text-emerald-700">{summary.connectedStudents}</div>
            </div>
            <div className="rounded-xl bg-sky-50 p-4">
              <div className="text-xs text-slate-600">Not Connected</div>
              <div className="text-2xl font-extrabold text-amber-700">{summary.unconnectedStudents}</div>
            </div>
            <div className="rounded-xl bg-sky-50 p-4">
              <div className="text-xs text-slate-600">Total Solved</div>
              <div className="text-2xl font-extrabold text-[#061b3d]">{summary.totalProblemsSolved.toLocaleString('en-IN')}</div>
            </div>
            <div className="rounded-xl bg-sky-50 p-4">
              <div className="text-xs text-slate-600">Contests Written</div>
              <div className="text-2xl font-extrabold text-[#061b3d]">{summary.totalContestsAttended.toLocaleString('en-IN')}</div>
            </div>
            <div className="rounded-xl bg-sky-50 p-4">
              <div className="text-xs text-slate-600">Top Score</div>
              <div className="text-2xl font-extrabold text-[#061b3d]">{summary.topSkillScore.toLocaleString('en-IN')}</div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${section === '' ? 'bg-[#061b3d] text-white' : 'bg-sky-50 text-[#061b3d]'}`}
              onClick={() => setSection('')}
            >
              All Sections ({summary?.totalStudents ?? 0})
            </button>
            {sections.map(sec => (
              <button
                key={sec}
                type="button"
                className={`rounded-full px-4 py-1.5 text-sm font-bold ${section === sec ? 'bg-[#061b3d] text-white' : 'bg-sky-50 text-[#061b3d]'}`}
                onClick={() => setSection(sec)}
              >
                Sec {sec} ({summary?.sectionCounts?.[sec] ?? 0})
              </button>
            ))}
          </div>
          <input
            className="input max-w-xs"
            type="search"
            placeholder="Search roll no or name…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr className="bg-[#061b3d] text-white">
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Roll No</th>
                <th className="px-3 py-2.5">Student Name</th>
                <th className="px-3 py-2.5">Sec</th>
                <th className="px-3 py-2.5">Score</th>
                <th className="px-3 py-2.5">Solved</th>
                <th className="px-3 py-2.5">Contests</th>
                <th className="px-3 py-2.5">Streak</th>
                <th className="px-3 py-2.5">LC / CC / CF</th>
                <th className="px-3 py-2.5">GitHub</th>
                <th className="px-3 py-2.5">Handles</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={11} className="px-3 py-6 text-center text-slate-500">Loading {branch} students…</td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan={11} className="px-3 py-6 text-center text-slate-500">No students found.</td></tr>
              ) : (
                students.map((s, idx) => (
                  <tr key={s.userId} className="border-b border-slate-100 hover:bg-sky-50">
                    <td className="px-3 py-2 font-semibold">{idx + 1}</td>
                    <td className="px-3 py-2 font-bold text-[#061b3d]">{s.rollNumber || '—'}</td>
                    <td className="px-3 py-2">{s.fullName}</td>
                    <td className="px-3 py-2">{s.section || '—'}</td>
                    <td className="px-3 py-2 font-bold">{s.skillScore}</td>
                    <td className="px-3 py-2">{s.totalProblemsSolved}</td>
                    <td className="px-3 py-2">{s.totalContestsAttended}</td>
                    <td className="px-3 py-2">{s.consistencyStreak}d</td>
                    <td className="px-3 py-2">{s.leetcodeRating || '—'} / {s.codechefRating || '—'} / {s.codeforcesRating || '—'}</td>
                    <td className="px-3 py-2">{s.githubContributions}</td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${s.connectedCount > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                        {s.connectedCount} linked
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </RoleDashboard>
  );
}
