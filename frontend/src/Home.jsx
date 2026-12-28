import { Link } from 'react-router-dom';

export function Brand(){
  return <Link className="brand" to="/"><i aria-hidden="true"/>SkillBoard</Link>;
}

export default function Home(){
  return <main className="summit">
    <header>
      <Brand/>
      <nav><a href="#guide">How it works</a><Link to="/status">System status</Link></nav>
      <Link className="pill" to="/login">Sign in <span>↗</span></Link>
    </header>
    <div className="pitch">
      <h1>Your campus<br/>coding hub</h1>
      <p>Sign in with your RVR &amp; JC roll number or staff email to open your SkillBoard dashboard.</p>
      <div className="actions">
        <Link className="pill" to="/login">Sign in to SkillBoard <span>→</span></Link>
        <a href="#guide"><b>↓</b> How it works</a>
      </div>
    </div>

    <section id="guide">
      <h2>How it works</h2>
      <div>{[
        ['Student','Sign in with the roll number and password issued by your college administrator to track your coding profiles.','/login','Sign in'],
        ['Department head','Use the branch HOD email your administrator created to monitor and shortlist your students.','/login','Sign in'],
        ['Administrator','Sign in to import student rosters, manage HOD accounts, and oversee college-wide rankings.','/login','Sign in']
      ].map(([title,copy,url,label],i)=><article key={title}><small>0{i+1}</small><h3>{title}</h3><p>{copy}</p><Link to={url}>{label} ↗</Link></article>)}</div>
      <Link to="/status">Check system status →</Link>
    </section>
  </main>;
}
