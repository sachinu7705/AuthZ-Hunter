import RemediationStatusPanel from "../components/RemediationStatusPanel";
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { isDesktopOffline } from '../services/appMode';
import robot from '../assets/sentinel.svg';
const methods = {GET:'#2ee6a6',POST:'#22e4ff',PUT:'#ffb020',PATCH:'#a78bfa',DELETE:'#ff4d6d'};
const severity = {critical:'#ff4d6d',high:'#ff8a3d',medium:'#ffd84d',low:'#22e4ff',info:'#7f9db3'};
function Ring({value, label, segments=[]}) {
  const c=2*Math.PI*54;
  return <div className="ring"><svg viewBox="0 0 130 130"><circle cx="65" cy="65" r="54" fill="none" stroke="rgba(127,157,179,.18)" strokeWidth="10"/>{segments.map(({fraction,color},i)=>{const length=c*fraction; const start=segments.slice(0,i).reduce((sum,segment)=>sum+c*segment.fraction,0); return length>0 && <circle key={i} cx="65" cy="65" r="54" fill="none" stroke={color} strokeWidth="10" strokeDasharray={`${length} ${c-length}`} strokeDashoffset={-start} transform="rotate(-90 65 65)"/>})}</svg><div className="c"><b className="mono">{value}</b><span className="sub">{label}</span></div></div>;
}
function Heading({children}) {return <h2><i/>{children}</h2>}
export default function Dashboard(){
 const [data,setData]=useState(null), [error,setError]=useState(''), [loading,setLoading]=useState(true);
 async function refresh(){setLoading(true);try{const r=await api.get('/dashboard');setData(r.data);setError('')}catch{setError('Backend unavailable. Displayed values may be stale.')}finally{setLoading(false)}}
 useEffect(() => {
   const controller = new AbortController();
   api.get('/dashboard', {signal: controller.signal})
     .then(({data: value}) => {
       if (!controller.signal.aborted) {
         setData(value);
         setError('');
       }
     })
     .catch(() => {
       if (!controller.signal.aborted) setError('Backend unavailable. Displayed values may be stale.');
     })
     .finally(() => {
       if (!controller.signal.aborted) setLoading(false);
     });
   return () => controller.abort();
 }, []);
 const s=data?.statistics, scan=data?.latest_scan, count=s?.findings??0, coverage=s?.coverage??0;
 const methodRows=data?.methods??[]; const max=Math.max(1,...methodRows.map(m=>m.count));
 const segments=Object.entries(severity).map(([name,color])=>({fraction:count?(data?.severity?.[name]??0)/count:0,color}));
 return <div className="dashboard"><div className="head"><div><h1>Dashboard</h1><div className="sub">{isDesktopOffline ? "Offline assessment records" : "All local assessment targets"}</div></div><button className="btn" disabled={loading} onClick={refresh}>{loading?'Loading…':'Refresh dashboard'}</button></div>
 {error&&<div className="error-banner" role="alert">{error}</div>}
 <section className="grid kpis">{[['Total endpoints','endpoints','Imported endpoints'],['Test identities','identities','Registered identities'],[isDesktopOffline ? 'Recorded checks' : 'Authorization tests','tests',s?`${s.passed} passed · ${s.baseline_checks} baselines`:'Test results'],[isDesktopOffline ? 'Recorded findings' : 'Distinct recorded findings','findings',data?`${s.historical_findings} historical findings`:'Recorded findings']].map(([label,key,detail],i)=><div className="card kpi" key={key}><span className="sub">{label}</span><div className="v mono" style={{color:i===3?'var(--red)':'var(--tx)'}}>{s?.[key]??'—'}</div><div className="sub">{detail}</div></div>)}</section>
 <section className="grid mid"><div className="card"><Heading>Scan statistics</Heading><div className="ringbox"><Ring value={isDesktopOffline ? '—' : s?`${coverage}%`:'—'} label={isDesktopOffline ? "Not measured" : "coverage"} segments={[{fraction:coverage/100,color:'#22e4ff'}]}/><div className="sub">{isDesktopOffline ? "Live endpoint coverage is not measured offline." : "Endpoints with authorization test results"}</div></div><div className="stat"><div><span>Passed tests</span><b className="mono">{s?.passed??'—'}</b></div><div><span>{isDesktopOffline ? "Recorded checks" : "Authorization tests"}</span><b className="mono">{s?.tests??'—'}</b></div></div><h2 style={{marginTop:22}}><i/>Endpoints by method</h2>{[...new Set([...Object.keys(methods),...methodRows.map(m=>m.method)])].map(method=>{const n=methodRows.find(m=>m.method===method)?.count??0;const color=methods[method]??'#7f9db3';return <div className="bar" key={method}><span className="m" style={{color}}>{method}</span><i><u style={{background:color,width:`${n/max*100}%`}}/></i><b className="mono">{data?n:'—'}</b></div>})}</div>
 <div className="card hero"><span className="tag">AuthZ Sentinel core</span><img src={robot} alt="Animated AuthZ Sentinel robot"/><div className="status"><i className={`dot ${scan?.status==='running'?'':'idle'}`}/>{scan?.status??'Awaiting assessment'}</div></div>
 <div className="card"><Heading>Recorded finding severity</Heading><div className="ringbox"><Ring value={s?.findings??'—'} label="findings" segments={segments}/><div className="legend">{Object.entries(severity).map(([name,color])=><div key={name}><i className="sw" style={{background:color}}/><span style={{textTransform:'capitalize'}}>{name}</span><b className="mono">{data?data.severity[name]:'—'}</b></div>)}</div></div><h2 style={{marginTop:22}}><i/>Identities and roles</h2>{data?.identities?.length?data.identities.map((id,i)=><div className="id" key={id.id}><span className="av" style={{background:Object.values(severity)[i%5]}}>{id.name.slice(0,1).toUpperCase()}</span><div>{id.name}<small>role: {id.role}</small></div></div>):<div className="sub">{data?'No test identities yet.':'Identity data unavailable.'}</div>}</div></section>
 <RemediationStatusPanel />
 <section className="grid low"><div className="card"><Heading>Distinct findings and evidence</Heading><p className="sub">Recorded findings are not necessarily independently verified.</p><div className="tablewrap"><table><thead><tr><th>Severity</th><th>Issue</th><th>Category</th><th>Verified</th></tr></thead><tbody>{data?.recent_findings?.length?data.recent_findings.map(f=><tr key={f.id}><td><span className="sev" style={{color:severity[f.severity]}}>{f.severity}</span></td><td>{f.title}</td><td>{f.category}</td><td>{f.verified?'Yes':'No'}</td></tr>):<tr><td colSpan="4" className="empty-state" style={{display:'table-cell'}}>{data?'No findings recorded.':'Findings unavailable.'}</td></tr>}</tbody></table></div></div><div className="card"><Heading>Test engine</Heading><div className="status"><i className="dot idle"/>{scan?.status??'Not started'}</div><p className="sub" style={{margin:'12px 0'}}> {s?`${s.recorded_checks} recorded checks, including ${s.baseline_checks} baselines. `:''}Scan progress is not yet available from the backend.</p><Link className="btn" to="/import">Import API specification</Link></div></section></div>;
}
