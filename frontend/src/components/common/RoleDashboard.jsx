import { useEffect,useState } from 'react';
import { useAuth } from '../../hooks/useAuth.js';
import { Link } from 'react-router-dom';
const titles={STUDENT:'Student',HOD:'Department head',ADMIN:'Administrator'};
export default function RoleDashboard({role,children}){
 const {user,authorized}=useAuth();const [data,setData]=useState(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;authorized('/'+role.toLowerCase()+'/dashboard').then(value=>{if(active)setData(value);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[authorized,role,attempt]);
 const profile=data?.user || user;
 const name=profile.fullName.trim().split(/\s+/);
 const path='/'+role.toLowerCase()+'/settings';
 return <main className="board">
   <section className={'welcome '+role}>
     <div>
       <p className="eyebrow">{titles[role]} workspace</p>
       <h1>Welcome, {name[0]}</h1>
       {role==='ADMIN'
         ? <a className="pill" href="#create-hod">Create HOD account <span>↓</span></a>
         : <Link className="pill" to={path}>Account settings <span>→</span></Link>}
     </div>
   </section>
   <div className="board-grid">
     <section className="identity">
       <p className="eyebrow">My profile</p>
       <div className="person">
         <b aria-hidden="true">{name.slice(0,2).map(part=>part[0]).join('')}</b>
         <div><h2>{profile.fullName}</h2><p>{profile.email}</p></div>
       </div>
       <div className="access-line">
         <strong>{titles[role]}</strong>
         <span role="status">{error?'Access check failed':data?'● Access verified':'Checking access…'}</span>
       </div>
       {error && <div className="error" role="alert">{error}
         <button className="secondary ml-2" onClick={()=>{setError('');setAttempt(n=>n+1);}}>Retry</button>
       </div>}
     </section>
     <section className="shortcuts">
       <p className="eyebrow">Quick links</p>
       <Link to={path}><span>Change password</span>↗</Link>
       <Link to="/status"><span>Check system status</span>↗</Link>
     </section>
   </div>
   {children}
 </main>;
}
