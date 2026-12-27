import { useState } from "react";
import {
  Play, RotateCcw, Download, CheckCircle2, ShieldCheck,
  Activity, ClipboardList, AlertCircle, History,
} from "lucide-react";

const CHECKS = [
  { id: "baseline", title: "Baseline classification", description: "Check a fictional authorized baseline record." },
  { id: "policy", title: "Policy decision review", description: "Compare a recorded fictional decision with its declared expectation." },
  { id: "evidence", title: "Evidence completeness", description: "Check whether the fixture contains sufficient review metadata." },
  { id: "scope", title: "Scope documentation", description: "Review the fictional assessment's scope documentation." },
];

const FIXTURES = {
  sample: {
    name: "Sample API — offline fixture",
    description: "Complete synthetic records for a routine review.",
    checks: {
      baseline: ["passed", "The stored baseline is marked valid."],
      policy: ["passed", "The recorded decision matches the declared expectation."],
      evidence: ["passed", "Required review metadata is present."],
      scope: ["passed", "The fixture contains a documented scope."],
    },
  },
  crapi: {
    name: "OWASP crAPI-style — offline fixture",
    description: "Fictional records with an incomplete evidence item. No real crAPI instance is contacted.",
    checks: {
      baseline: ["passed", "The fixture contains a valid baseline record."],
      policy: ["passed", "The recorded decision matches the declared expectation."],
      evidence: ["review", "The fictional record lacks an independent review reference."],
      scope: ["passed", "The fixture contains a documented scope."],
    },
  },
  incomplete: {
    name: "Incomplete assessment — offline fixture",
    description: "Synthetic records with missing documentation and uncertain outcomes.",
    checks: {
      baseline: ["review", "The baseline record is incomplete."],
      policy: ["review", "The declared expectation is not documented."],
      evidence: ["error", "The fixture has no evidence record for this item."],
      scope: ["passed", "A fictional scope statement is present."],
    },
  },
};

const summaryOf = (results) => ({
  total: results.length,
  passed: results.filter(result => result.verdict === "passed").length,
  review: results.filter(result => result.verdict === "review").length,
  errors: results.filter(result => result.verdict === "error").length,
});

