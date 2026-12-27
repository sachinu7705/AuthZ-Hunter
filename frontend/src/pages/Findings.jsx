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
import { useHiddenScanKeys, hiddenScanIds } from "../services/scanVisibility";

import "../styles/api-pages.css";
import "../styles/results.css";

async function requestFindings(signal) {
  const options = {
    signal,
    ...(isDesktopOffline ? {} : { params: { _view: Date.now() } })
  };
  const [findingsResponse, scansResponse] = await Promise.all([
    api.get("/findings", options),
    api.get("/scans", options)
  ]);
  const findings = findingsResponse.data?.findings;
  const scans = scansResponse.data?.scans;
  if (!Array.isArray(findings) || !Array.isArray(scans)) {
    throw new Error("Invalid findings or scans response");
  }
  return { findings, scans };
}

export default function Findings() {
  const [findings, setFindings] = useState([]);
  const [scans, setScans] = useState([]);
  const hiddenKeys = useHiddenScanKeys();
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadFindings() {
    setLoading(true);
    setError("");
    setFindings([]);
    setScans([]);
    setExpanded(null);

    try {
      const { findings: records, scans: currentScans } = await requestFindings();
      setFindings(records);
      setScans(currentScans);
    } catch {
      setError("Unable to load security findings and scan visibility information.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    requestFindings(controller.signal)
      .then(({ findings: records, scans: currentScans }) => {
        if (controller.signal.aborted) return;
        setFindings(records);
        setScans(currentScans);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFindings([]);
        setScans([]);
        setError("Unable to load security findings and scan visibility information.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const hiddenIds = hiddenScanIds(scans, hiddenKeys);
  const visibleFindings = findings.filter(finding => !hiddenIds.has(String(finding.scan_id)));
  const hiddenCount = findings.length - visibleFindings.length;

  const filtered = visibleFindings.filter(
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
            Recorded API authorization findings · Counts reflect visible scans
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
                  loading || error ? "—" : visibleFindings.filter(
                    (item) => item.severity === severity
                  ).length
                }
              </div>

            </div>
          )
        )}

      </div>

      {!loading && !error && hiddenCount > 0 && (
        <p className="sub">
          {hiddenCount} finding(s) hidden by this browser's scan preferences.
          Stored findings remain intact.{" "}<Link to="/history">Restore from Scan History</Link>.
        </p>
      )}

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
            {visibleFindings.length
              ? "No visible findings match the selected severity."
              : hiddenCount
                ? "All recorded scan findings are hidden. Restore scans in Scan History."
                : "No security findings available."}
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
