import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { validatePassword } from '../auth.validation.js';
import PasswordInput from '../../../components/common/PasswordInput.jsx';
export default function AccountSettings(){
 const { user,changePassword }=useAuth();const nav=useNavigate();const [currentPassword,setCurrent]=useState(''),[newPassword,setNew]=useState(''),[confirm,setConfirm]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e){e.preventDefault();setError('');const invalid=validatePassword(newPassword);if(invalid||newPassword!==confirm){setError(invalid||'Passwords do not match.');return;}setBusy(true);try{await changePassword({currentPassword,newPassword});nav('/login',{replace:true});}catch(err){setError(err.message);}finally{setBusy(false);}}
 return <main className="board split"><div><p className="eyebrow">Account security</p><h1 className="text-3xl font-bold">Account settings</h1><p className="mt-2 text-slate-600">{user?.email}</p></div><form onSubmit={submit} className="mt-6 rounded-xl border bg-white p-6 space-y-4"><h2 className="text-lg font-semibold">Change password</h2><p className="text-sm text-slate-600">Use at least 8 characters and up to 72 UTF-8 bytes. Changing your password signs you out on every device.</p><label className="field">Current password<PasswordInput className="input" autoComplete="current-password" required value={currentPassword} onChange={e=>setCurrent(e.target.value)}/></label><label className="field">New password<PasswordInput className="input" autoComplete="new-password" minLength={8} required value={newPassword} onChange={e=>setNew(e.target.value)}/></label><label className="field">Confirm new password<PasswordInput className="input" autoComplete="new-password" required value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>{error&&<p role="alert" className="error">{error}</p>}<button className="primary" disabled={busy}>{busy?'Saving…':'Change password'}</button></form></main>;
}

