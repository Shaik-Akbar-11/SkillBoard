import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { BRANCHES, YEARS, fmtNum } from '../../student/studentConstants.js';
import PasswordInput from '../../../components/common/PasswordInput.jsx';
import '../../student/pages/student.css';

const TABS = [
  ['branch', 'Add Branch'],
  ['student', 'Add Student'],
  ['staff', 'Faculty / HOD / Deputy HOD'],
  ['grading', 'Grading Config'],
  ['promotion', 'Promote Semester'],
  ['reset', 'Reset Password'],
  ['import', 'Bulk Import'],
];

const GRADING_GROUPS = [
  {
    title: 'LeetCode',
    fields: [
      ['lcEasy', 'Easy'],
      ['lcMedium', 'Medium'],
      ['lcHard', 'Hard'],
      ['lcContests', 'Contests'],
      ['lcRatingFactor', 'Rating Factor'],
      ['lcBadges', 'Badges'],
    ],
  },
  {
    title: 'GeeksforGeeks',
    fields: [
      ['gfgSchool', 'School'],
      ['gfgBasic', 'Basic'],
      ['gfgEasy', 'Easy'],
      ['gfgMedium', 'Medium'],
      ['gfgHard', 'Hard'],
      ['gfgContests', 'Contests'],
    ],
  },
  {
    title: 'CodeChef',
    fields: [
      ['ccProblems', 'Problems'],
      ['ccContests', 'Contests'],
      ['ccRatingFactor', 'Rating Factor'],
      ['ccStars', 'Stars'],
      ['ccBadges', 'Badges'],
    ],
  },
  {
    title: 'Codeforces & AtCoder',
    fields: [
      ['cfProblems', 'CF Problems'],
      ['cfContests', 'CF Contests'],
      ['cfRatingFactor', 'CF Rating Factor'],
      ['acProblems', 'AC Problems'],
      ['acContests', 'AC Contests'],
      ['acRatingFactor', 'AC Rating Factor'],
    ],
  },
  {
    title: 'HackerRank & GitHub',
    fields: [
      ['hrBadges', 'HR Badges'],
      ['hrStars', 'HR Stars'],
      ['ghContributions', 'GH Contributions'],
      ['ghRepositories', 'GH Repositories'],
      ['ghStars', 'GH Stars'],
    ],
  },
  {
    title: 'Consistency, Achievements & Projects',
    fields: [
      ['streakPoints', 'Streak / day'],
      ['activeDayPoints', 'Active Day'],
      ['achievementMerit', 'Merit Achievement'],
      ['certificationPoints', 'Certificate'],
      ['achievementParticipation', 'Participation'],
      ['projectPoints', 'Project'],
    ],
  },
];

