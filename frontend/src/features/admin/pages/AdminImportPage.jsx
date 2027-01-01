import { useState } from 'react';
import { useAuth } from '../../../hooks/useAuth.js';
import '../../student/pages/student.css';

export default function AdminImportPage() {
  const { authorized, authorizedFetch } = useAuth();
  const [file, setFile] = useState(null);
  const [resetPasswords, setResetPasswords] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function downloadTemplate() {
    setError('');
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
      setError(err.message);
    }
  }

  async function uploadExcel(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    setResult(null);
    if (!file) { setError('Choose a student roster file first.'); return; }
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('resetPasswords', String(resetPasswords));
      const res = await authorized('/admin/students/import', {
        method: 'POST',
        body: fd,
        timeoutMs: 120_000,
      });
      setResult(res);
      const skipMsg = res.skipped?.length ? `, ${res.skipped.length} skipped` : '';
      const sheetMsg = res.sheetsProcessed > 1 ? ` across ${res.sheetsProcessed} sheets` : '';
      const nameMsg = typeof res.namedCount === 'number' ? ` (${res.namedCount} with names` : '';
      const cgpaMsg = typeof res.cgpaCount === 'number' && res.cgpaCount > 0 ? `, ${res.cgpaCount} with CGPA)` : nameMsg ? ')' : '';
      setMessage(`Imported ${res.totalRows} students${sheetMsg} — ${res.created} created, ${res.updated} updated${nameMsg}${cgpaMsg}${skipMsg}.`);
      setFile(null);
    } catch (err) {
      setError(err.message || 'Could not import file.');
    } finally {
      setImporting(false);
    }
  }

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Import Excel Roster</h1>
          <p>Upload any RVR &amp; JC branch Excel file. Students automatically route to their branch’s HOD.</p>
        </div>
        <div className="sb-compact-right">
          <button type="button" className="secondary" onClick={downloadTemplate}>
            ↓ Download Excel Template
          </button>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {message && <p role="status" className="sb-notice sb-banner">{message}</p>}

      <section className="sb-profile-top-grid">
        <article className="sb-card">
          <h2>Upload Student Dataset</h2>
          <p className="sb-muted sb-mt">
            Any file type accepted (<b>.xlsx</b>, <b>.xls</b>, <b>.xlsm</b>, <b>.xlsb</b>, <b>.ods</b>, <b>.csv</b>, <b>.tsv</b>, <b>.json</b>, <b>.txt</b>, etc. up to 25 MB). Academic year is automatically derived from each student’s roll number year. Existing students keep their synced coding handles, stats, and contest history.
          </p>
          <form onSubmit={uploadExcel} className="sb-stack sb-mt">
            <label className="field">
              Select Student Roster File
              <input
                type="file"
                className="input"
                onChange={e => setFile(e.target.files?.[0] || null)}
              />
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={resetPasswords} onChange={e => setResetPasswords(e.target.checked)} />
              Reset matched students’ passwords to the current common default
            </label>
            <div className="sb-hero-actions">
              <button type="submit" className="primary" disabled={importing}>
                {importing ? 'Importing…' : '↑ Upload & Sync Students'}
              </button>
            </div>
          </form>
        </article>

        <article className="sb-card">
          <h2>Expected Columns</h2>
          <p className="sb-muted sb-mt">Include a header row with these column names (order does not matter):</p>
          <dl className="sb-identity-dl sb-mt">
            <div><dt>Required</dt><dd>Roll No</dd></div>
            <div><dt>Recommended</dt><dd>Full Name</dd></div>
            <div><dt>Auto-inferred</dt><dd>Branch (if blank)</dd></div>
            <div><dt>Recommended</dt><dd>Section</dd></div>
            <div><dt>Auto from Roll</dt><dd>Year (1–4) &amp; Sem</dd></div>
            <div><dt>Optional</dt><dd>CGPA (0–10)</dd></div>
            <div><dt>Optional</dt><dd>Email</dd></div>
          </dl>

          {result && (
            <div className="sb-sync-metrics sb-mt">
              <div><strong>{result.totalRows}</strong><span>Total Students</span></div>
              <div><strong>{result.created}</strong><span>Created</span></div>
              <div><strong>{result.updated}</strong><span>Updated</span></div>
              <div><strong>{result.namedCount ?? '—'}</strong><span>Names Found</span></div>
              <div><strong>{result.cgpaCount ?? 0}</strong><span>CGPAs Found</span></div>
              <div><strong>{result.sheetsProcessed ?? 1}</strong><span>Sheets Read</span></div>
              <div><strong>{result.skipped?.length || 0}</strong><span>Skipped</span></div>
            </div>
          )}
        </article>
      </section>
    </main>
  );
}
