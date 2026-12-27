import { useEffect, useState } from "react";
import api from "../services/api";
import { isDesktopOffline } from "../services/appMode";

function formatCount(passed, total) {
  return Number.isInteger(passed) && Number.isInteger(total) && passed >= 0 &&
    total >= passed ? `${passed}/${total}` : "N/A";
}

function formatDate(value) {
  if (!value) return "N/A";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "N/A" : date.toLocaleString();
}

function requestVerification(signal) {
  return api.get("/remediation/status", {
    signal,
    params: { _view: Date.now() }
  }).then(({ data }) => {
    if (data?.success !== true) throw new Error("Invalid verification response");
    return data;
  });
}

export default function RemediationStatusPanel() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError("");
    setReport(null);

    try {
      setReport(await requestVerification());
    } catch {
      setError("Unable to load verification evidence.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isDesktopOffline) return;
    const controller = new AbortController();
    requestVerification(controller.signal)
      .then((current) => {
        if (controller.signal.aborted) return;
        setReport(current);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setReport(null);
        setError("Unable to load verification evidence.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  if (isDesktopOffline) return <section className="card api-section"><h2><i />Remediation Verification</h2><p className="sub">No live runtime verification is performed in the offline workspace. Review imported assessment records separately.</p></section>;

  const data = report?.verification;
  const metrics = data ? [
    ["Runtime policy controls", formatCount(data.runtime_controls_passed, data.runtime_controls_total)],
    ["Authorized baselines", formatCount(data.valid_baselines, data.total_baselines)],
    ["Allowed audit events", data.allowed_audit_events ?? "N/A"],
    ["Denied audit events", data.denied_audit_events ?? "N/A"],
    ["Container health at capture", data.container_health ?? "N/A"]
  ] : [];

  return (
    <section className="card api-section">

      <div className="results-toolbar">
        <h2><i />Remediation Verification</h2>
        <button className="btn ghost" onClick={load} disabled={loading}>
          Refresh
        </button>
      </div>

      {error && <p role="alert">{error}</p>}
      {loading && <p className="sub">Loading verification evidence...</p>}
      {!loading && !data && !error && (
        <p className="sub">
          {report?.status === "invalid_report"
            ? "Verification evidence is invalid or unreadable."
            : "No verification evidence is currently available."}
        </p>
      )}

      {data && (
        <>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: 12,
            margin: "16px 0"
          }}>
            {metrics.map(([label, value]) => (
              <div className="card kpi" key={label}>
                <span>{label}</span>
                <div className="v">{value}</div>
              </div>
            ))}
          </div>

          <p>
            Evidence recorded:{" "}
            {formatDate(data.generated_at)}
          </p>

          <p className="sub">
            {report?.report_source === "automated_runtime_verification"
              ? "Source: automated runtime report (recorded container and log checks). N/A means not recorded."
              : "Source: recorded defensive verification evidence. N/A means not recorded."}
          </p>
          <p className="sub">
            Defensive runtime policy verification and authorized
            baseline evidence only. This panel does not independently verify live vulnerability findings. Live cross-account HTTP
            rejection remains unverified.
          </p>
        </>
      )}

    </section>
  );
}
