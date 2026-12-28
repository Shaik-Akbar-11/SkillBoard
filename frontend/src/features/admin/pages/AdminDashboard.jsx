import { useCallback, useEffect, useState } from 'react';
import RoleDashboard from '../../../components/common/RoleDashboard.jsx';
import { useAuth } from '../../../hooks/useAuth.js';
import { validatePassword } from '../../auth/auth.validation.js';
import { BRANCHES } from '../../student/studentConstants.js';

export default function AdminDashboard() {
  const { authorized, authorizedFetch } = useAuth();
  const [overview, setOverview] = useState(null);
  const [form, setForm] = useState({ fullName: '', email: '', branch: 'CSM', password: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Excel Dataset Import
  const [file, setFile] = useState(null);
  const [resetPasswords, setResetPasswords] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const [importErr, setImportErr] = useState('');

  // Common Default Password
  const [defaultPw, setDefaultPw] = useState('');
  const [applyAll, setApplyAll] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  // All Students roster
  const [students, setStudents] = useState([]);
  const [branchFilter, setBranchFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [search, setSearch] = useState('');
  const [rosterBusy, setRosterBusy] = useState(false);

  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });

  const loadOverview = useCallback(async () => {
    try {
      const res = await authorized('/admin/overview');
      setOverview(res);
    } catch { /* silent */ }
  }, [authorized]);

  const loadStudents = useCallback(async (q = '', branch = '', section = '') => {
    setRosterBusy(true);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (branch) qs.set('branch', branch);
      if (section) qs.set('section', section);
      const res = await authorized('/admin/students' + (qs.toString() ? '?' + qs.toString() : ''));
      setStudents(res.students || []);
    } catch { /* silent */ }
    finally { setRosterBusy(false); }
  }, [authorized]);

  useEffect(() => { loadOverview(); }, [loadOverview]);
  useEffect(() => {
    const t = setTimeout(() => loadStudents(search, branchFilter, sectionFilter), 180);
    return () => clearTimeout(t);
  }, [search, branchFilter, sectionFilter, loadStudents]);

  async function submitHod(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    const invalid = validatePassword(form.password);
    if (invalid) { setError(invalid); return; }
    setBusy(true);
    try {
      const result = await authorized('/admin/hods', {
        method: 'POST',
        body: { ...form, email: form.email.trim(), fullName: form.fullName.trim(), branch: form.branch },
      });
      setMessage(`HOD account created for ${result.email} (Branch: ${result.branch}).`);
      setForm({ fullName: '', email: '', branch: 'CSM', password: '' });
      loadOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function reassignHodBranch(hodId, nextBranch) {
    setError('');
    setMessage('');
    try {
      await authorized(`/admin/hods/${encodeURIComponent(hodId)}/branch`, {
        method: 'PUT',
        body: { branch: nextBranch },
      });
      setMessage(`HOD branch updated to ${nextBranch}.`);
      loadOverview();
    } catch (err) {
      setError(err.message);
    }
  }

  async function downloadTemplate() {
    setImportErr('');
    try {
      const res = await authorizedFetch('/admin/students/template', {
        headers: { Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
      });
      if (!res.ok) throw new Error('Sign in again to download the template.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'rvrjc-students-template.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setImportErr(err.message);
    }
  }

  async function uploadExcel(e) {
    e.preventDefault();
    setImportMsg('');
    setImportErr('');
    if (!file) { setImportErr('Choose an Excel (.xlsx / .xls / .csv) file first.'); return; }
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('resetPasswords', String(resetPasswords));
      const res = await authorized('/admin/students/import', { method: 'POST', body: fd });
      setImportMsg(`Imported ${res.totalRows} rows — ${res.created} created, ${res.updated} updated${res.skipped?.length ? `, ${res.skipped.length} skipped` : ''}.`);
      setFile(null);
      loadOverview();
      loadStudents(search, branchFilter, sectionFilter);
    } catch (err) {
      setImportErr(err.message || 'Could not import Excel file.');
    } finally {
      setImporting(false);
    }
  }

  async function saveDefaultPassword(e) {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    const invalid = validatePassword(defaultPw);
    if (invalid) { setPwErr(invalid); return; }
    setPwBusy(true);
    try {
      const res = await authorized('/admin/settings/default-password', {
        method: 'POST',
        body: { newPassword: defaultPw, applyToAllStudents: applyAll },
      });
      setPwMsg(
        res.appliedToAll
          ? `Default password updated and applied to ${res.updatedStudents} student accounts.`
          : 'Default password updated for all newly imported students.'
      );
      setDefaultPw('');
    } catch (err) {
      setPwErr(err.message);
    } finally {
      setPwBusy(false);
    }
  }

  async function resetSingleStudent(roll) {
    setImportMsg('');
    setImportErr('');
    try {
      await authorized(`/admin/students/${encodeURIComponent(roll)}/reset-password`, { method: 'POST', body: {} });
      setImportMsg(`Password for ${roll} reset to the current common default password.`);
    } catch (err) {
      setImportErr(err.message);
    }
  }

  const branchChoices = Array.from(new Set([...BRANCHES, ...(overview?.branches || []).map(b => b.branch)])).sort();

  return (
    <RoleDashboard role="ADMIN">
      <section className="space-y-4">
        <div>
          <p className="eyebrow">RVR &amp; JC · College Overview</p>
          <h2 className="text-2xl font-bold">All Branches &amp; Departments</h2>
          <p className="mt-1 text-sm text-slate-600">
            Admin manages every student and HOD across all branches. Each HOD only sees students in their assigned branch.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-[#061b3d] p-5 text-white">
            <div className="text-xs uppercase tracking-wider text-sky-200">Total Students</div>
            <div className="mt-1 text-3xl font-extrabold">{overview?.totalStudents ?? '—'}</div>
          </div>
          <div className="rounded-xl bg-sky-50 p-5">
            <div className="text-xs uppercase tracking-wider text-slate-600">Connected Students</div>
            <div className="mt-1 text-3xl font-extrabold text-emerald-700">{overview?.connectedStudents ?? '—'}</div>
          </div>
          <div className="rounded-xl bg-sky-50 p-5">
            <div className="text-xs uppercase tracking-wider text-slate-600">Department HODs</div>
            <div className="mt-1 text-3xl font-extrabold text-[#061b3d]">{overview?.totalHods ?? '—'}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(overview?.branches || []).map(b => (
            <div
              key={b.branch}
              className="rounded-xl border border-slate-200 border-l-4 border-l-[#061b3d] bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold text-[#061b3d]">{b.branch}</h3>
                <button
                  type="button"
                  className="text-xs font-bold text-sky-700 underline"
                  onClick={() => setBranchFilter(b.branch)}
                >
                  Filter →
                </button>
              </div>
              <div className="mt-2 text-2xl font-extrabold">{b.totalStudents} <span className="text-sm font-medium text-slate-500">students</span></div>
              <div className="mt-1 text-xs text-slate-600">
                Sections: {Object.entries(b.sections).map(([sec, cnt]) => `${sec}: ${cnt}`).join(' · ')}
              </div>
              <div className="mt-2 text-xs text-slate-500">
                HOD: {b.hods.length ? b.hods.map(h => h.fullName).join(', ') : 'Not assigned yet'}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">RVR &amp; JC Student Dataset (Excel)</p>
            <h2 className="text-xl font-semibold">Import Official Student Roster</h2>
            <p className="mt-1 text-sm text-slate-600">
              Upload any RVR &amp; JC branch Excel file (`.xlsx`, `.xls`, `.csv`) with <b>Roll No</b>, <b>Full Name</b>, <b>Branch</b>, <b>Section</b>, <b>Year</b>. Students are automatically routed to their branch’s HOD.
            </p>
          </div>
          <button type="button" className="secondary" onClick={downloadTemplate}>
            ↓ Download RVR &amp; JC Excel Template
          </button>
        </div>

        <form onSubmit={uploadExcel} className="mt-4 flex flex-wrap items-end gap-4">
          <label className="field flex-1 min-w-[240px]">
            Excel File
            <input type="file" accept=".xlsx,.xls,.csv" className="input" onChange={e => setFile(e.target.files?.[0] || null)} />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700 pb-3">
            <input type="checkbox" checked={resetPasswords} onChange={e => setResetPasswords(e.target.checked)} />
            Reset matched students’ passwords to default
          </label>
          <button type="submit" className="primary" disabled={importing}>
            {importing ? 'Importing…' : 'Upload & Sync Students'}
          </button>
        </form>
        {importMsg && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800" role="status">{importMsg}</p>}
        {importErr && <p className="error" role="alert">{importErr}</p>}
      </section>

      <section className="space-y-4">
        <div>
          <p className="eyebrow">Common Password</p>
          <h2 className="text-xl font-semibold">Default Student Password</h2>
          <p className="mt-1 text-sm text-slate-600">
            Default for all imported students (initially <code>SkillBoard@11</code>). Admin can change it and apply it across all students anytime.
          </p>
        </div>
        <form onSubmit={saveDefaultPassword} className="flex flex-wrap items-end gap-4">
          <label className="field flex-1 min-w-[240px]">
            New Common Password (min 12 chars)
            <input type="password" required minLength={12} maxLength={72} autoComplete="new-password" className="input" value={defaultPw} onChange={e => setDefaultPw(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700 pb-3">
            <input type="checkbox" checked={applyAll} onChange={e => setApplyAll(e.target.checked)} />
            Apply to all existing students now
          </label>
          <button type="submit" className="primary" disabled={pwBusy}>
            {pwBusy ? 'Updating…' : 'Update Default Password'}
          </button>
        </form>
        {pwMsg && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800" role="status">{pwMsg}</p>}
        {pwErr && <p className="error" role="alert">{pwErr}</p>}
      </section>

      <section id="create-hod" className="space-y-4">
        <div>
          <p className="eyebrow">Department Heads</p>
          <h2 className="text-xl font-semibold">Create HOD Account &amp; Assign Branch</h2>
          <p className="mt-2 text-sm text-slate-600">
            Each HOD only receives and views student data belonging to their assigned branch (e.g., <b>CSM</b> HOD sees all 198 CSM students).
          </p>
        </div>
        <form onSubmit={submitHod} className="space-y-4">
          <label className="field">Full name<input className="input" required minLength={2} maxLength={100} {...field('fullName')} /></label>
          <label className="field">Email address<input className="input" type="email" required maxLength={254} {...field('email')} /></label>
          <label className="field">
            Assigned Branch
            <select className="input" value={form.branch} onChange={e => setForm({ ...form, branch: e.target.value })}>
              {BRANCHES.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          </label>
          <label className="field">Initial password<input className="input" type="password" minLength={12} maxLength={72} required autoComplete="new-password" {...field('password')} /></label>
          {message && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800" role="status">{message}</p>}
          {error && <p role="alert" className="error">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? 'Creating…' : 'Create HOD'}</button>
        </form>

        {(overview?.hods || []).length > 0 && (
          <div className="pt-4 overflow-x-auto">
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-600">Existing HOD Accounts</h3>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-slate-600">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2">Assigned Branch</th>
                </tr>
              </thead>
              <tbody>
                {overview.hods.map(h => (
                  <tr key={h.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-semibold">{h.fullName}</td>
                    <td className="py-2 pr-3">{h.email}</td>
                    <td className="py-2">
                      <select
                        className="input max-w-[140px] py-1.5 text-sm"
                        value={h.branch || ''}
                        onChange={e => reassignHodBranch(h.id, e.target.value)}
                      >
                        <option value="">Unassigned</option>
                        {BRANCHES.map(b => <option key={b} value={b}>{b}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">All Students</p>
            <h2 className="text-xl font-semibold">Student Roster ({students.length})</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <select className="input w-auto py-2 text-sm" value={branchFilter} onChange={e => setBranchFilter(e.target.value)}>
              <option value="">All Branches</option>
              {branchChoices.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
            <select className="input w-auto py-2 text-sm" value={sectionFilter} onChange={e => setSectionFilter(e.target.value)}>
              <option value="">All Sections</option>
              {['A', 'B', 'C', 'D'].map(s => <option key={s} value={s}>Sec {s}</option>)}
            </select>
            <input className="input w-auto min-w-[200px] py-2 text-sm" type="search" placeholder="Search roll no or name…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr className="bg-[#061b3d] text-white">
                <th className="px-3 py-2">Roll No</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Branch / Sec</th>
                <th className="px-3 py-2">Year</th>
                <th className="px-3 py-2">Platforms</th>
                <th className="px-3 py-2">Score</th>
                <th className="px-3 py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {rosterBusy ? (
                <tr><td colSpan={7} className="py-4 text-center text-slate-500">Loading students…</td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan={7} className="py-4 text-center text-slate-500">No students match this filter.</td></tr>
              ) : (
                students.slice(0, 250).map(s => (
                  <tr key={s.userId} className="border-b border-slate-100 hover:bg-sky-50">
                    <td className="px-3 py-2 font-bold text-[#061b3d]">{s.rollNumber || '—'}</td>
                    <td className="px-3 py-2">{s.fullName}</td>
                    <td className="px-3 py-2">{s.branch || '—'}{s.section ? ` / ${s.section}` : ''}</td>
                    <td className="px-3 py-2">{s.year || '—'}</td>
                    <td className="px-3 py-2">{s.connectedCount}</td>
                    <td className="px-3 py-2 font-semibold">{s.skillScore}</td>
                    <td className="px-3 py-2">
                      {s.rollNumber && (
                        <button type="button" className="text-xs font-semibold text-blue-700 underline" onClick={() => resetSingleStudent(s.rollNumber)}>
                          Reset password
                        </button>
                      )}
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
