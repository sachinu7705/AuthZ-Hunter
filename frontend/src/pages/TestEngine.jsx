import { useCallback, useEffect, useState } from "react";

import {
  ShieldCheck,
  ShieldAlert,
  Play,
  Activity,
  Settings2,
  Target,
  LockKeyhole,
  RefreshCw,
  Car,
  Package,
} from "lucide-react";

import api from "../services/api";

import "../styles/api-pages.css";
import "../styles/engine.css";

const testModules = [
  {
    id: "bola",
    name: "BOLA",
    description: "Broken Object Level Authorization",
  },
  {
    id: "bfla",
    name: "BFLA",
    description: "Broken Function Level Authorization",
  },
  {
    id: "mass_assignment",
    name: "Mass Assignment",
    description: "Unauthorized protected field modification",
  },
  {
    id: "unauthenticated",
    name: "Unauthenticated Access",
    description: "Missing authentication checks",
  },
];

const emptySummary = {
  total: 0,
  passed: 0,
  vulnerable: 0,
  review: 0,
  error: 0,
  skipped: 0,
  valid_baselines: 0,
  failed_baselines: 0,
};

export default function TestEngine() {
  const [targets, setTargets] = useState([]);
  const [targetId, setTargetId] = useState("sample");
  const [identities, setIdentities] = useState([]);

  const [ownerId, setOwnerId] = useState("");
  const [candidateId, setCandidateId] = useState("");

  const [resources, setResources] = useState(null);
  const [discovering, setDiscovering] = useState(false);
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState(
    testModules.map((module) => module.id)
  );

  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [results, setResults] = useState([]);
  const [summary, setSummary] = useState(emptySummary);
  const [scanId, setScanId] = useState(null);

  const target = targets.find(
    (item) => item.id === targetId
  );

  const supported = target?.supported_modules || [];

  const activeModules = selected.filter(
    (id) => supported.includes(id)
  );

  const isCrAPI = targetId === "crapi";

  const identitiesReady =
    !isCrAPI ||
    Boolean(
      ownerId &&
      candidateId &&
      ownerId !== candidateId &&
      resources?.owner?.identity_id === Number(ownerId) &&
      resources?.candidate?.identity_id === Number(candidateId) &&
      resources?.owner?.account_id !== resources?.candidate?.account_id
    );

  const loadConfiguration = useCallback(async (signal) => {

    try {
      const responses = await Promise.allSettled([
        api.get("/targets", { timeout: 15000, signal }),
        api.get("/identities", { signal }),
        api.get("/settings", { signal }),
      ]);

      if (signal?.aborted) return;

      setError("");

      const [targetResult, userResult, settingsResult] =
        responses;

      const failures = [];

      if (targetResult.status === "fulfilled") {
        setTargets(targetResult.value.data.targets || []);
      } else {
        setTargets([]);
        failures.push("targets");
      }

      if (userResult.status === "fulfilled") {
        const users =
          userResult.value.data.identities || [];

        setIdentities(users);

        const loginUsers = users.filter(
          (user) => user.auth_type === "login"
        );

        setOwnerId((previous) =>
          loginUsers.some(
            (user) => String(user.id) === previous
          )
            ? previous
            : String(loginUsers[0]?.id || "")
        );

        setCandidateId((previous) =>
          loginUsers.some(
            (user) => String(user.id) === previous
          )
            ? previous
            : String(loginUsers[1]?.id || "")
        );
      } else {
        setIdentities([]);
        failures.push("identities");
      }

      if (settingsResult.status === "fulfilled") {
        setSettings(
          settingsResult.value.data.settings || null
        );
      } else {
        setSettings(null);
        failures.push("settings");
      }

      if (failures.length) {
        setError(
          `Unable to load: ${failures.join(", ")}`
        );
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    void loadConfiguration(controller.signal);

    return () => controller.abort();
  }, [loadConfiguration]);

  function resetResults() {
    setResults([]);
    setSummary(emptySummary);
    setFinished(false);
    setScanId(null);
  }

  function changeTarget(id) {
    setTargetId(id);
    setResources(null);
    setError("");
    resetResults();

    const nextTarget = targets.find(
      (item) => item.id === id
    );

    setSelected(nextTarget?.supported_modules || []);
  }

  function toggleModule(id) {
    setSelected((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  }

  async function discoverResources() {
    if (!ownerId || !candidateId) {
      setError("Select two registered identities.");
      return;
    }

    if (ownerId === candidateId) {
      setError("Select two different identities.");
      return;
    }

    setDiscovering(true);
    setResources(null);
    setError("");

    try {
      const response = await api.post(
        "/crapi/preflight",
        {
          owner_id: Number(ownerId),
          candidate_id: Number(candidateId),
        },
        { timeout: 120000 }
      );

      setResources({
        owner: response.data.owner,
        candidate: response.data.candidate,
        validation: response.data.validation,
      });
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Resource discovery failed."
      );
    } finally {
      setDiscovering(false);
    }
  }


  async function runBaseline() {
    if (
      running ||
      discovering ||
      loading ||
      !target?.online ||
      !settings ||
      !identitiesReady
    ) return;

    setRunning(true);
    setError("");
    resetResults();

    try {
      const response = await api.post(
        "/engine/run", {
          target_id: "crapi",
          assessment_mode: "baseline",
          owner_id: Number(ownerId),
          candidate_id: Number(candidateId),
        },
        { timeout: 400000 }
      );

      const data = response.data;

      if (!data.success) {
        throw new Error("Baseline assessment failed");
      }

      setScanId(data.scan_id);

      setSummary({
        ...emptySummary,
        total: data.summary.total,
        valid_baselines: data.summary.valid_baselines ?? 0,
        failed_baselines: data.summary.failed_baselines ?? 0,
      });

      setFinished(true);

      try {
        const saved = await api.get(
          `/scans/${data.scan_id}/results`,
          { timeout: 15000 }
        );

        const records = saved.data.results || [];

        setResults(
          records.map((record) => ({
            id: record.id,
            path: record.path,
            method: record.method,
            test_type: record.test_type,
            identity: record.request_data?.identity,
            status_code: record.status_code,
            verdict: record.verdict,
            duration_ms: record.duration_ms,
            reason: record.response_data?.reason,
            verification: record.response_data?.verification,
          }))
        );

      } catch {
        setError(
          "Assessment saved, but result details could not be loaded. View Scan History."
        );
      }

    } catch (err) {
      setError(
        err.response?.data?.error ||
        err.message ||
        "Baseline assessment failed."
      );
    } finally {
      setRunning(false);
    }
  }

  async function startScan() {
    if (
      running ||
      (!isCrAPI && !target?.adapter_ready) ||
      !target?.online ||
      !settings ||
      (!isCrAPI && !activeModules.length) || !identitiesReady
    ) {
      return;
    }

    setRunning(true);
    setError("");
    resetResults();

    try {
      const response = await api.post(
        "/engine/run",
        {
          target: targetId,
          modules: activeModules,
          ...(isCrAPI
            ? {
                owner_id: Number(ownerId),
                candidate_id: Number(candidateId),
              }
            : {}),
        },
        { timeout: 400000 }
      );

      setResults(response.data.results || []);
      setSummary(response.data.summary || emptySummary);
      setScanId(response.data.scan_id);
      setFinished(true);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Scan execution failed."
      );
    } finally {
      setRunning(false);
    }
  }

  function renderResources(resource) {
    if (!resource) return null;

    return (
      <div className="engine-resource-card">
        <strong>{resource.identity_name}</strong>

        <p className="sub">
          Account #{resource.account_id}
        </p>

        <div className="engine-resource-row">
          <Car size={18} />
          <span>Vehicles</span>
          <strong>{resource.vehicle_count}</strong>
        </div>

        {resource.vehicles?.map((vehicle) => (
          <div
            className="engine-resource-item"
            key={vehicle.uuid}
          >
            <strong>
              {vehicle.company} {vehicle.model}
            </strong>

            <p>Vehicle #{vehicle.id}</p>

            <p>Year: {vehicle.year}</p>

            <p>Status: {vehicle.status}</p>

            <p>
              {vehicle.ownership_verified
                ? "Ownership verified"
                : "Discovered in account inventory"}
            </p>
          </div>
        ))}

        <div className="engine-resource-row">
          <Package size={18} />
          <span>Orders</span>
          <strong>{resource.order_count}</strong>
        </div>

        {resource.orders?.map((order) => (
          <p className="engine-resource-item" key={order.id}>
            Order #{order.id} — {order.status}
          </p>
        ))}

        <p className="sub">
          Vehicle HTTP: {resource.vehicle_http_status ?? "—"}
          {" · "}
          Order HTTP: {resource.order_http_status ?? "—"}
        </p>
      </div>
    );
  }

  const busy = running || discovering || loading;

  return (
    <div className="api-page engine-page">
      <div className="head">
        <div>
          <h1>Test Engine</h1>
          <p className="sub">
            Automated API authorization security assessment
          </p>
        </div>

        <button
          className="btn ghost"
          disabled={busy}
          onClick={() => {
            setLoading(true);
            setError("");
            void loadConfiguration();
          }}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      <div className="engine-metrics">
        {[
          ["Tests executed", summary.total, Activity],
          [isCrAPI ? "Valid baselines" : "Passed", isCrAPI ? summary.valid_baselines : summary.passed, ShieldCheck],
          ["Vulnerabilities", summary.vulnerable, ShieldAlert],
          ["Review required", summary.review, Target],
        ].map(([label, value, Icon]) => (
          <div className="card kpi" key={label}>
            <div className="engine-metric-label">
              <span>{label}</span>
              <Icon size={20} />
            </div>
            <div className="v">{value}</div>
          </div>
        ))}
      </div>

      {error && (
        <div className="api-alert api-error">
          {error}
        </div>
      )}

      <div className="engine-grid">
        <section className="card api-section">
          <h2><i /> Scan Configuration</h2>

          <div className="form-group">
            <label>Target API</label>

            <select
              className="api-input"
              value={targetId}
              disabled={busy}
              onChange={(event) =>
                changeTarget(event.target.value)
              }
            >
              {!targets.length && (
                <option value={targetId}>
                  Loading targets...
                </option>
              )}

              {targets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>

            <p className="sub">
              {target?.base_url || "Target unavailable"}
            </p>

            <p className={
              target?.online
                ? "verdict-passed"
                : "verdict-review"
            }>
              {target?.online ? "● Online" : "● Unavailable"}
            </p>
          </div>

          {isCrAPI && (
            <>
              <h3 className="engine-section-title">
                Identity Configuration
              </h3>

              {[
                ["Resource owner", ownerId, setOwnerId],
                ["Test identity", candidateId, setCandidateId],
              ].map(([label, value, setter]) => (
                <div className="form-group" key={label}>
                  <label>{label}</label>

                  <select
                    className="api-input"
                    value={value}
                    disabled={busy}
                    onChange={(event) => {
                      setter(event.target.value);
                      setResources(null);
                      resetResults();
                    }}
                  >
                    <option value="">Select identity</option>

                    {identities
                      .filter((user) => user.auth_type === "login")
                      .map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.name} — ID {user.id}
                        </option>
                      ))}
                  </select>
                </div>
              ))}

              <button
                className="btn engine-start"
                disabled={
                  busy ||
                  !target?.online ||
                  !ownerId ||
                  !candidateId ||
                  ownerId === candidateId
                }
                onClick={discoverResources}
              >
                <RefreshCw size={17} />

                {discovering
                  ? "Discovering resources..."
                  : "Verify Identities & Discover Resources"}
              </button>
            </>
          )}

          <h3 className="engine-section-title">
            Authorization Test Modules
          </h3>

          {testModules.map((module) => {
            const available = supported.includes(module.id);

            return (
              <label
                className={`engine-module ${
                  available ? "" : "engine-module-disabled"
                }`}
                key={module.id}
              >
                <input
                  type="checkbox"
                  checked={
                    available && selected.includes(module.id)
                  }
                  disabled={busy || !available}
                  onChange={() => toggleModule(module.id)}
                />

                <div className="engine-module-info">
                  <strong>{module.name}</strong>
                  <span>
                    {module.description}
                    {!available && " — Not available for target"}
                  </span>
                </div>

                <ShieldCheck size={20} />
              </label>
            );
          })}

          <div className="engine-settings">
            {[
              ["Requests per second", settings?.rate_limit],
              ["Timeout (seconds)", settings?.request_timeout],
              ["Similarity threshold (%)", settings?.similarity_threshold],
            ].map(([label, value]) => (
              <div className="form-group" key={label}>
                <label>{label}</label>

                <input
                  className="api-input"
                  value={value ?? "Unavailable"}
                  readOnly
                />
              </div>
            ))}
          </div>

          <p className="sub">
            Scanner limits are managed from Settings.
          </p>

          <div className="scope-notice">
            <LockKeyhole size={18} />
            Authorized local security labs only.
          </div>

          <button
            className="btn engine-start"
            disabled={
              busy ||
              (!isCrAPI && !target?.adapter_ready) ||
              !target?.online ||
              !settings ||
              (!isCrAPI && !activeModules.length) || !identitiesReady
            }
            onClick={isCrAPI ? runBaseline : startScan}
          >
            <Play size={18} />

            {running
              ? "Scanning..."
              : isCrAPI ? "Run Baseline Assessment" : "Start Security Scan"}
          </button>

          {target && !target.adapter_ready && (
            <p className="sub">
              Authorized baseline assessment is available.
              Full authorization assessment is pending.
            </p>
          )}
        </section>

        <div className="engine-right">
          <section className="card api-section">
            <h2><i /> Registered Identities</h2>

            <p className="sub">
              {isCrAPI
                ? "Select registered crAPI login identities."
                : "Sample API uses built-in lab identities."}
            </p>

            {identities.map((identity) => (
              <div
                className="engine-identity"
                key={identity.id}
              >
                <div className="engine-identity-icon">
                  <ShieldCheck size={20} />
                </div>

                <div className="engine-module-info">
                  <strong>{identity.name}</strong>
                  <span>
                    ID {identity.id} · {identity.auth_type}
                  </span>
                </div>

                <span className="role-badge">
                  {identity.role}
                </span>
              </div>
            ))}

            {!identities.length && (
              <div className="empty-state">
                {loading
                  ? "Loading identities..."
                  : "No registered identities loaded."}
              </div>
            )}
          </section>

          {isCrAPI && (
            <section className="card api-section">
              <h2><i /> Discovered Resources</h2>

              {resources ? (
                <>
                  {renderResources(resources.owner)}
                  {renderResources(resources.candidate)}
                </>
              ) : (
                <div className="empty-state">
                  {discovering
                    ? "Discovering resources..."
                    : "Verify identities to load resources."}
                </div>
              )}
            </section>
          )}

          <section className="card api-section">
            <h2><i /> Engine Status</h2>

            <div className="engine-status">
              <Settings2 size={20} />

              {running
                ? "Scan running"
                : finished
                  ? "Scan completed"
                  : target?.adapter_ready
                    ? "Engine ready"
                    : isCrAPI ? "Baseline engine ready" : "Adapter pending"}
            </div>

            <div className="engine-progress">
              <div
                className={running ? "engine-loading" : ""}
                style={{
                  width: finished
                    ? "100%"
                    : running
                      ? "35%"
                      : "0%",
                }}
              />
            </div>

            <div className="engine-console">
              <p>[TARGET] {target?.name || "Unavailable"}</p>
              <p>[SCOPE] Local authorized labs only</p>
              <p>[MODULES] {activeModules.length} selected</p>
              <p>[RESULTS] {summary.total} tests completed</p>
              <p>[FINDINGS] {summary.vulnerable} vulnerabilities</p>
              <p>[ERRORS] {summary.error} request errors</p>
              <p>[SKIPPED] {summary.skipped || 0}</p>
              {scanId && <p>[STORAGE] Scan #{scanId}</p>}
              {isCrAPI && <p>[MODE] Authorized baseline only</p>}
              {scanId && (
                <a className="btn ghost" href="/history">
                  View Scan History
                </a>
              )}
            </div>
          </section>
        </div>
      </div>

      <section className="card api-section">
        <h2><i /> Test Results</h2>

        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Endpoint</th>
                <th>Test Type</th>
                <th>Identity</th>
                <th>HTTP Status</th>
                <th>Verdict</th>
                <th>Duration</th>
                <th>Reason</th>
              </tr>
            </thead>

            <tbody>
              {results.map((result, index) => (
                <tr key={index}>
                  <td className="mono">{result.path}</td>
                  <td>{result.test_type}</td>
                  <td>
                    {result.identity ||
                      ({
                        BOLA: "Customer B",
                        BFLA: "Customer A",
                        "Mass Assignment": "Customer A",
                        Unauthenticated: "Anonymous",
                      }[result.test_type] || "Lab identity")}
                  </td>
                  <td>{result.status_code ?? "—"}</td>
                  <td>
                    <span className={`verdict-${result.verdict}`}>
                      {result.verification?.assessment_stage === "baseline"
                        ? result.verification?.baseline_valid
                          ? "BASELINE VALID"
                          : "BASELINE FAILED"
                        : result.verdict.toUpperCase()}
                    </span>
                  </td>
                  <td>
                    {result.duration_ms == null
                      ? "—"
                      : `${result.duration_ms} ms`}
                  </td>
                  <td>{result.reason}</td>
                </tr>
              ))}

              {!results.length && (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      {running
                        ? "Executing authorization tests..."
                        : finished && isCrAPI ? "Baseline results saved. View Scan History for details." : "No security tests executed yet."}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
