import { useState } from "react";
import { Link } from "react-router-dom";
import { Download, Search, UploadCloud, ShieldCheck, Trash2, RotateCcw, Eye } from "lucide-react";

const MAX_FILE = 2 * 1024 * 1024;
const LIMIT = 1000;
const SEVERITIES = ["critical", "high", "medium", "low", "info", "unknown"];
const VERDICTS = ["passed", "review", "error", "vulnerable", "skipped", "unknown"];
const asText = (value, fallback = "") => typeof value === "string" && value.trim() ? value.trim().slice(0, 140) : fallback;
const count = value => Number.isFinite(Number(value)) ? Math.min(1000000, Math.max(0, Math.floor(Number(value)))) : 0;
const choice = (value, options) => options.includes(String(value).toLowerCase()) ? String(value).toLowerCase() : "unknown";
const CHECK_LABELS = ["Authorized baseline","Baseline","Baseline classification","Policy decision review","Evidence completeness","Scope documentation","BOLA","BFLA","Mass assignment","Unauthenticated access","Review"];
const safeCheck = value => CHECK_LABELS.find(label => label.toLowerCase() === String(value).toLowerCase()) || "Stored assessment check";
const safeReference = value => typeof value === "string" && /^(Scan #\d{1,12}|SIM-[a-z0-9-]{1,24})$/i.test(value) ? value : "Imported report";
const stamp = value => typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : new Date().toISOString();
const identity = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function simulationReport(run) {
  return {
    id: `sim:${run.id}`, reference: run.id, title: asText(run.fixture,"Offline simulation"), kind:"simulation",
    createdAt: stamp(run.created_at),
    summary: { total:count(run.summary?.total), passed:count(run.summary?.passed), review:count(run.summary?.review), errors:count(run.summary?.errors), findings:0 },
    results: (run.results || []).slice(0,LIMIT).map((result,index) => ({ id:index+1, title:asText(result.title,"Diagnostic check"), verdict:choice(result.verdict,VERDICTS), status:null })),
    findings: [],
  };
}

function importMetadata(raw) {
  const source = JSON.parse(raw);
  if (!source || typeof source !== "object" || Array.isArray(source)) throw Error("Choose a valid JSON assessment report.");
  if (source.format === "authz-hunter-offline-simulation-v1" && source.simulated === true) {
    if (!Array.isArray(source.results) || !source.summary || source.results.length > LIMIT) throw Error("Invalid simulation report.");
    const report = simulationReport(source);
    return normalizeStoredReport({...report, title:"Imported offline simulation", reference:safeReference(source.id)});
  }
  if (source.format === "authz-hunter-offline-report-v1" && source.report && typeof source.report === "object") {
    const report = source.report;
    if (!report.summary || !Array.isArray(report.results) || !Array.isArray(report.findings)) throw Error("Invalid offline report.");
    return normalizeStoredReport(report);
  }
  if (!source.scan || !source.summary || !Array.isArray(source.results) || !Array.isArray(source.findings)) {
    throw Error("Expected an AuthZ Hunter JSON report or offline simulation export.");
  }
  if (source.results.length > LIMIT || source.findings.length > LIMIT) throw Error("Report exceeds the metadata preview limit.");
  const summary = source.summary;
  return normalizeStoredReport({
    reference: `Scan #${asText(String(source.scan.id ?? ""), "unknown")}`,
    title:"Imported AuthZ Hunter assessment", kind:"imported",
    createdAt:source.generated_at || source.scan.completed_at,
    summary: { total:summary.total, passed:summary.passed, review:summary.review, errors:summary.error, findings:summary.findings },
    results:source.results.slice(0,LIMIT).map(result => ({
      title:asText(result?.test_type,"Stored assessment check"), verdict:result?.verdict, status:result?.status_code,
    })),
    findings:source.findings.slice(0,LIMIT).map(finding => ({
      title:"Recorded observation", severity:finding?.severity, status:finding?.verified === true ? "Source marked verified" : "Review required",
    })),
  });
}

function normalizeStoredReport(report) {
  if (report.results.length > LIMIT || report.findings.length > LIMIT) throw Error("Report exceeds the metadata preview limit.");
  const summary = report.summary || {};
  return {
    id:`import:${identity()}`, reference:safeReference(report.reference), title:report.kind === "simulation" ? "Imported offline simulation" : "Imported AuthZ Hunter assessment",
    kind:report.kind === "simulation" ? "simulation" : "imported", createdAt:stamp(report.createdAt),
    summary:{total:count(summary.total),passed:count(summary.passed),review:count(summary.review),errors:count(summary.errors),findings:count(summary.findings)},
    results:report.results.map((result,index) => ({
      id:index+1, title:safeCheck(result?.title), verdict:choice(result?.verdict,VERDICTS),
      status:Number.isInteger(result?.status) && result.status >= 100 && result.status <= 599 ? result.status : null,
    })),
    findings:report.kind === "simulation" ? [] : report.findings.map((finding,index) => ({
      id:index+1,title:"Recorded observation",severity:choice(finding?.severity,SEVERITIES),
      status:finding?.status === "Source marked verified" ? "Source marked verified" : "Review required",
    })),
  };
}

function download(content, filename, mime) {
  const blob = new Blob([content],{type:mime});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href=url; link.download=filename; document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function csvCell(value) {
  let text=String(value ?? "");
  if (/^[\s]*[=+\-@]/.test(text)) text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
function csvExport(report) {
  const rows = [["Report", "Record", "Classification", "Verdict", "HTTP"],
    ...report.results.map(result=>[report.reference,result.id,result.title,result.verdict,result.status ?? ""]),
    ...report.findings.map(finding=>[report.reference,finding.id,`Observation — ${finding.severity}`,finding.status,""])];
  return rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
}

function pdfExport(report) {
  // Minimal ASCII PDF containing only normalized report metadata.
  const ascii = value => String(value).replace(/[^\x20-\x7E]/g,"?").replace(/([\\()])/g,"\\$1");
  const lines = [
    "AuthZ Hunter - Offline Report", report.title, report.reference,
    "Synthetic results or imported metadata; not independent verification.", "",
    `Total checks: ${report.summary.total}  Passed: ${report.summary.passed}  Review: ${report.summary.review}`,
    `Errors: ${report.summary.errors}  Recorded findings: ${report.summary.findings}`, "",
    ...report.results.map(result=>`${result.id}. ${result.title} | ${result.verdict} | HTTP ${result.status ?? "-"}`),
    ...report.findings.map(finding=>`Observation ${finding.id} | ${finding.severity} | ${finding.status}`),
  ].flatMap(line=>line.match(/.{1,95}/g)||[""]);
  const chunks=[];
  for(let i=0;i<lines.length;i+=43)chunks.push(lines.slice(i,i+43));
  const objects=["<< /Type /Catalog /Pages 2 0 R >>","", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  const kids=[];
  for(const chunk of chunks){
    const page=objects.length+1, streamId=page+1;
    kids.push(`${page} 0 R`);
    const stream="BT /F1 10 Tf 45 790 Td 17 TL\n"+chunk.map(line=>`(${ascii(line)}) Tj T*`).join("\n")+"\nET";
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamId} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  }
  objects[1]=`<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(" ")}] >>`;
  let pdf="%PDF-1.4\n"; const offsets=[0];
  objects.forEach((object,index)=>{offsets.push(pdf.length);pdf+=`${index+1} 0 obj\n${object}\nendobj\n`;});
  const xref=pdf.length;
  pdf+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for(const offset of offsets.slice(1))pdf+=`${String(offset).padStart(10,"0")} 00000 n \n`;
  pdf+=`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return pdf;
}

function exportReport(report,format) {
  if(format==="json") download(JSON.stringify({format:"authz-hunter-offline-report-v1",notice:"Metadata only; not independent verification.",report},null,2),"AuthZ-offline-report.json","application/json");
  else if(format==="csv")download(csvExport(report),"AuthZ-offline-report.csv","text/csv");
  else download(pdfExport(report),"AuthZ-offline-report.pdf","application/pdf");
}

function Table({headers,children}) {
  return <div className="ow-scroll"><table><thead><tr>{headers.map(header=><th key={header}>{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
function Panel({title,children}) {
  return <section className="card ow-panel"><h2><i/>{title}</h2>{children}</section>;
}
function Metrics({items}) {
  return <div className="ow-metrics">{items.map(([label,value])=><div key={label} className="card ow-metric"><span>{label}</span><strong>{value}</strong></div>)}</div>;
}

export default function OfflineWorkspace({ mode, robot, catalog, identities, runs, imported, setImported, hidden, setHidden, settings, setSettings, clearHistory }) {
  const reports = [...runs.map(simulationReport),...imported].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const shown = reports.filter(report=>!hidden.includes(report.id));
  const archived = reports.filter(report=>hidden.includes(report.id));
  const [file,setFile]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("all");
  const [selectedId,setSelectedId]=useState("");
  const [checked,setChecked]=useState([]);
  const [restoreOpen,setRestoreOpen]=useState(false);
  const [pendingDelete,setPendingDelete]=useState(null);
  const [confirmClear,setConfirmClear]=useState(false);
  const selected=reports.find(report=>report.id===selectedId)||reports[0];
  const findings=reports.flatMap(report=>report.findings.map(item=>({...item,key:`${report.id}-f-${item.id}`,report:report.reference})));
  const reviews=reports.filter(report=>report.kind==="simulation").flatMap(report=>report.results.filter(item=>item.verdict==="review").map(item=>({...item,key:`${report.id}-r-${item.id}`,report:report.reference})));
  const evidence=reports.flatMap(report=>report.results.map(item=>({...item,key:`${report.id}-e-${item.id}`,report:report.reference,kind:report.kind})));
  const matches = text=>String(text).toLowerCase().includes(query.trim().toLowerCase());
  const filteredHistory=shown.filter(report=>matches(`${report.reference} ${report.title}`) && (filter==="all"||report.kind===filter));
  const visibleChecks=checked.filter(id=>filteredHistory.some(report=>report.id===id));
  const totalChecks=reports.reduce((total,report)=>total+report.summary.total,0);
  const countFindings=reports.reduce((total,report)=>total+report.summary.findings,0);
  const totalReview=reports.reduce((total,report)=>total+report.summary.review,0);

  async function importFile(event){
    event.preventDefault();const form=event.currentTarget;
    if(!file||busy)return;
    setError("");setMessage("");
    if(file.size>MAX_FILE||!file.name.toLowerCase().endsWith(".json")) {setError("Choose a JSON report no larger than 2 MB.");return;}
    setBusy(true);
    try{
      const report=importMetadata(await file.text());
      setImported(previous=>[report,...previous].slice(0,50));
      setSelectedId(report.id);setFile(null);form.reset();setMessage("Report metadata imported.");
    }catch(err){setError(err instanceof SyntaxError?"Invalid JSON report.":err.message||"Import failed.");}
    finally{setBusy(false);}
  }
  function hideSelected(ids){
    setHidden(previous=>[...new Set([...previous,...ids])]);
    setChecked([]);setPendingDelete(null);setMessage(`${ids.length} record(s) hidden from history.`);
  }
  const titles={dashboard:"Dashboard",findings:"Findings",evidence:"Evidence",reports:"Security Reports",history:"Scan History",settings:"Settings"};

  const reportImport=<Panel title="Import assessment report"><form onSubmit={importFile}>
    <label className="ow-upload"><UploadCloud size={28}/><strong>{file?.name||"Choose a sanitized AuthZ Hunter JSON report"}</strong><small>Maximum 2 MB · metadata only</small>
      <input type="file" accept=".json,application/json" disabled={busy} onChange={event=>{setFile(event.target.files?.[0]||null);setError("");setMessage("");}}/>
    </label><div className="ow-actions"><button type="submit" className="btn" disabled={!file||busy}>{busy?"Reading…":"Import report"}</button></div>
  </form></Panel>;

  return <div className={`offline-workspace ${settings.compact?"ow-compact":""}`}>
    <style>{`
      .offline-workspace{color:#153243}.offline-workspace .ow-notice{display:flex;gap:9px;align-items:center;background:#e9f7fa;border:1px solid #bcdde5;color:#376878;border-radius:11px;padding:12px 15px;margin-bottom:18px;font-size:13px}
      .offline-workspace .ow-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;margin-bottom:18px}.offline-workspace .ow-metric{padding:18px;min-width:0}.offline-workspace .ow-metric span{font-size:13px;color:#557383}.offline-workspace .ow-metric strong{display:block;font-size:30px;margin-top:8px}
      .offline-workspace .ow-panel{padding:19px;min-width:0;margin-bottom:18px}.offline-workspace .ow-panel h2{display:flex;align-items:center;gap:8px;font-size:15px;margin:0 0 15px}.offline-workspace .ow-panel h2 i{width:8px;height:8px;background:#0b90af;border-radius:2px;box-shadow:0 0 0 3px #dff4f8}
      .offline-workspace .ow-actions,.offline-workspace .ow-toolbar{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin:12px 0}.offline-workspace .ow-toolbar .ow-input{flex:1;min-width:130px}.offline-workspace .ow-input,.offline-workspace select{min-height:39px;border:1px solid #c0dfe7;border-radius:9px;padding:8px 10px;background:#fafdfd;color:#153243;font:inherit;box-sizing:border-box;max-width:100%}
      .offline-workspace .ow-scroll{overflow-x:auto}.offline-workspace table{width:100%;border-collapse:collapse;text-align:left;font-size:13px}.offline-workspace td,.offline-workspace th{padding:13px 9px;border-bottom:1px solid #d8e9ef;vertical-align:middle}.offline-workspace th{background:#f0f8fa;color:#557383}.offline-workspace.ow-compact td,.offline-workspace.ow-compact th{padding:7px 6px}
      .offline-workspace .ow-empty{padding:24px 10px;text-align:center;color:#557383}.offline-workspace .ow-badge{font-size:12px;font-weight:600;color:#087f98;background:#e1f3f7;padding:5px 8px;border-radius:7px;display:inline-block}.offline-workspace .ow-upload{display:flex;flex-direction:column;gap:9px;align-items:center;text-align:center;padding:22px;border:1px dashed #8ac5d0;border-radius:12px;background:#eef9fb}.offline-workspace .ow-upload svg{color:#087f98}
      .offline-workspace .ow-error,.offline-workspace .ow-confirm{padding:13px;border-radius:9px;background:#fdebf1;color:#ad3557;margin-bottom:14px}.offline-workspace .ow-success{padding:13px;border-radius:9px;background:#e6f8ef;color:#087e60;margin-bottom:14px}.offline-workspace .ow-settings{display:flex;justify-content:space-between;align-items:center;gap:15px;padding:14px 0;border-bottom:1px solid #d8e9ef}.offline-workspace .ow-settings small{display:block;color:#557383;margin-top:4px}.offline-workspace input[type=checkbox]{accent-color:#087f98}
      .offline-workspace .ow-dashboard{display:grid;grid-template-columns:1fr 1.1fr 1fr;gap:14px}.offline-workspace .ow-robot{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:14px;padding:20px}.offline-workspace .ow-robot img{width:100%;max-width:270px;height:auto}.offline-workspace .ow-ring{width:115px;height:115px;border:10px solid #35bdcb;border-radius:50%;display:grid;place-items:center;margin:20px auto;font-size:27px;font-weight:700}.offline-workspace .ow-progress{display:block;width:100%;accent-color:#23b4ca;margin:12px 0}
      @media(max-width:850px){.offline-workspace .ow-dashboard{grid-template-columns:1fr 1fr}.offline-workspace .ow-robot{grid-column:2}.offline-workspace .ow-dashboard>section:last-child{grid-column:1/-1}}@media(max-width:560px){.offline-workspace .ow-dashboard{grid-template-columns:1fr}.offline-workspace .ow-robot{grid-column:1}}
    `}</style>
    <div className="head"><div><h1>{titles[mode]}</h1><p className="sub">Desktop offline workspace</p></div></div>
    <div className="ow-notice"><ShieldCheck size={19}/>Synthetic or imported report metadata only · no live assessment requests.</div>
    {error&&<div className="ow-error" role="alert">{error}</div>}
    {message&&<div className="ow-success" role="status">{message}</div>}

    {mode==="dashboard"&&<>
      <Metrics items={[["Imported endpoints",catalog.reduce((sum,spec)=>sum+spec.endpoints.length,0)],["Offline identities",identities.length],["Recorded checks",totalChecks],["Recorded findings",countFindings]]}/>
      <div className="ow-dashboard">
        <Panel title="Assessment statistics"><div className="ow-ring">{reports.length}</div><p className="sub">Stored offline reports</p><p>Checks requiring review: {totalReview}</p><progress className="ow-progress" max={Math.max(1,totalChecks)} value={Math.min(totalChecks,totalReview)}/><Link to="/engine" className="btn ghost">Offline Test Engine</Link></Panel>
        <section className="card ow-robot"><span className="ow-badge">AuthZ Sentinel core</span><img src={robot} alt="AuthZ Hunter Sentinel"/><span className="sub">Desktop workspace</span></section>
        <Panel title="Reporting summary"><div className="ow-ring">{countFindings}</div><p className="sub">Imported recorded findings</p><p>Simulation runs: {runs.length}</p><Link to="/reports" className="btn ghost">View reports</Link></Panel>
      </div>
      <Panel title="Recent records"><Table headers={["Reference","Type","Checks","Review"]}>{shown.slice(0,5).map(report=><tr key={report.id}><td>{report.reference}</td><td>{report.kind}</td><td>{report.summary.total}</td><td>{report.summary.review}</td></tr>)}</Table>{!shown.length&&<p className="ow-empty">Run a simulation or import a report to populate the dashboard.</p>}<div className="ow-actions"><Link className="btn ghost" to="/history">Scan history</Link></div></Panel>
    </>}

    {mode==="findings"&&<>
      <Metrics items={[["Recorded observations",findings.length],["Simulation review items",reviews.length],["Imported reports",imported.length]]}/>
      <Panel title="Recorded findings metadata"><div className="ow-toolbar"><Search size={17}/><input className="ow-input" placeholder="Search report or severity…" aria-label="Search findings" value={query} onChange={event=>setQuery(event.target.value)}/><select value={filter} onChange={event=>setFilter(event.target.value)} aria-label="Filter severity"><option value="all">All severities</option>{SEVERITIES.map(value=><option key={value}>{value}</option>)}</select></div>
        <Table headers={["Report","Observation","Severity","Verification"]}>{findings.filter(item=>matches(`${item.report} ${item.title} ${item.severity}`)&&(filter==="all"||item.severity===filter)).map(item=><tr key={item.key}><td>{item.report}</td><td>{item.title}</td><td><span className="ow-badge">{item.severity}</span></td><td>{item.status}</td></tr>)}</Table>
        {!findings.length&&<p className="ow-empty">No imported observations. Import a sanitized report on the Reports page.</p>}<p className="sub">Source verification labels are retained as metadata, not independently validated.</p>
      </Panel>
      <Panel title="Simulation review items"><Table headers={["Report","Diagnostic check","Status"]}>{reviews.map(item=><tr key={item.key}><td>{item.report}</td><td>{item.title}</td><td>Review — synthetic</td></tr>)}</Table>{!reviews.length&&<p className="ow-empty">No synthetic review items.</p>}</Panel>
    </>}

    {mode==="evidence"&&<>
      <Metrics items={[["Stored result records",evidence.length],["Reports",reports.length]]}/>
      {reportImport}
      <Panel title="Collected evidence metadata"><div className="ow-toolbar"><Search size={17}/><input className="ow-input" placeholder="Search records…" aria-label="Search evidence" value={query} onChange={event=>setQuery(event.target.value)}/><select aria-label="Filter verdict" value={filter} onChange={event=>setFilter(event.target.value)}><option value="all">All verdicts</option>{VERDICTS.map(value=><option key={value}>{value}</option>)}</select></div>
        <Table headers={["Report","Classification","HTTP status","Verdict","Source"]}>{evidence.filter(item=>matches(`${item.report} ${item.title}`)&&(filter==="all"||item.verdict===filter)).map(item=><tr key={item.key}><td>{item.report}</td><td>{item.title}</td><td>{item.status??"—"}</td><td><span className="ow-badge">{item.verdict}</span></td><td>{item.kind}</td></tr>)}</Table>{!evidence.length&&<p className="ow-empty">No stored evidence metadata.</p>}<p className="sub">Raw requests, response bodies, credentials and connection details are excluded.</p></Panel>
    </>}

    {mode==="reports"&&<>
      {reportImport}
      <Panel title="Report configuration">
        <label htmlFor="ow-report">Select a stored report</label><div className="ow-actions"><select id="ow-report" style={{width:"100%"}} value={selected?.id||""} onChange={event=>setSelectedId(event.target.value)}><option value="" disabled>No report selected</option>{reports.map(report=><option value={report.id} key={report.id}>{report.reference} — {report.title}</option>)}</select></div>
        {selected?<><p>{selected.title} · {new Date(selected.createdAt).toLocaleString()}</p><Metrics items={[["Total checks",selected.summary.total],["Passed",selected.summary.passed],["Review",selected.summary.review],["Recorded findings",selected.summary.findings]]}/><div className="ow-actions">{["pdf","csv","json"].map(format=><button key={format} className="btn ghost" onClick={()=>exportReport(selected,format)}><Download size={16}/>Export {format.toUpperCase()}</button>)}</div></>:<p className="ow-empty">No reports available yet.</p>}
      </Panel>
      {selected&&<Panel title="Executive summary"><p>{selected.kind==="simulation"?"This is a synthetic offline simulation report.":"This is metadata extracted from a user-selected assessment export."} Counts and verdicts do not establish independent verification.</p><Table headers={["Check","Verdict","HTTP status"]}>{selected.results.map(item=><tr key={item.id}><td>{item.title}</td><td>{item.verdict}</td><td>{item.status??"—"}</td></tr>)}</Table></Panel>}
    </>}

    {mode==="history"&&<>
      <Metrics items={[["Visible reports",shown.length],["Stored checks",shown.reduce((sum,r)=>sum+r.summary.total,0)],["Hidden reports",archived.length]]}/>
      <Panel title="Previous offline assessments"><div className="ow-toolbar"><Search size={17}/><input className="ow-input" aria-label="Search history" placeholder="Search report…" value={query} onChange={event=>setQuery(event.target.value)}/><select value={filter} onChange={event=>setFilter(event.target.value)} aria-label="Filter record type"><option value="all">All types</option><option value="simulation">Simulation</option><option value="imported">Imported</option></select></div>
        <div className="ow-actions"><button className="btn ghost" onClick={()=>setChecked(visibleChecks.length===filteredHistory.length?[]:filteredHistory.map(report=>report.id))} disabled={!filteredHistory.length}>{visibleChecks.length===filteredHistory.length&&filteredHistory.length?"Deselect all":"Select all"}</button><button className="btn ghost" disabled={!visibleChecks.length} onClick={()=>setPendingDelete(visibleChecks)}><Trash2 size={16}/>Delete selected ({visibleChecks.length})</button><button className="btn ghost" disabled={!archived.length} onClick={()=>setRestoreOpen(value=>!value)}><RotateCcw size={16}/>Restore hidden ({archived.length})</button></div>
        {pendingDelete&&<div className="ow-confirm">Hide {pendingDelete.length} selected report(s) from history? Stored metadata remains unchanged.<div className="ow-actions"><button className="btn ghost" onClick={()=>setPendingDelete(null)}>Cancel</button><button className="btn" onClick={()=>hideSelected(pendingDelete)}>Confirm</button></div></div>}
        {restoreOpen&&<div className="card ow-panel"><h2>Restore individual records</h2>{archived.map(report=><div className="ow-settings" key={report.id}><span>{report.reference} — {report.title}</span><button className="btn ghost" onClick={()=>setHidden(previous=>previous.filter(id=>id!==report.id))}>Restore</button></div>)}</div>}
        <Table headers={["","Record","Type","Checks","Date","Actions"]}>{filteredHistory.map(report=><tr key={report.id}><td><input type="checkbox" aria-label={`Select ${report.reference}`} checked={checked.includes(report.id)} onChange={()=>setChecked(previous=>previous.includes(report.id)?previous.filter(id=>id!==report.id):[...previous,report.id])}/></td><td>{report.reference}</td><td>{report.kind}</td><td>{report.summary.total}</td><td>{new Date(report.createdAt).toLocaleDateString()}</td><td><div className="ow-actions"><button className="btn ghost" onClick={()=>setSelectedId(report.id)}><Eye size={15}/>View</button><button className="btn ghost" onClick={()=>setPendingDelete([report.id])}><Trash2 size={15}/>Delete</button></div></td></tr>)}</Table>{!filteredHistory.length&&<p className="ow-empty">No matching visible records.</p>}
      </Panel>
      {selectedId&&selected&&<Panel title={`Record ${selected.reference}`}><p>{selected.title} · {selected.summary.total} checks · {selected.summary.passed} passed</p><div className="ow-actions"><button className="btn ghost" onClick={()=>exportReport(selected,"json")}><Download size={15}/>Export JSON</button><button className="btn ghost" onClick={()=>setSelectedId("")}>Close details</button></div></Panel>}
    </>}

    {mode==="settings"&&<>
      <Panel title="Desktop preferences">
        <label className="ow-settings"><span><strong>Keep offline report history</strong><small>Store up to 30 simulations and 50 imported metadata reports in this desktop profile.</small></span><input type="checkbox" checked={settings.persistHistory} onChange={event=>setSettings(previous=>({...previous,persistHistory:event.target.checked}))}/></label>
        <label className="ow-settings"><span><strong>Compact report tables</strong><small>Reduce spacing in reporting pages.</small></span><input type="checkbox" checked={settings.compact} onChange={event=>setSettings(previous=>({...previous,compact:event.target.checked}))}/></label>
        <div className="ow-settings"><span>Network access</span><span className="ow-badge">Offline only</span></div>
        <div className="ow-settings"><span>Credentials</span><span className="ow-badge">Not stored</span></div>
      </Panel>
      <Panel title="Local data"><p className="sub">Clear saved and in-memory offline reports. Imported specification and identity metadata remain in their session.</p><button className="btn ghost" onClick={()=>setConfirmClear(true)}><Trash2 size={16}/>Clear report history</button>{confirmClear&&<div className="ow-confirm" style={{marginTop:12}}>Permanently clear the desktop's offline report history?<div className="ow-actions"><button className="btn ghost" onClick={()=>setConfirmClear(false)}>Cancel</button><button className="btn" onClick={()=>{clearHistory();setConfirmClear(false);setMessage("Offline report history cleared.");}}>Clear history</button></div></div>}</Panel>
    </>}
  </div>;
}
