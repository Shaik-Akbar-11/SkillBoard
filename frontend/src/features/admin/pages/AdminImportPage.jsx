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
    if (!file) { setError('Choose an Excel (.xlsx / .xls / .csv) file first.'); return; }
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('resetPasswords', String(resetPasswords));
      const res = await authorized('/admin/students/import', { method: 'POST', body: fd });
      setResult(res);
      setMessage(`Imported ${res.totalRows} rows — ${res.created} created, ${res.updated} updated.`);
      setFile(null);
    } catch (err) {
      setError(err.message || 'Could not import Excel file.');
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
            Supported formats: <b>.xlsx</b>, <b>.xls</b>, and <b>.csv</b> (up to 5 MB). Existing students keep their synced coding handles, stats, and contest history.
          </p>
          <form onSubmit={uploadExcel} className="sb-stack sb-mt">
            <label className="field">
              Select Excel File
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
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
            <div><dt>Recommended</dt><dd>Branch</dd></div>
            <div><dt>Recommended</dt><dd>Section</dd></div>
            <div><dt>Optional</dt><dd>Year (1–4)</dd></div>
            <div><dt>Optional</dt><dd>Email</dd></div>
          </dl>

          {result && (
            <div className="sb-sync-metrics sb-mt">
              <div><strong>{result.totalRows}</strong><span>Total Rows</span></div>
              <div><strong>{result.created}</strong><span>Created</span></div>
              <div><strong>{result.updated}</strong><span>Updated</span></div>
              <div><strong>{result.skipped?.length || 0}</strong><span>Skipped</span></div>
            </div>
          )}
        </article>
      </section>
    </main>
  );
}
