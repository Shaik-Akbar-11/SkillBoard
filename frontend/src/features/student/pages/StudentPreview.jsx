import { useState } from 'react';
import { Brand } from '../../../Home.jsx';
import { providers, dashboardModel } from './snapshot.js';
import './student.css';

function Table({columns, rows}) {
  return <div className="table-scroll" tabIndex={0}><table>
    <thead><tr>{columns.map(c=><th key={c}>{c}</th>)}</tr></thead>
    <tbody>{rows.map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody>
  </table></div>;
}

function Trend({p}) {
  const values=p.rows.map(r=>Number(String(r[2]).replace(',',''))).reverse();
  const min=Math.min(...values), range=Math.max(...values)-min || 1;
  const points=values.map((v,i)=>[10+i*80,104-(v-min)/range*90]);
  return <figure>
    <figcaption>Latest <b>{p.rows[0][2]}</b> Highest <b>{p.peak}</b> Contests <b>{p.stats.Contests}</b></figcaption>
    <svg viewBox="0 0 740 120" role="img" aria-label={p.name+' ratings, oldest to newest: '+values.join(', ')}>
      <path d={'M10 118 L'+points.join(' L')+' L730 118Z'} fill="#dff2ff"/>
      <polyline points={points.join(' ')} fill="none" stroke="#126597" strokeWidth="3"/>
      {points.map(([x,y],i)=><circle key={x} cx={x} cy={y} r="5" fill="#061b3d"><title>{p.rows[values.length-1-i][0]+" · "+values[i]}</title></circle>)}
    </svg>
    <div className="spread"><small>{p.rows.at(-1)[1]}</small><small>{p.rows[0][1]}</small></div>
  </figure>;
}

function Platform({p,checked,certificates}){
  const [tab,setTab]=useState(0);
  const tabs=p.peak?['Contest history','Profile details']:['Badges','Practice tracks','Activity summary'];
  return <section id={p.abbr} className="detail">
    <div className="spread"><div><h2>{p.name}</h2><p>{p.subtitle}</p></div><b>@{p.user}</b></div>
    <dl>{Object.entries(p.stats).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}{k==='Stars'?' ★':''}</dd></div>)}</dl>
    {!!p.rows?.length && <>
      <div className="switch">{tabs.map((label,i)=><button key={label} aria-pressed={tab===i} onClick={()=>setTab(i)}>{label}</button>)}</div>
      {p.peak ? tab===0 ? <>
        <Trend p={p}/>
        <p>{p.rows.length} of {p.stats.Contests} contests in this snapshot, newest first</p>
        {p.note && <p>{p.note}</p>}
        <Table {...p}/>
      </> : <Table columns={['Profile','Value']} rows={[['Username','@'+p.user],[p.label,p.value],['Latest rating',p.rows[0][2]],['Highest rating',p.peak],['Contests',p.stats.Contests]]}/>
      : tab===0 ? <div className="skills">
        <div><h3>Badge stars by skill</h3>{p.rows.filter(r=>+r[1]).map(([name,n])=><div className="spread" key={name}>{name}<b>{'★'.repeat(+n)}{'☆'.repeat(5-n)}　{n}/5</b></div>)}</div>
        <div><h3>Certifications</h3>{certificates.map(c=><p key={c}>✓　{c}</p>)}</div>
      </div> : tab===1 ? <Table {...p}/> :
        <Table columns={['Activity','Total']} rows={[['Practice tracks',p.rows.length],['Tracks started',p.rows.filter(r=>+r[2]).length],['Solved across listed tracks',p.rows.reduce((n,r)=>n+Number(r[2]),0)]]}/>}
    </>}
    <footer>Fetched successfully · Checked {checked} · {p.time}s</footer>
  </section>;
}

function Compare({metrics}){
  const [peer,setPeer]=useState({});

  return <section className="detail">
    <h2>Head-to-Head</h2><p>Enter a second student’s totals to compare. The difference shows your score minus theirs.</p>
    <Table columns={['Metric','You','Other student','Difference']} rows={metrics.map(([label,n])=>{
      const v=peer[label]??'';
      return [label,n.toLocaleString('en-IN'),<input aria-label={'Other student '+label} type="number" min="0" value={v} onChange={e=>setPeer({...peer,[label]:e.target.value})}/>,
        v===''?'—':Number.isSafeInteger(+v)&&+v>=0?(n-v).toLocaleString('en-IN',{signDisplay:'exceptZero'}):'Use a whole number ≥ 0'];
    })}/>
    <button className="primary" onClick={()=>setPeer({})}>Clear comparison</button>
  </section>;
}

export default function StudentPreview({data}){
  const model=dashboardModel(data);
  const {student, roll, platforms, summary, metrics, checked, certificates}=model;
  const initials=student?.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('');
  const [compare,setCompare]=useState(false);
  const [pdf,setPdf]=useState('');
  async function download(){
    setPdf('Preparing…');
    try {
      const {report}=await import('./report.js');
      report(model).save('SkillBoard-'+(roll || 'report')+'.pdf');
      setPdf('');
    } catch {setPdf('Retry PDF');}
  }
  return <div className="site coding">
    <header className="flex items-center justify-between flex-wrap">
      <Brand/>
      <nav className="switch">{['My Dashboard','Head-to-Head'].map((v,i)=><button key={v} disabled={i===1 && !metrics.length} aria-pressed={compare===!!i} onClick={()=>setCompare(!!i)}>{v}</button>)}</nav>
      {student && <div className="who"><b>{initials}</b><div>{student}<small>{roll}</small></div></div>}
    </header>
    <main>
      <div className="intro">
        <h1>Coding Dashboard</h1>
        <p>Your progress on LeetCode, HackerRank, GeeksforGeeks and CodeChef, in one place.</p>
        <div className="spread">
          <div role="status"><strong>{platforms.length}/{providers.length} profiles connected</strong><small>{checked ? "Updated "+checked : "Platform data is unavailable. Connect the platform APIs to load your statistics."}</small></div>
          <button className="primary" disabled={!platforms.length || pdf==='Preparing…'} onClick={download}>↓　{pdf||'Download PDF'}</button>
        </div>
      </div>
      {compare && metrics.length?<Compare metrics={metrics}/>:<>
        <div className="totals">{summary.map(([name,v,note])=><article key={name}>{name}<strong>{v}</strong><small>{note}</small></article>)}</div>
        <h2>Platforms</h2>
        <div className="platforms">{providers.map(([abbr,name,label])=>{
          const p=platforms.find(item=>item.abbr===abbr);
          return <a key={abbr} href={p?'#'+abbr:undefined}>
            <div className="spread"><b>{name}</b>{p && <span>↘</span>}</div>
            <strong>{p?.value ?? '—'}</strong>{label}
            {!p && <small>Not connected</small>}
          </a>;
        })}</div>
        {platforms.map(p=><Platform key={p.abbr} p={p} checked={checked} certificates={certificates}/>)}
      </>}
    </main>
  </div>;
}


