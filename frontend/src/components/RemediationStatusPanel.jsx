import { useEffect, useState } from "react";
import api from "../services/api";
import { isDesktopOffline } from "../services/appMode";

export default function RemediationStatusPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    setError("");

    try {
      const response = await api.get("/remediation/status");
      setData(response.data.verification);
    } catch {
      setError("Verification evidence unavailable.");
    }
  }

  useEffect(() => {
    if (isDesktopOffline) return;
    const controller = new AbortController();
    api.get("/remediation/status", { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        setData(response.data.verification);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("Verification evidence unavailable.");
      });
    return () => controller.abort();
  }, []);

  if (isDesktopOffline) return <section className="card api-section"><h2><i />Remediation Verification</h2><p className="sub">No live runtime verification is performed in the offline workspace. Review imported assessment records separately.</p></section>;

  const metrics = data ? [
    ["Runtime policy controls",
      `${data.runtime_controls_passed}/${data.runtime_controls_total}`],
    ["Authorized baselines",
      `${data.valid_baselines}/${data.total_baselines}`],
    ["Allowed audit events", data.allowed_audit_events],
    ["Denied audit events", data.denied_audit_events],
    ["Container health at capture", data.container_health]
  ] : [];

  return (
    <section className="card api-section">

      <div className="results-toolbar">
        <h2><i />Remediation Verification</h2>
        <button className="btn ghost" onClick={load}>
          Refresh
        </button>
      </div>

      {error && <p>{error}</p>}
      {!data && !error && <p>Loading verification evidence...</p>}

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
            {new Date(data.generated_at).toLocaleString()}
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
