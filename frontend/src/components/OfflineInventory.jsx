import { useState } from "react";
import { Link } from "react-router-dom";
import { UploadCloud, FileCode, Search, Trash2, Network, RefreshCw, ShieldCheck } from "lucide-react";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options", "trace"];
const LIMIT = 2 * 1024 * 1024;
const MAX_ENDPOINTS = 2000;

function textField(value, fallback, maxLength = 150) {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, maxLength) : fallback;
}

function parseInventory(raw, filename) {
  const spec = JSON.parse(raw);
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) {
    throw new Error("The file must contain a JSON specification object.");
  }

  const version = spec.openapi || spec.swagger;
  if (typeof version !== "string" || !/^(3\.\d+\.\d+|2\.0)$/.test(version)) {
    throw new Error("Expected an OpenAPI 3.x or Swagger 2.0 JSON document.");
  }

  if (!spec.paths || typeof spec.paths !== "object" || Array.isArray(spec.paths)) {
    throw new Error("The specification must contain a paths object.");
  }

  const endpoints = [];
  for (const [path, item] of Object.entries(spec.paths)) {
    if (!path.startsWith("/") || path.length > 2048 ||
        !item || typeof item !== "object" || Array.isArray(item)) continue;

    for (const method of METHODS) {
      const operation = item[method];
      if (!operation || typeof operation !== "object" || Array.isArray(operation)) continue;

      // Retain only display metadata; never resolve references or use request data.
      endpoints.push({ method: method.toUpperCase(), path });
      if (endpoints.length > MAX_ENDPOINTS) {
        throw new Error("This preview supports up to 2,000 endpoint records per file.");
      }
    }
  }

  return {
    id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    filename: textField(filename, "Specification.json"),
    title: textField(spec.info?.title, "Untitled API"),
    version: textField(spec.info?.version, "Unspecified"),
    format: version,
    importedAt: new Date().toISOString(),
    endpoints,
  };
}