function saveReport(run) {
  const report = {
    format: "authz-hunter-offline-simulation-v1",
    simulated: true,
    live_assessment: false,
    notice: "Synthetic fixture results only. These are not verified vulnerability findings.",
    ...run,
  };
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `authz-offline-${run.id}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function OfflineEngine({ runs, onRunsChange }) {
  const [fixture, setFixture] = useState("sample");
  const [selected, setSelected] = useState(CHECKS.map(check => check.id));
  const [currentId, setCurrentId] = useState(runs[0]?.id || null);
  const [filter, setFilter] = useState("all");

  const current = runs.find(run => run.id === currentId);
  const summary = summaryOf(current?.results || []);
  const visibleResults = (current?.results || []).filter(
    result => filter === "all" || result.verdict === filter
  );

  function toggle(id) {
    setSelected(previous => previous.includes(id)
      ? previous.filter(item => item !== id)
      : [...previous, id]);
  }

  function runSimulation() {
    if (!selected.length) return;
    const scenario = FIXTURES[fixture];
    const results = CHECKS.filter(check => selected.includes(check.id)).map(check => {
      const [verdict, explanation] = scenario.checks[check.id];
      return { id: check.id, title: check.title, verdict, explanation };
    });
    const run = {
      id: `SIM-${globalThis.crypto?.randomUUID?.().slice(0, 8) || Date.now().toString(36)}`,
      fixture: scenario.name,
      created_at: new Date().toISOString(),
      results,
      summary: summaryOf(results),
    };
    onRunsChange(previous => [run, ...previous].slice(0, 30));
    setCurrentId(run.id);
    setFilter("all");
  }

  function reset() {
    setFixture("sample");
    setSelected(CHECKS.map(check => check.id));
    setCurrentId(null);
    setFilter("all");
  }

  const stats = [
    ["Checks executed", summary.total, Activity, ""],
    ["Passed", summary.passed, CheckCircle2, "good"],
    ["Review required", summary.review, ClipboardList, "warn"],
    ["Errors", summary.errors, AlertCircle, "bad"],
  ];

  return (
    <div className="offline-engine">
      <style>{`
        .offline-engine { color: #153243; }
        .offline-engine .offline-notice { background:#e9f7fa; border:1px solid #bcdde5; color:#376878; border-radius:11px; padding:12px 15px; margin:0 0 18px; display:flex; align-items:center; gap:9px; font-size:13px; }
        .offline-engine .offline-metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin-bottom:18px; }
        .offline-engine .offline-metric { padding:18px; min-width:0; }
        .offline-engine .offline-metric-label { display:flex; align-items:center; justify-content:space-between; gap:8px; color:#557383; font-size:13px; }
        .offline-engine .offline-metric strong { display:block; font-size:32px; margin-top:10px; }
        .offline-engine .good { color:#08836a; }
        .offline-engine .warn { color:#a46b16; }
        .offline-engine .bad { color:#c04464; }
        .offline-engine .offline-grid { display:grid; grid-template-columns:minmax(0,1.2fr) minmax(0,1fr); gap:16px; margin-bottom:18px; }
        .offline-engine .offline-card { padding:19px; min-width:0; margin-bottom:18px; }
        .offline-engine .offline-grid .offline-card { margin-bottom:0; }
        .offline-engine .offline-card h2 { margin:0 0 16px; font-size:15px; display:flex; align-items:center; gap:8px; }
        .offline-engine .offline-card h2 svg { color:#087f98; }
        .offline-engine .offline-label { display:block; margin:0 0 8px; font-size:13px; font-weight:600; }
        .offline-engine .offline-select { width:100%; min-height:42px; padding:9px 12px; border:1px solid #c0dfe7; border-radius:9px; background:#fafdfd; color:#153243; font:inherit; }
        .offline-engine .offline-check { display:flex; align-items:flex-start; gap:10px; padding:13px; border:1px solid #d1e5ec; border-radius:10px; margin-top:10px; cursor:pointer; }
        .offline-engine .offline-check input { margin-top:3px; accent-color:#087f98; flex-shrink:0; }
        .offline-engine .offline-check strong,.offline-engine .offline-check small { display:block; }
        .offline-engine .offline-check small { color:#557383; font-size:12px; margin-top:4px; line-height:1.5; }
        .offline-engine .offline-actions { display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin:16px 0 0; }
        .offline-engine .offline-toolbar { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }
        .offline-engine .offline-toolbar h2 { margin:0; }
        .offline-engine .offline-toolbar select { width:auto; }
        .offline-engine .offline-toolbar .offline-actions { margin:0; }
        .offline-engine .offline-empty { padding:30px 14px; text-align:center; color:#557383; }
        .offline-engine .offline-table { width:100%; border-collapse:collapse; text-align:left; font-size:13px; }
        .offline-engine .offline-table th,.offline-engine .offline-table td { padding:12px 9px; border-bottom:1px solid #d8e9ef; vertical-align:top; }
        .offline-engine .offline-table th { background:#f0f8fa; color:#557383; }
        .offline-engine .offline-scroll { overflow-x:auto; margin-top:12px; }
        .offline-engine .offline-progress { display:flex; height:10px; background:#dbe8ee; overflow:hidden; border-radius:20px; margin:18px 0; }
        .offline-engine .offline-progress span { display:block; height:100%; }
        .offline-engine .offline-status { font-weight:700; font-size:12px; text-transform:uppercase; white-space:nowrap; }
        .offline-engine .offline-run { display:block; width:100%; text-align:left; padding:12px; background:#f6fbfd; border:1px solid #d1e5ec; border-radius:10px; color:#153243; margin-top:9px; cursor:pointer; }
        .offline-engine .offline-run[aria-pressed=true] { border-color:#1997b1; background:#e0f3f8; }
        .offline-engine .offline-run small { display:block; margin-top:4px; color:#557383; }
        @media(max-width:900px){ .offline-engine .offline-grid { grid-template-columns:1fr; } .offline-engine .offline-metrics{ grid-template-columns:repeat(2,minmax(0,1fr)); } }
        @media(max-width:530px){ .offline-engine .offline-metrics {grid-template-columns:1fr;} }
      `}</style>

      <div className="head">
        <div>
          <h1>Test Engine</h1>
          <p className="sub">Offline authorization assessment diagnostics</p>
        </div>
        <button type="button" className="btn ghost" onClick={reset}>
          <RotateCcw size={16} /> Reset
        </button>
      </div>

      <div className="offline-notice">
        <ShieldCheck size={20} />
        Synthetic fixtures only · no target connections, credentials or live security findings.
      </div>

      <div className="offline-metrics">
        {stats.map(([label, value, Icon, color]) => (
          <div className="card offline-metric" key={label}>
            <div className="offline-metric-label"><span>{label}</span><Icon size={18} /></div>
            <strong className={color}>{value}</strong>
          </div>
        ))}
      </div>

      <div className="offline-grid">
        <section className="card offline-card">
          <h2><ClipboardList size={18} /> Simulation configuration</h2>
          <label className="offline-label" htmlFor="offline-fixture">Scenario</label>
          <select id="offline-fixture" className="offline-select" value={fixture} onChange={event => setFixture(event.target.value)}>
            {Object.entries(FIXTURES).map(([id, scenario]) => <option key={id} value={id}>{scenario.name}</option>)}
          </select>
          <p className="sub" style={{margin:"10px 0 14px"}}>{FIXTURES[fixture].description}</p>

          <div className="offline-toolbar">
            <strong>Diagnostic checks</strong>
            <button type="button" className="btn ghost" onClick={() => setSelected(selected.length === CHECKS.length ? [] : CHECKS.map(check => check.id))}>
              {selected.length === CHECKS.length ? "Deselect all" : "Select all"}
            </button>
          </div>

          {CHECKS.map(check => (
            <label className="offline-check" key={check.id}>
              <input type="checkbox" checked={selected.includes(check.id)} onChange={() => toggle(check.id)} />
              <span><strong>{check.title}</strong><small>{check.description}</small></span>
            </label>
          ))}

          <div className="offline-actions">
            <button type="button" className="btn" disabled={!selected.length} onClick={runSimulation}>
              <Play size={17} /> Run offline simulation
            </button>
            <span className="sub">{selected.length} selected</span>
          </div>
        </section>

        <section className="card offline-card">
          <h2><History size={18} /> Simulation history</h2>
          {!runs.length && <p className="offline-empty">No simulations executed yet.</p>}
          {runs.map(run => (
            <button key={run.id} type="button" className="offline-run" aria-pressed={run.id === currentId} onClick={() => { setCurrentId(run.id); setFilter("all"); }}>
              <strong>{run.id} — {run.fixture}</strong>
              <small>{run.summary.total} checks · {run.summary.passed} passed · {run.summary.review} review · {run.summary.errors} errors</small>
              <small>{new Date(run.created_at).toLocaleString()}</small>
            </button>
          ))}
          {runs.length > 0 && <p className="sub" style={{marginTop:12}}>Up to 30 synthetic runs are retained in the desktop workspace. Use Settings to manage persistence or clear history.</p>}
        </section>
      </div>

      <section className="card offline-card">
        <div className="offline-toolbar">
          <h2><Activity size={18} /> {current ? `Results — ${current.id}` : "Diagnostic results"}</h2>
          {current && <div className="offline-actions">
            <select className="offline-select" aria-label="Filter verdicts" value={filter} onChange={event => setFilter(event.target.value)}>
              <option value="all">All verdicts</option>
              <option value="passed">Passed</option>
              <option value="review">Review</option>
              <option value="error">Error</option>
            </select>
            <button className="btn ghost" type="button" onClick={() => saveReport(current)}><Download size={16} /> Export JSON</button>
          </div>}
        </div>
        {!current ? <p className="offline-empty">Select a scenario and run an offline simulation to view results.</p> : <>
          <p className="sub" style={{marginTop:12}}>{current.fixture}</p>
          <div className="offline-progress" aria-label="Simulation verdict breakdown">
            {[[summary.passed,"#159b78"],[summary.review,"#d5a043"],[summary.errors,"#d65d78"]].map(([count, color]) => (
              <span key={color} style={{width: `${count / summary.total * 100}%`, background:color}} />
            ))}
          </div>
          <div className="offline-scroll">
            <table className="offline-table">
              <thead><tr><th>Diagnostic check</th><th>Verdict</th><th>Explanation</th></tr></thead>
              <tbody>
                {visibleResults.map(result => (
                  <tr key={result.id}>
                    <td>{result.title}</td>
                    <td className={`offline-status ${result.verdict === "passed" ? "good" : result.verdict === "review" ? "warn" : "bad"}`}>{result.verdict}</td>
                    <td>{result.explanation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!visibleResults.length && <p className="offline-empty">No results match this filter.</p>}
          <p className="sub" style={{marginTop:15}}>Results are generated from fixed fictional records and do not establish the security of an actual API.</p>
        </>}
      </section>
    </div>
  );
}
