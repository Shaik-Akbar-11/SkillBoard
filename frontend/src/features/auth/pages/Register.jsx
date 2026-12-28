import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { authApi } from '../auth.api.js';
import { validatePassword, roleHome } from '../auth.validation.js';
import { SessionGate } from '../../../routes/ProtectedRoute.jsx';

export default function Register(){
 const {status,user}=useAuth(); const navigate=useNavigate();
 const [form,setForm]=useState({fullName:'',email:'',password:'',confirm:''}),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const field=(key)=>({value:form[key],onChange:e=>setForm({...form,[key]:e.target.value})});
 async function submit(e){e.preventDefault();setError('');const invalid=validatePassword(form.password);if(invalid||form.password!==form.confirm){setError(invalid||'Passwords do not match.');return;}setBusy(true);try{await authApi.register({fullName:form.fullName.trim(),email:form.email.trim(),password:form.password});navigate('/login',{replace:true});}catch(err){setError(err.message);}finally{setBusy(false);}}
 return <SessionGate>{status==='authenticated'?<Navigate to={roleHome(user.role)} replace/>:<main className="mx-auto max-w-lg px-6 py-10"><section className="rounded-2xl border bg-white p-7 shadow-sm sm:p-10"><h1 className="text-3xl font-bold">Create student account</h1><p className="mt-2 text-sm text-slate-600">HOD and admin accounts are provisioned separately.</p><form className="mt-7 space-y-4" onSubmit={submit}>
 <label className="field">Full name<input className="input" autoComplete="name" minLength={2} maxLength={100} required {...field('fullName')}/></label>
 <label className="field">Email address<input className="input" type="email" autoComplete="email" required maxLength={254} {...field('email')}/></label>
 <label className="field">Password<input className="input" type="password" autoComplete="new-password" minLength={12} maxLength={72} required {...field('password')}/><span className="text-xs text-slate-500">At least 12 characters.</span></label>
 <label className="field">Confirm password<input className="input" type="password" autoComplete="new-password" required {...field('confirm')}/></label>{error&&<p role="alert" className="error">{error}</p>}<button disabled={busy} className="primary w-full">{busy?'Creating account…':'Create account'}</button></form><p className="mt-6 text-sm text-slate-600">Already registered? <Link to="/login" className="font-semibold text-blue-700">Sign in</Link></p></section></main>}</SessionGate>;
}
