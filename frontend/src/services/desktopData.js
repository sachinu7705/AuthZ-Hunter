// Offline-only desktop data service. No HTTP, IPC, credential store, or target execution.
const KEY = "authz-desktop-original-ui-v1";
const MAX_FILE = 2 * 1024 * 1024;
const MAX_RECORDS = 1000;
const DEFAULT_SETTINGS = {
  request_timeout: 10, rate_limit: 5, similarity_threshold: 90,
  local_targets_only: true, redact_credentials: true, verify_tls: true,
  block_redirects: true, allowed_targets: [],
};
const SEVERITIES = ["critical", "high", "medium", "low", "info"];
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options", "trace"];
const CHECKS = [
  ["baseline", "Baseline classification", "Fictional baseline record"],
  ["policy", "Policy decision review", "Documented fictional policy decision"],
  ["evidence", "Evidence completeness", "Required record metadata"],
  ["scope", "Scope documentation", "Fictional scope statement"],
];
const FIXTURES = [
  { id: "sample", label: "AuthZ Hunter Sample API — fixture", decisions: ["passed","passed","passed","passed"] },
  { id: "crapi", label: "OWASP crAPI — fixture", decisions: ["passed","passed","review","passed"] },
  { id: "incomplete", label: "Incomplete records — fixture", decisions: ["review","review","error","passed"] },
];
export const diagnosticChecks = CHECKS.map(([id,title,description]) => ({id,title,description}));
export const diagnosticFixtures = FIXTURES.map(({id,label}) => ({id,label}));
const text = (v, max = 140) => typeof v === "string" ? v.trim().slice(0,max) : "";
const stamp = value => typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : new Date().toISOString();
const oneOf = (v, choices, fallback) => choices.includes(String(v).toLowerCase()) ? String(v).toLowerCase() : fallback;
const fail = message => { throw Object.assign(new Error(message), { response: { data: { error: message } } }); };
const next = () => globalThis.crypto?.randomUUID?.() ?? (Date.now() + "-" + Math.random().toString(36).slice(2));
const empty = () => ({
  specifications: [], endpoints: [], identities: [], reports: [], manual: [], nextScan: 1,
  settings: {...DEFAULT_SETTINGS},
});
let state = empty();
let storageAvailable = true;
try {
  const saved = JSON.parse(globalThis.localStorage?.getItem(KEY) || "null");
  if (saved && saved.version === 1 && ["specifications","endpoints","identities","reports","manual"].every(k => Array.isArray(saved[k])) && Number.isSafeInteger(saved.nextScan)) {
    state = {...empty(), ...saved, settings: {...DEFAULT_SETTINGS, ...saved.settings, allowed_targets: []}};
  }
} catch { storageAvailable = false; }
function persist() {
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify({...state, version: 1})); }
  catch { storageAvailable = false; }
}
export function desktopStorageAvailable() { return storageAvailable; }
const snapshot = value => JSON.parse(JSON.stringify(value));
const category = value => {
  const normalized = String(value ?? "").trim().toLowerCase().replaceAll("_"," ");
  const known = ["bola","bfla","mass assignment","unauthenticated access","authorized baseline", ...CHECKS.map(c => c[1].toLowerCase())];
  return known.includes(normalized) ? normalized : "recorded check";
};
function safeResult(raw, id, scanId, simulated) {
  const label = category(raw?.test_type ?? raw?.title);
  return {
    id, scan_id: scanId, method: "", path: simulated ? "Offline diagnostic" : "Endpoint omitted (metadata)",
    test_type: label, status_code: !simulated && Number.isInteger(raw?.status_code ?? raw?.status) &&
      (raw.status_code ?? raw.status) >= 100 && (raw.status_code ?? raw.status) <= 599 ? raw.status_code ?? raw.status : null,
    verdict: oneOf(raw?.verdict,simulated?["passed","review","error","skipped"]:["passed","vulnerable","review","error","skipped"],"review"),
    duration_ms: null, response_data: { reason: simulated ? "Synthetic fixture result. No HTTP request made." : "Imported recorded verdict; not independently verified." },
  };
}
function summarize(results, findings) {
  const n = v => results.filter(r=>r.verdict===v).length;
  return {
    total: results.length, passed: n("passed"), vulnerable:n("vulnerable"), review:n("review"),
    error:n("error"), skipped:n("skipped"), authorization_tests: results.length,
    findings:findings.length, baseline_checks:0, valid_baselines:0,
  };
}
function addReport(rawResults, rawFindings, simulated, label, date) {
  if (state.reports.length >= 50) fail("Offline workspace supports up to 50 reports.");
  if (!Array.isArray(rawResults) || !Array.isArray(rawFindings) || rawResults.length > MAX_RECORDS || rawFindings.length > MAX_RECORDS) fail("Invalid report or more than 1,000 metadata rows.");
  const id = state.nextScan++;
  const results = rawResults.map((r,i) => safeResult(r, id+"-"+(i+1), id, simulated));
  const findings = simulated ? [] : rawFindings.map((f,i)=>({
    id:id+"-F-"+(i+1), scan_id:id, result_id: f?.result_id == null ? null : results[rawResults.findIndex(r=>r?.id != null && String(r.id)===String(f.result_id))]?.id ?? null,
    title:"Imported recorded observation", category:category(f?.category), severity:oneOf(f?.severity,SEVERITIES,"info"),
    description:"Imported finding metadata only; independent verification remains pending.",
    remediation:"Review the original sanitized assessment and verify the relevant authorization control.",
    verified:false, created_at:stamp(date),
  }));
  const summary=summarize(results,findings);
  const scan={id,target:label,status:"completed",started_at:stamp(date),completed_at:stamp(date),total_tests:summary.total,
    passed:summary.passed,vulnerable:summary.vulnerable,review:summary.review,errors:summary.error,findings:findings.length};
  const severity=Object.fromEntries(SEVERITIES.map(level=>[level,findings.filter(f=>f.severity===level).length]));
  const report={scan,summary,results,findings,severity,assessment_mode:simulated?"offline_simulation":"imported_metadata",
    limitations:[simulated?"Synthetic offline fixture; no API was contacted.":"User-imported metadata, not independently verified.",
      "No request bodies, response bodies or credentials are retained."]};
  state.reports.unshift(report);
  persist();
  return snapshot(report);
}
export function runDesktopDiagnostic(fixtureId, selectedIds) {
  const fixture=FIXTURES.find(f=>f.id===fixtureId);
  if(!fixture || !Array.isArray(selectedIds)) fail("Select a diagnostic fixture.");
  const selected=CHECKS.filter(c=>selectedIds.includes(c[0]));
  if(!selected.length) fail("Select at least one diagnostic check.");
  return addReport(selected.map(c=>({title:c[1],verdict:fixture.decisions[CHECKS.indexOf(c)]})),[],true,fixture.label,new Date().toISOString());
}
export async function importDesktopReport(file) {
  if(!file || file.size>MAX_FILE || !file.name.toLowerCase().endsWith(".json")) fail("Select a sanitized JSON report no larger than 2 MB.");
  let input;
  try { input=JSON.parse(await file.text()); } catch { fail("Invalid JSON file."); }
  const raw=input?.report ?? input;
  const simulated=input?.simulated===true || raw?.assessment_mode==="offline_simulation" || raw?.kind==="simulation";
  if(!raw || (!raw.scan && !raw.summary)) fail("Expected an AuthZ Hunter assessment export.");
  const report=addReport(raw.results, simulated ? [] : raw.findings, simulated,
    simulated?"Imported offline simulation":"Imported assessment metadata",raw.scan?.completed_at ?? raw.createdAt ?? raw.created_at);
  return report;
}
async function importSpec(form) {
  const file=form?.get?.("file");
  if(!file || file.size>MAX_FILE || !file.name.toLowerCase().endsWith(".json")) fail("Desktop accepts JSON OpenAPI/Swagger files up to 2 MB.");
  let raw;
  try { raw=JSON.parse(await file.text()); } catch { fail("Invalid JSON specification."); }
  const version=raw?.openapi ?? raw?.swagger;
  if(typeof version!=="string" || !/^(3\.\d+\.\d+|2\.0)$/.test(version) || !raw.paths || Array.isArray(raw.paths) || typeof raw.paths!=="object") fail("Expected an OpenAPI or Swagger JSON specification.");
  const id=next(), name=text(raw.info?.title)||"Imported API";
  const rows=[];
  for(const [path,item] of Object.entries(raw.paths)) {
    if(!path.startsWith("/") || path.length>2048 || !item || typeof item!=="object") continue;
    for(const method of METHODS) {
      const op=item[method];
      if(!op || typeof op!=="object" || Array.isArray(op)) continue;
      const parameters=[...(Array.isArray(item.parameters)?item.parameters:[]),...(Array.isArray(op.parameters)?op.parameters:[])].slice(0,100)
        .filter(p=>p && typeof p.name==="string").map(p=>({name:text(p.name,80),in:oneOf(p.in,["path","query","header","cookie","body","formdata"],"unknown"),required:p.required===true}));
      rows.push({id:next(),specification_id:id,api_name:name,method:method.toUpperCase(),path,base_url:"Offline metadata only",parameters:JSON.stringify(parameters),request_body:"null",security:"[]"});
      if(rows.length>2000) fail("Specification exceeds 2,000 endpoint records.");
    }
  }
  if(state.specifications.length>=20 || state.endpoints.length+rows.length>4000) fail("Offline inventory capacity reached.");
  const specification={id,name,version:text(raw.info?.version)||version,base_url:"Offline metadata only",created_at:new Date().toISOString(),endpoint_count:rows.length};
  state.specifications.unshift(specification); state.endpoints.push(...rows); persist();
  return specification;
}
function updateIdentity(data,id) {
  if(data?.credentials && Object.keys(data.credentials).length) fail("Credentials are not accepted in the offline edition.");
  const name=text(data?.name), role=text(data?.role,80);
  if(!name || !role) fail("Name and role are required.");
  if(!id && state.identities.length>=100) fail("Identity limit reached.");
  // Store a descriptive offline profile only; authentication stays disabled.
  const profile=data?.auth_profile ?? "none";
  if(!["none","bearer","login"].includes(profile)) fail("Unsupported offline profile.");
  const record={id:id??next(),name,role,auth_type:"none",auth_profile:profile};
  if(id) {
    if(!state.identities.some(r=>r.id===id)) fail("Identity not found.");
    state.identities=state.identities.map(r=>r.id===id?record:r);
  } else state.identities.push(record);
  persist(); return record;
}
function addManual(data) {
  const fields=["finding_id","title","category","description","remediation"];
  const record=Object.fromEntries(fields.map(k=>[k,text(data?.[k],1500)]));
  if(fields.some(k=>!record[k])) fail("Complete every observation field.");
  if(state.manual.length>=100) fail("Manual observation limit reached.");
  if(state.manual.some(r=>r.finding_id===record.finding_id)) fail("Finding ID already exists.");
  Object.assign(record,{id:next(),created_at:new Date().toISOString(),severity:oneOf(data?.severity,SEVERITIES,"info"),
    source:oneOf(data?.source,["manual_user_reported","static_source_review","historical_record"],"manual_user_reported")});
  state.manual.unshift(record); persist(); return record;
}
function dashboard() {
  const findings=state.reports.flatMap(r=>r.findings), results=state.reports.flatMap(r=>r.results);
  const sev=Object.fromEntries(SEVERITIES.map(s=>[s,findings.filter(f=>f.severity===s).length]));
  return {
    statistics:{endpoints:state.endpoints.length,identities:state.identities.length,tests:results.length,coverage:0,passed:results.filter(r=>r.verdict==="passed").length,
      findings:findings.length,historical_findings:findings.length,baseline_checks:0,recorded_checks:results.length},
    latest_scan:state.reports[0]?.scan??null, identities:state.identities, recent_findings:findings.slice(0,10), severity:sev,
    methods:[...new Set(state.endpoints.map(e=>e.method))].map(method=>({method,count:state.endpoints.filter(e=>e.method===method).length})),
  };
}
const csvCell = value => {let s=String(value??""); if(/^\s*[=+@-]/.test(s)) s="'"+s; return '"'+s.replaceAll('"','""')+'"';};
function pdf(lines) {
  const ascii = value=>String(value).replace(/[^\x20-\x7e]/g,"?").replace(/([\\()])/g,"\\$1");
  const all=lines.flatMap(line=>String(line).match(/.{1,90}/g)||[""]);
  const objects=["<< /Type /Catalog /Pages 2 0 R >>","","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  const kids=[];
  for(let k=0;k<all.length;k+=42) {
    const page=objects.length+1; kids.push(page+" 0 R");
    const stream="BT /F1 10 Tf 45 790 Td 17 TL\n"+all.slice(k,k+42).map(line=>"("+ascii(line)+") Tj T*").join("\n")+"\nET";
    objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents "+(page+1)+" 0 R >>",
      "<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream");
  }
  objects[1]="<< /Type /Pages /Count "+kids.length+" /Kids ["+kids.join(" ")+"] >>";
  let output="%PDF-1.4\n";const offsets=[0];
  objects.forEach((o,i)=>{offsets.push(output.length);output+=(i+1)+" 0 obj\n"+o+"\nendobj\n";});
  const xref=output.length; output+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n";
  for(const offset of offsets.slice(1))output+=String(offset).padStart(10,"0")+" 00000 n \n";
  return output+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
}
function exportBlob(report,format) {
  const manual=Array.isArray(report), rows=manual?report.map(r=>[r.finding_id,r.title,r.severity,r.description,r.remediation]):
    [...report.results.map(r=>[r.test_type,r.verdict,r.status_code??""]),...report.findings.map(f=>[f.title,f.severity,"Review pending"])];
  const heading=manual?["ID","Title","Severity","Observation","Remediation"]:["Check","Recorded verdict","HTTP status"];
  if(format==="json")return new Blob([JSON.stringify(report,null,2)],{type:"application/json"});
  if(format==="csv")return new Blob([[heading,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n")],{type:"text/csv"});
  if(format==="pdf")return new Blob([pdf(["AuthZ Hunter - Offline report","No independent verification; imported or synthetic metadata.",...rows.map(row=>row.join(" | "))])],{type:"application/pdf"});
  return fail("Unsupported export format.");
}
function reportFor(id) {const report=state.reports.find(r=>String(r.scan.id)===id);if(!report)fail("Report not found.");return report;}
function verifySignal(config) {if(config?.signal?.aborted)fail("Request cancelled.");}
async function get(path, config) {
  verifySignal(config);
  const routes={
    "/health":()=>({status:"offline",mode:"desktop"}),
    "/dashboard":dashboard,
    "/specifications":()=>({specifications:state.specifications}),
    "/endpoints":()=>({endpoints:state.endpoints}),
    "/report-endpoints":()=>({endpoints:state.endpoints}),
    "/identities":()=>({identities:state.identities}),
    "/settings":()=>({settings:state.settings}),
    "/findings":()=>({findings:state.reports.flatMap(r=>r.findings)}),
    "/evidence":()=>({evidence:state.reports.flatMap(r=>r.results)}),
    "/report-evidence":()=>({evidence:state.reports.flatMap(r=>r.results)}),
    "/scans":()=>({scans:state.reports.map(r=>r.scan)}),
    "/manual-evidence":()=>({records:state.manual}),
    "/remediation/status":()=>({verification:null}),
  };
  if(Object.hasOwn(routes,path))return {data:snapshot(routes[path]())};
  let m;
  if((m=/^\/scans\/(\d+)\/results$/.exec(path)))return {data:{results:snapshot(reportFor(m[1]).results)}};
  if((m=/^\/reports\/(\d+)$/.exec(path)))return {data:{report:snapshot(reportFor(m[1]))}};
  if((m=/^\/reports\/(\d+)\/(json|csv|pdf)$/.exec(path)))return {data:exportBlob(reportFor(m[1]),m[2])};
  if((m=/^\/manual-evidence\/export\/(json|csv|pdf)$/.exec(path)))return {data:exportBlob(state.manual,m[1])};
  fail("This operation is unavailable offline.");
}
async function post(path, data) {
  if(path==="/import")return {data:await importSpec(data)};
  if(path==="/identities")return {data:updateIdentity(data)};
  if(path==="/manual-evidence")return {data:addManual(data)};
  if(path==="/settings/reset"){state.settings={...DEFAULT_SETTINGS};persist();return {data:{settings:snapshot(state.settings)}};}
  fail("Live requests and authentication are unavailable offline.");
}
async function put(path,data) {
  if(path==="/settings"){
    const fields=[["request_timeout",1,10],["rate_limit",1,5],["similarity_threshold",50,100]];
    const value={...DEFAULT_SETTINGS};
    for(const [k,min,max] of fields){const n=Number(data?.[k]);if(!Number.isFinite(n)||n<min||n>max)fail("Setting outside supported range.");value[k]=n;}
    state.settings=value;persist();return {data:{settings:snapshot(state.settings)}};
  }
  const m=/^\/identities\/([a-zA-Z0-9.-]+)$/.exec(path);
  if(m)return {data:updateIdentity(data,m[1])};
  fail("This operation is unavailable offline.");
}
async function remove(path) {
  const specMatch = /^\/desktop-inventory\/specifications\/([a-zA-Z0-9.-]+)$/.exec(path);
  if (specMatch) {
    const id = specMatch[1];
    if (!state.specifications.some(spec => spec.id === id)) fail("Specification not found.");
    const remainingEndpoints = state.endpoints.filter(endpoint => endpoint.specification_id !== id);
    const removed = state.endpoints.length - remainingEndpoints.length;
    const updated = {
      ...state,
      specifications: state.specifications.filter(spec => spec.id !== id),
      endpoints: remainingEndpoints,
    };
    // Commit storage before replacing the in-memory inventory so a failed save
    // cannot appear successful. Other records are preserved unchanged.
    try {
      if (!globalThis.localStorage) throw new Error("Storage unavailable");
      globalThis.localStorage.setItem(KEY, JSON.stringify({...updated, version:1}));
    } catch {
      storageAvailable = false;
      fail("Unable to save the change. The specification has not been deleted.");
    }
    state = updated;
    storageAvailable = true;
    return {data:{success:true, removed_endpoints:removed}};
  }
  const m=/^\/identities\/([a-zA-Z0-9.-]+)$/.exec(path);
  if(!m)fail("This operation is unavailable offline.");
  if(!state.identities.some(r=>r.id===m[1]))fail("Identity not found.");
  state.identities=state.identities.filter(r=>r.id!==m[1]);persist();return {data:{success:true}};
}
export default {get,post,put,delete:remove};