export default function AdminManagePage() {
  const { authorized } = useAuth();
  const [tab, setTab] = useState('branch');
  const [departments, setDepartments] = useState([]);
  const [staff, setStaff] = useState([]);
  const [grading, setGrading] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Forms
  const [branchForm, setBranchForm] = useState({ code: '', name: '' });
  const [studentForm, setStudentForm] = useState({ rollNumber: '', fullName: '', branch: 'CSM', section: 'A', year: '1', semester: '1', cgpa: '', email: '' });
  const [staffForm, setStaffForm] = useState({ fullName: '', email: '', branch: 'CSM', role: 'FACULTY', password: '' });
  const [promoForm, setPromoForm] = useState({ fromSemester: '1', toSemester: '2', branch: '', section: '' });
  const [promoPreview, setPromoPreview] = useState(null);
  const [resetForm, setResetForm] = useState({ identifier: '', newPassword: '' });

  const loadMeta = useCallback(async () => {
    try {
      const [dRes, sRes, gRes] = await Promise.all([
        authorized('/admin/departments'),
        authorized('/admin/staff'),
        authorized('/admin/grading-config'),
      ]);
      setDepartments(dRes.departments || []);
      setStaff(sRes.staff || []);
      setGrading(gRes.config || {});
    } catch (err) {
      setError(err.message || 'Could not load management configuration.');
    }
  }, [authorized]);

  useEffect(() => { loadMeta(); }, [loadMeta]);

  const branchChoices = Array.from(new Set([...departments.map(d => d.code), ...BRANCHES])).sort();

  async function submitBranch(e) {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const res = await authorized('/admin/departments', { method: 'POST', body: branchForm });
      setNotice(`Branch "${res.department.code} — ${res.department.name}" saved.`);
      setBranchForm({ code: '', name: '' });
      loadMeta();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function removeBranch(code) {
    setError(''); setNotice('');
    try {
      await authorized(`/admin/departments/${encodeURIComponent(code)}`, { method: 'DELETE' });
      setNotice(`Branch ${code} removed from catalog.`);
      loadMeta();
    } catch (err) { setError(err.message); }
  }

  async function submitStudent(e) {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      await authorized('/admin/students', { method: 'POST', body: studentForm });
      setNotice(`Student ${studentForm.rollNumber.toUpperCase()} saved.`);
      setStudentForm({ ...studentForm, rollNumber: '', fullName: '', email: '' });
      loadMeta();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function submitStaff(e) {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const res = await authorized('/admin/staff', { method: 'POST', body: staffForm });
      setNotice(`${res.user.role} account created for ${res.user.email} (${res.user.branch}).`);
      setStaffForm({ ...staffForm, fullName: '', email: '', password: '' });
      loadMeta();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function saveGrading(e) {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const res = await authorized('/admin/grading-config', {
        method: 'PUT',
        body: { config: grading, recalculateAll: true },
        timeoutMs: 45_000,
      });
      setGrading(res.config);
      setNotice(`Grading configuration saved and recalculated for ${res.recalculated} students.`);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function previewPromotion() {
    setError(''); setNotice('');
    try {
      const res = await authorized('/admin/promote-semester', {
        method: 'POST',
        body: { ...promoForm, dryRun: true },
      });
      setPromoPreview(res);
    } catch (err) { setError(err.message); }
  }

  async function runPromotion(e) {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const res = await authorized('/admin/promote-semester', {
        method: 'POST',
        body: { ...promoForm, dryRun: false },
        timeoutMs: 45_000,
      });
      setPromoPreview(null);
      setNotice(`Promoted ${res.promotedCount} student${res.promotedCount === 1 ? '' : 's'} from Sem ${res.fromSemester} to Sem ${res.toSemester} (Year ${res.nextYear}).`);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function submitReset(e) {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const res = await authorized('/admin/users/reset-password', { method: 'POST', body: resetForm });
      setNotice(`Password reset for ${res.rollNumber || res.email} (${res.role}).`);
      setResetForm({ identifier: '', newPassword: '' });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>User Management &amp; Configuration</h1>
          <p>Manage branches, students, faculty, HODs, Deputy HODs, grading weights, semester promotions, and passwords.</p>
        </div>
      </header>

      <section className="sb-card sb-lb-controls">
        <div className="sb-segmented" role="tablist" aria-label="Management section">
          {TABS.map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-pressed={tab === key} onClick={() => { setTab(key); setError(''); setNotice(''); }}>
              {label}
            </button>
          ))}
        </div>
      </section>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      {tab === 'branch' && (
        <div className="sb-profile-top-grid">
          <section className="sb-card">
            <h2>Add Branch</h2>
            <form className="sb-form-grid sb-mt" onSubmit={submitBranch}>
              <label className="field">
                Department Code *
                <input className="input" required minLength={2} maxLength={20} placeholder="Enter department code" value={branchForm.code} onChange={e => setBranchForm({ ...branchForm, code: e.target.value })} />
              </label>
              <label className="field">
                Department Name *
                <input className="input" required minLength={2} maxLength={120} placeholder="Enter department name" value={branchForm.name} onChange={e => setBranchForm({ ...branchForm, name: e.target.value })} />
              </label>
              <div className="sb-form-actions" style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="primary" disabled={busy}>{busy ? 'Saving…' : 'Submit'}</button>
              </div>
            </form>
          </section>

          <section className="sb-card">
            <h2>Departments ({departments.length})</h2>
            <div className="table-scroll sb-mt">
              <table>
                <thead><tr><th>Code</th><th>Name</th><th>Students</th><th>Action</th></tr></thead>
                <tbody>
                  {departments.map(d => (
                    <tr key={d.code}>
                      <td><strong>{d.code}</strong></td>
                      <td>{d.name}</td>
                      <td>{d.studentCount}</td>
                      <td>
                        {!d.derived ? (
                          <button type="button" className="sb-link-pill sb-pill-danger" onClick={() => removeBranch(d.code)}>Remove</button>
                        ) : <span className="sb-muted">Active</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'student' && (
        <section className="sb-card">
          <h2>Add Student</h2>
          <form className="sb-form-grid sb-mt" onSubmit={submitStudent}>
            <label className="field">Roll Number *<input className="input" required placeholder="e.g. Y24CM199" value={studentForm.rollNumber} onChange={e => setStudentForm({ ...studentForm, rollNumber: e.target.value })} /></label>
            <label className="field">Full Name *<input className="input" required placeholder="Enter full name" value={studentForm.fullName} onChange={e => setStudentForm({ ...studentForm, fullName: e.target.value })} /></label>
            <label className="field">Department<select className="input" value={studentForm.branch} onChange={e => setStudentForm({ ...studentForm, branch: e.target.value })}>{branchChoices.map(b => <option key={b} value={b}>{b}</option>)}</select></label>
            <label className="field">Section<select className="input" value={studentForm.section} onChange={e => setStudentForm({ ...studentForm, section: e.target.value })}>{['A', 'B', 'C', 'D'].map(s => <option key={s} value={s}>{s}</option>)}</select></label>
            <label className="field">Year<select className="input" value={studentForm.year} onChange={e => { const yr = e.target.value; setStudentForm({ ...studentForm, year: yr, semester: String(Number(yr) * 2 - 1) }); }}>{YEARS.map(y => <option key={y} value={y}>Year {y}</option>)}</select></label>
            <label className="field">CGPA (optional)<input className="input" type="number" step="0.01" min="0" max="10" placeholder="e.g. 8.75" value={studentForm.cgpa} onChange={e => setStudentForm({ ...studentForm, cgpa: e.target.value })} /></label>
            <label className="field">Email (optional)<input className="input" type="email" placeholder="student@rvrjc.edu" value={studentForm.email} onChange={e => setStudentForm({ ...studentForm, email: e.target.value })} /></label>
            <div className="sb-form-actions" style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="primary" disabled={busy}>{busy ? 'Adding…' : '+ Add Student'}</button>
            </div>
          </form>
        </section>
      )}

      {tab === 'staff' && (
        <div className="sb-profile-top-grid">
          <section className="sb-card">
            <h2>Add Faculty / HOD / Deputy HOD</h2>
            <form className="sb-form-grid sb-mt" onSubmit={submitStaff}>
              <label className="field">Role<select className="input" value={staffForm.role} onChange={e => setStaffForm({ ...staffForm, role: e.target.value })}>
                <option value="FACULTY">Faculty</option>
                <option value="HOD">HOD</option>
                <option value="DEPUTY_HOD">Deputy HOD</option>
              </select></label>
              <label className="field">Department<select className="input" value={staffForm.branch} onChange={e => setStaffForm({ ...staffForm, branch: e.target.value })}>{branchChoices.map(b => <option key={b} value={b}>{b}</option>)}</select></label>
              <label className="field">Full Name *<input className="input" required placeholder="Enter full name" value={staffForm.fullName} onChange={e => setStaffForm({ ...staffForm, fullName: e.target.value })} /></label>
              <label className="field">Email *<input className="input" type="email" required placeholder="staff@rvrjc.edu" value={staffForm.email} onChange={e => setStaffForm({ ...staffForm, email: e.target.value })} /></label>
              <label className="field">Password (min 8 chars) *<PasswordInput className="input" required minLength={8} maxLength={72} value={staffForm.password} onChange={e => setStaffForm({ ...staffForm, password: e.target.value })} /></label>
              <div className="sb-form-actions" style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="primary" disabled={busy}>{busy ? 'Creating…' : '+ Create Account'}</button>
              </div>
            </form>
          </section>

          <section className="sb-card">
            <h2>Staff Directory ({staff.length})</h2>
            <div className="table-scroll sb-mt">
              <table>
                <thead><tr><th>Name</th><th>Role</th><th>Dept</th><th>Email</th></tr></thead>
                <tbody>
                  {staff.map(u => (
                    <tr key={u.id}>
                      <td><strong>{u.fullName}</strong></td>
                      <td><span className="sb-status sb-status-linked">{u.role.replace('_', ' ')}</span></td>
                      <td>{u.branch || '—'}</td>
                      <td>{u.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'grading' && grading && (
        <section className="sb-card">
          <h2>Grading Configuration</h2>
          <p className="sb-muted sb-mt">Update point weights for each platform. Saving recalculates Skill Scores for all students automatically.</p>
          <form onSubmit={saveGrading} className="sb-stack sb-mt">
            {GRADING_GROUPS.map(g => (
              <div key={g.title} className="sb-grading-group">
                <h3>{g.title}</h3>
                <div className="sb-form-grid sb-mt">
                  {g.fields.map(([key, label]) => (
                    <label key={key} className="field">
                      {label}
                      <input
                        className="input"
                        type="number"
                        step="any"
                        min="0"
                        max="1000"
                        value={grading[key] ?? 0}
                        onChange={e => setGrading({ ...grading, [key]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <div className="sb-form-actions">
              <button type="submit" className="primary" disabled={busy}>{busy ? 'Saving & Recalculating…' : 'Save Configuration'}</button>
            </div>
          </form>
        </section>
      )}

      {tab === 'promotion' && (
        <section className="sb-card">
          <h2>Promote Semester</h2>
          <p className="sb-muted sb-mt">Promote students from one semester to another. Their academic Year updates automatically.</p>
          <form className="sb-form-grid sb-mt" onSubmit={runPromotion}>
            <label className="field">From Semester<select className="input" value={promoForm.fromSemester} onChange={e => { setPromoForm({ ...promoForm, fromSemester: e.target.value }); setPromoPreview(null); }}>{[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Semester {s} (Year {Math.ceil(s / 2)})</option>)}</select></label>
            <label className="field">To Semester<select className="input" value={promoForm.toSemester} onChange={e => { setPromoForm({ ...promoForm, toSemester: e.target.value }); setPromoPreview(null); }}>{[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Semester {s} (Year {Math.ceil(s / 2)})</option>)}</select></label>
            <label className="field">Department (optional)<select className="input" value={promoForm.branch} onChange={e => { setPromoForm({ ...promoForm, branch: e.target.value }); setPromoPreview(null); }}><option value="">All Branches</option>{branchChoices.map(b => <option key={b} value={b}>{b}</option>)}</select></label>
            <label className="field">Section (optional)<select className="input" value={promoForm.section} onChange={e => { setPromoForm({ ...promoForm, section: e.target.value }); setPromoPreview(null); }}><option value="">All Sections</option>{['A', 'B', 'C', 'D'].map(s => <option key={s} value={s}>Sec {s}</option>)}</select></label>
            {promoPreview && (
              <p className="sb-notice sb-banner" style={{ gridColumn: '1 / -1' }}>
                Preview: <strong>{promoPreview.matchedCount}</strong> student{promoPreview.matchedCount === 1 ? '' : 's'} will move from Semester {promoPreview.fromSemester} → Semester {promoPreview.toSemester} (Year {promoPreview.nextYear}).
              </p>
            )}
            <div className="sb-form-actions" style={{ gridColumn: '1 / -1' }}>
              <button type="button" className="secondary" onClick={previewPromotion}>Preview Count</button>
              <button type="submit" className="primary" disabled={busy}>{busy ? 'Promoting…' : 'Promote Students'}</button>
            </div>
          </form>
        </section>
      )}

      {tab === 'reset' && (
        <section className="sb-card">
          <h2>Reset Password</h2>
          <p className="sb-muted sb-mt">Reset the password for any student, faculty, Deputy HOD, or HOD account by roll number or email.</p>
          <form className="sb-form-grid sb-mt" onSubmit={submitReset}>
            <label className="field">Roll No or Email *<input className="input" required placeholder="e.g. Y24CM001 or staff@rvrjc.edu" value={resetForm.identifier} onChange={e => setResetForm({ ...resetForm, identifier: e.target.value })} /></label>
            <label className="field">New Password (min 8 chars) *<PasswordInput className="input" required minLength={8} maxLength={72} value={resetForm.newPassword} onChange={e => setResetForm({ ...resetForm, newPassword: e.target.value })} /></label>
            <div className="sb-form-actions" style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="primary" disabled={busy}>{busy ? 'Resetting…' : 'Reset Password'}</button>
              <Link to="/admin/passwords" className="secondary">Open Default Password Settings →</Link>
            </div>
          </form>
        </section>
      )}

      {tab === 'import' && (
        <section className="sb-card sb-empty-state">
          <h3>Bulk Excel Import</h3>
          <p className="sb-muted">Upload `.xlsx`, `.xls`, or `.csv` student rosters while preserving existing handles and scores.</p>
          <Link to="/admin/import" className="primary sb-inline-btn">↑ Open Bulk Import Tool →</Link>
        </section>
      )}
    </main>
  );
}