export default function OfflineInventory({ mode, catalog, onCatalogChange }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("ALL");
  const [specification, setSpecification] = useState("all");
  const [selected, setSelected] = useState(null);

  const isImport = mode === "import";
  const allEndpoints = catalog.flatMap(spec => spec.endpoints.map((endpoint, index) => ({
    ...endpoint, id: `${spec.id}-${index}`, specId: spec.id, title: spec.title, version: spec.version,
  })));
  const filter = query.trim().toLowerCase();
  const rows = allEndpoints.filter(endpoint =>
    (method === "ALL" || endpoint.method === method) &&
    (specification === "all" || endpoint.specId === specification) &&
    (!filter || `${endpoint.path} ${endpoint.method} ${endpoint.title}`.toLowerCase().includes(filter))
  );
  const selectedEndpoint = rows.find(endpoint => endpoint.id === selected);

  async function importFile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!file || busy) return;
    setError("");
    setMessage("");
    if (!file.name.toLowerCase().endsWith(".json")) {
      setError("Choose a JSON OpenAPI or Swagger file.");
      return;
    }
    if (file.size > LIMIT) {
      setError("Maximum file size is 2 MB.");
      return;
    }
    setBusy(true);
    try {
      const metadata = parseInventory(await file.text(), file.name);
      onCatalogChange(previous => [...previous, metadata]);
      setMessage(`Imported ${metadata.title}: ${metadata.endpoints.length} endpoint records.`);
      setFile(null);
      form.reset();
    } catch (err) {
      setError(err instanceof SyntaxError ? "Invalid JSON. Check your file syntax." : err.message || "Unable to import this file.");
    } finally {
      setBusy(false);
    }
  }

  function removeSpec(id) {
    onCatalogChange(previous => previous.filter(spec => spec.id !== id));
    if (specification === id) setSpecification("all");
    setSelected(null);
    setMessage("Specification removed from this session.");
  }

  function resetFilters() {
    setQuery("");
    setMethod("ALL");
    setSpecification("all");
    setSelected(null);
  }

  const getCount = allEndpoints.filter(endpoint => endpoint.method === "GET").length;
  const metrics = isImport
    ? [["Imported specifications", catalog.length], ["Endpoint records", allEndpoints.length]]
    : [["Total endpoints", allEndpoints.length], ["GET endpoints", getCount], ["Other methods", allEndpoints.length - getCount], ["Matching records", rows.length]];

  return (
    <div className="offline-inventory">
      <style>{`
        .offline-inventory { color:#153243; }
        .offline-inventory .inv-notice { background:#e9f7fa; border:1px solid #bcdde5; color:#376878; border-radius:11px; padding:12px 15px; margin-bottom:18px; display:flex; align-items:center; gap:9px; font-size:13px; }
        .offline-inventory .inv-card { padding:19px; margin-bottom:18px; min-width:0; }
        .offline-inventory .inv-card h2 { display:flex; align-items:center; gap:8px; font-size:15px; margin:0 0 15px; }
        .offline-inventory .inv-card h2 svg {color:#087f98;}
        .offline-inventory .inv-metrics { display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;margin-bottom:18px; }
        .offline-inventory .inv-metric { padding:18px;min-width:0; }
        .offline-inventory .inv-metric span {color:#557383;font-size:13px;}
        .offline-inventory .inv-metric strong {display:block;font-size:32px;margin-top:10px;}
        .offline-inventory .inv-upload {display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:170px;padding:20px;background:#eef9fb;border:1px dashed #88bfcb;border-radius:13px;cursor:pointer;text-align:center;}
        .offline-inventory .inv-upload svg {color:#087f98;}
        .offline-inventory .inv-upload small {color:#557383;}
        .offline-inventory .inv-actions {display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px;}
        .offline-inventory .inv-alert {padding:12px;border-radius:9px;margin-top:12px;background:#e6f8ef;color:#087e60;}
        .offline-inventory .inv-error {padding:12px;border-radius:9px;margin-top:12px;background:#fdebf1;color:#ad3557;}
        .offline-inventory .inv-scroll {overflow-x:auto;}
        .offline-inventory .inv-table {width:100%;border-collapse:collapse;text-align:left;font-size:13px;}
        .offline-inventory .inv-table th,.offline-inventory .inv-table td {padding:12px 9px;border-bottom:1px solid #d8e9ef;vertical-align:middle;}
        .offline-inventory .inv-table th {background:#f0f8fa;color:#557383;}
        .offline-inventory .inv-toolbar {display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px;}
        .offline-inventory .inv-search {display:flex;gap:8px;align-items:center;flex:1;min-width:190px;}
        .offline-inventory .inv-search input {width:100%;min-width:0;}
        .offline-inventory .inv-control {min-height:40px;padding:8px 10px;border:1px solid #c0dfe7;border-radius:9px;background:#fafdfd;color:#153243;font:inherit;}
        .offline-inventory .inv-method {font-size:12px;font-weight:700;color:#087f98;background:#e9f7fa;padding:5px 8px;border-radius:7px;white-space:nowrap;}
        .offline-inventory .inv-empty {padding:24px 8px;text-align:center;color:#557383;}
        .offline-inventory .inv-path {font-family:monospace;white-space:pre-wrap;overflow-wrap:anywhere;}
        .offline-inventory .inv-detail {display:grid;grid-template-columns:auto 1fr;gap:10px 15px;align-items:baseline;font-size:14px;}
        .offline-inventory .inv-detail dt {color:#557383;}
        .offline-inventory .inv-detail dd {margin:0;min-width:0;}
      `}</style>

      <div className="head">
        <div>
          <h1>{isImport ? "API Import" : "Endpoints"}</h1>
          <p className="sub">{isImport ? "Preview local API specification files" : "Search imported API endpoint metadata"}</p>
        </div>
        {!isImport && <button className="btn ghost" onClick={resetFilters}><RefreshCw size={16} /> Reset filters</button>}
      </div>

      <div className="inv-notice"><ShieldCheck size={19} /> Offline preview · no uploads, remote references or API requests. Only metadata is kept for this session.</div>

      <div className="inv-metrics">
        {metrics.map(([label, value]) => <div className="card inv-metric" key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>

      {isImport ? <>
        <section className="card inv-card">
          <h2><UploadCloud size={19} /> Import API specification</h2>
          <form onSubmit={importFile}>
            <label className="inv-upload">
              <UploadCloud size={43} />
              <strong>{file?.name || "Choose an OpenAPI or Swagger JSON file"}</strong>
              <small>JSON — Maximum 2 MB</small>
              <input type="file" accept=".json,application/json" disabled={busy}
                onChange={event => { setFile(event.target.files?.[0] || null); setError(""); setMessage(""); }} />
            </label>
            {error && <div className="inv-error" role="alert">{error}</div>}
            {message && <div className="inv-alert" role="status">{message}</div>}
            <div className="inv-actions">
              <button className="btn" type="submit" disabled={busy || !file}><FileCode size={17} /> {busy ? "Reading file…" : "Import local file"}</button>
              <Link className="btn ghost" to="/endpoints">View endpoints</Link>
            </div>
          </form>
        </section>
        <section className="card inv-card">
          <h2><FileCode size={19} /> Imported specifications</h2>
          <div className="inv-scroll">
            <table className="inv-table">
              <thead><tr><th>API name</th><th>Version</th><th>Format</th><th>Endpoints</th><th>Imported file</th><th>Action</th></tr></thead>
              <tbody>{catalog.map(spec => <tr key={spec.id}><td>{spec.title}</td><td>{spec.version}</td><td>{spec.format}</td><td>{spec.endpoints.length}</td><td>{spec.filename}</td><td><button className="btn ghost" title="Remove specification from preview" onClick={() => removeSpec(spec.id)}><Trash2 size={15} /> Remove</button></td></tr>)}</tbody>
            </table>
          </div>
          {!catalog.length && <p className="inv-empty">No specifications imported yet.</p>}
        </section>
      </> : <>
        <section className="card inv-card">
          <h2><Network size={19} /> Endpoint inventory</h2>
          <div className="inv-toolbar">
            <div className="inv-search"><Search size={18} /><input className="inv-control" aria-label="Search endpoints" placeholder="Search endpoints…" value={query} onChange={event => {setQuery(event.target.value);setSelected(null);}} /></div>
            <select className="inv-control" aria-label="Filter by method" value={method} onChange={event => {setMethod(event.target.value);setSelected(null);}}>
              <option value="ALL">All methods</option>
              {METHODS.map(value => <option value={value.toUpperCase()} key={value}>{value.toUpperCase()}</option>)}
            </select>
            <select className="inv-control" aria-label="Filter by specification" value={specification} onChange={event => {setSpecification(event.target.value);setSelected(null);}}>
              <option value="all">All specifications</option>
              {catalog.map(spec => <option value={spec.id} key={spec.id}>{spec.title}</option>)}
            </select>
          </div>
          <div className="inv-scroll">
            <table className="inv-table">
              <thead><tr><th>Method</th><th>Endpoint</th><th>API</th><th>Details</th></tr></thead>
              <tbody>{rows.map(endpoint => <tr key={endpoint.id}><td><span className="inv-method">{endpoint.method}</span></td><td className="inv-path">{endpoint.path}</td><td>{endpoint.title}</td><td><button className="btn ghost" aria-expanded={selected === endpoint.id} onClick={() => setSelected(selected === endpoint.id ? null : endpoint.id)}>{selected === endpoint.id ? "Close" : "View"}</button></td></tr>)}</tbody>
            </table>
          </div>
          {!rows.length && <div className="inv-empty">{catalog.length ? "No matching endpoints." : <>Import a local specification to populate the inventory. <Link to="/import">Open API Import</Link></>}</div>}
        </section>
        {selectedEndpoint && <section className="card inv-card">
          <h2><FileCode size={19} /> Endpoint metadata</h2>
          <dl className="inv-detail"><dt>API</dt><dd>{selectedEndpoint.title}</dd><dt>Version</dt><dd>{selectedEndpoint.version}</dd><dt>Method</dt><dd>{selectedEndpoint.method}</dd><dt>Path</dt><dd className="inv-path">{selectedEndpoint.path}</dd></dl>
          <p className="sub">Request schemas, credentials and server connection details are not retained by this preview.</p>
        </section>}
      </>}
    </div>
  );
}
