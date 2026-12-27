import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import api from "../services/api";
import "../styles/api-pages.css";
import "../styles/engine.css";

export default function ReportingEngine() {
  const [scans, setScans] = useState([]);
  const [target, setTarget] = useState("all");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/scans", { signal: controller.signal })
      .then(({ data }) => {
        setScans(data.scans || []);
        setError("");
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Unable to load stored assessments.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refresh]);

  const rows = scans.filter(scan => target === "all" || scan.target === target);
  const total = field => rows.reduce((sum, scan) => sum + Number(scan[field] || 0), 0);
  const targets = [...new Set(scans.map(scan => scan.target).filter(Boolean))];
  const targetLabel = value => value === "http://127.0.0.1:8000" ? "Sample API"
    : value === "http://127.0.0.1:8888" ? "OWASP crAPI" : value;

  return <div className="api-page">
    <div className="head">
      <div><h1>Test Engine</h1><p className="sub">Stored assessment results — private reporting</p></div>
      <button className="btn ghost" disabled={loading} onClick={() => {
        setLoading(true); setRefresh(value => value + 1);
      }}><RefreshCw size={16} /> Refresh</button>
    </div>
    <div className="endpoint-metrics">
      {[["Scans", rows.length], ["Tests executed", total("total_tests")],
        ["Passed", total("passed")], ["Recorded findings", total("findings")]].map(([label, value]) =>
        <div key={label} className="card kpi"><p className="sub">{label}</p><div className="v">{value}</div></div>)}
    </div>
    {error && <div className="api-alert api-error">{error}</div>}
    <section className="card api-section">
      <h2><i /> Assessment target</h2>
      <select className="api-input" aria-label="Assessment target" value={target} onChange={e => setTarget(e.target.value)}>
        <option value="all">All stored targets</option>
        {targets.map(value => <option key={value} value={value}>{targetLabel(value)}</option>)}
      </select>
      <p className="sub">Stored records only. No live requests are sent to lab targets.</p>
    </section>
    <section className="card api-section">
      <h2><i /> Stored assessments</h2>
      <div className="tablewrap"><table>
        <thead><tr><th>Scan</th><th>Target</th><th>Tests</th><th>Passed</th><th>Findings</th><th>Status</th></tr></thead>
        <tbody>{rows.map(scan => <tr key={scan.id}><td>#{scan.id}</td><td>{targetLabel(scan.target)}</td><td>{scan.total_tests}</td><td>{scan.passed}</td><td>{scan.findings}</td><td>{scan.status}</td></tr>)}</tbody>
      </table></div>
      {!rows.length && <p className="sub">{loading ? "Loading…" : "No matching stored assessments."}</p>}
      <Link className="btn ghost" to="/history">View scan history and details</Link>
      <Link className="btn ghost" to="/evidence">Evidence</Link>
    </section>
  </div>;
}
