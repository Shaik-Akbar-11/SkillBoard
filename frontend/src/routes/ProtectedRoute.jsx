import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { roleHome } from '../features/auth/auth.validation.js';
export function SessionGate({ children }) {
  const { status, error, restore } = useAuth();
  if(status==='checking') return <main className="min-h-[60vh] flex items-center justify-center text-slate-600" role="status">Restoring your session…</main>;
  if(status==='unavailable') return <main className="mx-auto max-w-lg px-6 py-20"><h1 className="text-2xl font-bold">Cannot restore your session</h1><p role="alert" className="mt-3 text-slate-600">{error}</p><button className="primary mt-6" onClick={()=>restore({initial:true}).catch(()=>{})}>Retry connection</button></main>;
  return children;
}
export default function ProtectedRoute({ role, roles }) {
  const { status, user } = useAuth();
  const allowed = Array.isArray(roles) ? roles : [role];
  return <SessionGate>{status==='anonymous' ? <Navigate to="/login" replace/> : !allowed.includes(user?.role) ? <Navigate to={roleHome(user?.role)} replace/> : <Outlet/>}</SessionGate>;
}
