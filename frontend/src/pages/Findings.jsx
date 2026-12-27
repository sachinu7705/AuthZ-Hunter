import RemediationStatusPanel from "../components/RemediationStatusPanel";
import ManualEvidencePanel from "../components/ManualEvidencePanel";
import { useEffect, useState } from "react";
import {
  ShieldAlert,
  RefreshCw,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import { Link } from "react-router-dom";
import api from "../services/api";
import { isDesktopOffline } from "../services/appMode";

import "../styles/api-pages.css";
import "../styles/results.css";

function requestFindings(signal) {
  return api.get("/findings", {
    signal,
    ...(isDesktopOffline ? {} : { params: { _view: Date.now() } })
  }).then(({ data }) => {
    if (!Array.isArray(data?.findings)) throw new Error("Invalid findings response");
    return data.findings;
  });
}

export default function Findings() {
  const [findings, setFindings] = useState([]);
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadFindings() {
    setLoading(true);
    setError("");
    setFindings([]);
    setExpanded(null);

    try {
      setFindings(await requestFindings());
    } catch {
      setError("Unable to load security findings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    requestFindings(controller.signal)
      .then((records) => {
        if (controller.signal.aborted) return;
        setFindings(records);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFindings([]);
        setError("Unable to load security findings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const filtered = findings.filter(
    (finding) =>
      filter === "all" ||
      finding.severity === filter
  );

  return (
    <div className="api-page">

      <div className="head">
        <div>
          <h1>Security Findings</h1>

          <p className="sub">
            Recorded API authorization findings
          </p>
        </div>

        <ShieldAlert size={30} />
      </div>

      <div className="results-metrics">

        {["critical", "high", "medium", "low"].map(
          (severity) => (

            <div className="card kpi" key={severity}>

              <span className={`severity-${severity}`}>
                {severity.toUpperCase()}
              </span>

              <div className="v">
                {
                  loading || error ? "—" : findings.filter(
                    (item) => item.severity === severity
                  ).length
                }
              </div>

            </div>
          )
        )}

      </div>

      {error && (
        <div className="api-alert api-error">
          {error}
        </div>
      )}

      <section className="card api-section">

        <div className="results-toolbar">

          <h2>
            <i />
            Recorded Security Findings
          </h2>

          <select
            className="api-input"
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value)
            }
          >
            <option value="all">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
            <option value="info">Informational</option>
          </select>

          <button
            className="btn ghost"
            onClick={loadFindings}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

        </div>

        {loading && (
          <div className="empty-state">
            Loading findings...
          </div>
        )}

        {!loading && !error && !filtered.length && (
          <div className="empty-state">
            No security findings available.
          </div>
        )}

        {!loading && !error && filtered.map((finding) => (

          <div
            className="finding-item"
            key={finding.id}
          >

            <div className="finding-header">

              <ShieldAlert
                size={24}
                className={`severity-${finding.severity}`}
              />

              <div className="finding-title">
                <strong>{finding.title}</strong>

                <span>
                  {finding.category} · Scan #{finding.scan_id}
                </span>
              </div>

              <span
                className={
                  `severity-badge severity-${finding.severity}`
                }
              >
                {finding.severity.toUpperCase()}
              </span>

              <button
                className="btn ghost"
                onClick={() =>
                  setExpanded(
                    expanded === finding.id
                      ? null
                      : finding.id
                  )
                }
              >
                {expanded === finding.id
                  ? <ChevronUp size={18} />
                  : <ChevronDown size={18} />}
              </button>

            </div>

            <p>{finding.description}</p>

            {expanded === finding.id && (

              <div className="finding-details">

                <h3>Recommended Remediation</h3>

                <p>{finding.remediation}</p>

                <h3>Verification Status</h3>

                <p>
                  {finding.verified
                    ? "Manually verified"
                    : "Manual verification pending"}
                </p>

                <h3>Detected At</h3>

                <p>{finding.created_at}</p>

                {isDesktopOffline && !finding.result_id ? <p className="sub">No linked evidence in the imported metadata.</p> : <Link
                  className="btn"
                  to={`/evidence?result=${finding.result_id}`}
                >
                  View Evidence
                </Link>}

              </div>

            )}

          </div>

        ))}

      </section>

      <ManualEvidencePanel view="findings" />

        <RemediationStatusPanel />
    </div>
  );
}
