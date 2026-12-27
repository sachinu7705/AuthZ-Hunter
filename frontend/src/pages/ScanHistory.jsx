import { useEffect, useRef, useState } from "react";

import {
  History,
  RefreshCw,
  Activity,
  ShieldAlert,
  CheckCircle,
  Eye,
  Clock,
  Search,
  FileSearch,
  Trash2,
  RotateCcw,
} from "lucide-react";

import { Link } from "react-router-dom";

import api from "../services/api";
import { isDesktopOffline } from "../services/appMode";

import "../styles/api-pages.css";
import "../styles/results.css";
import "../styles/history.css";

// Version 2 deliberately ignores legacy ID-only preferences: old IDs can
// refer to different records after a database reset or fresh installation.
const HISTORY_KEY = isDesktopOffline
  ? "authz-desktop-ui-history-hidden-v2"
  : "authz-history-hidden-v2";

function scanIdentity(scan) {
  if (!Number.isInteger(scan.id) || typeof scan.started_at !== "string" ||
      !scan.started_at.trim()) return null;
  return JSON.stringify([scan.id, scan.started_at, String(scan.target ?? "")]);
}

function pruneHiddenKeys(keys, scans) {
  const current = new Set(scans.map(scanIdentity).filter(Boolean));
  return [...new Set(keys.filter(key => current.has(key)))];
}


export default function ScanHistory() {

  const [scans, setScans] = useState([]);
  const [checkedIds, setCheckedIds] = useState([]);
  const [pendingDeleteIds, setPendingDeleteIds] = useState([]);
  const deleteDialogRef = useRef(null);
  const restoreDialogRef = useRef(null);
  const [restoreScanId, setRestoreScanId] = useState("");
  const [restoreError, setRestoreError] = useState("");
  const [hiddenKeys, setHiddenKeys] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return Array.isArray(saved) ? [...new Set(saved.filter(key => typeof key === "string"))] : [];
    } catch {
      return [];
    }
  });
  const [selected, setSelected] = useState(null);
  const [results, setResults] = useState([]);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState("");


  async function loadScans() {

    setLoading(true);
    setError("");

    try {

      const response = await api.get("/scans");

      if (!Array.isArray(response.data.scans)) throw new Error("Invalid scan response");
      const current = response.data.scans;
      setScans(current);
      setHiddenKeys(previous => pruneHiddenKeys(previous, current));

    } catch {

      setError("Unable to load scan history.");

    } finally {

      setLoading(false);

    }

  }


  async function viewScan(scan) {

    setSelected(scan);
    setResults([]);
    setDetailsLoading(true);
    setError("");

    try {

      const response = await api.get(
        `/scans/${scan.id}/results`
      );

      setResults(response.data.results || []);

    } catch {

      setError("Unable to load scan results.");

    } finally {

      setDetailsLoading(false);

    }

  }


  useEffect(() => {
    const controller = new AbortController();
    api.get("/scans", { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(response.data.scans)) throw new Error("Invalid scan response");
        const current = response.data.scans;
        setScans(current);
        setHiddenKeys(previous => pruneHiddenKeys(previous, current));
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("Unable to load scan history.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);


  // Persist stale-key cleanup after successful history loads. Manual writes
  // below still report storage failures to the user.
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(hiddenKeys));
    } catch {
      // History remains usable even if browser storage is unavailable.
    }
  }, [hiddenKeys]);

  const activeHiddenKeys = pruneHiddenKeys(hiddenKeys, scans);
  const hiddenKeySet = new Set(activeHiddenKeys);
  const hiddenIds = scans
    .filter(scan => hiddenKeySet.has(scanIdentity(scan)))
    .map(scan => scan.id);

  const filteredScans = scans.filter((scan) => {

    if (hiddenIds.includes(scan.id)) return false;

    const query = search.toLowerCase();

    const matchesSearch =
      String(scan.id).includes(query) ||
      String(scan.target).toLowerCase().includes(query);

    const matchesStatus =
      filter === "all" ||
      scan.status === filter;

    return matchesSearch && matchesStatus;

  });


  // The summary always reflects the rows currently displayed in this view.
  const statistics = {
    total: filteredScans.length,
    completed: filteredScans.filter(scan => scan.status === "completed").length,
    tests: filteredScans.reduce((total, scan) => total + Number(scan.total_tests || 0), 0),
    findings: filteredScans.reduce((total, scan) => total + Number(scan.findings || 0), 0),
  };

  const visibleIds = filteredScans.map(scan => scan.id);
  const selectedVisibleIds = checkedIds.filter(id => visibleIds.includes(id));
  const allSelected = visibleIds.length > 0 && selectedVisibleIds.length === visibleIds.length;

  function toggleAll() {
    setCheckedIds(allSelected ? [] : visibleIds);
  }

  function toggleScan(id) {
    setCheckedIds(previous =>
      previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id]
    );
  }

  function removeFromView(ids) {
    if (!ids.length) return;
    setPendingDeleteIds([...ids]);
    deleteDialogRef.current?.showModal();
  }

  function closeDeleteDialog() {
    deleteDialogRef.current?.close();
    setPendingDeleteIds([]);
  }

  function confirmRemoveFromView() {
    const ids = pendingDeleteIds;
    if (!ids.length) {
      closeDeleteDialog();
      return;
    }
    const chosen = scans.filter(scan => ids.includes(scan.id));
    const keys = chosen.map(scanIdentity);
    if (chosen.length !== ids.length || keys.some(key => key === null)) {
      setError("Unable to identify the selected scans safely. Refresh history and try again.");
      closeDeleteDialog();
      return;
    }
    const next = [...new Set([...activeHiddenKeys, ...keys])];
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      setHiddenKeys(next);
      setCheckedIds(previous => previous.filter(id => !ids.includes(id)));
      if (selected && ids.includes(selected.id)) {
        setSelected(null);
        setResults([]);
      }
    } catch {
      setError("Unable to save your history view preferences.");
    } finally {
      closeDeleteDialog();
    }
  }

  function restoreHidden() {
    if (!hiddenIds.length) return;
    setRestoreScanId("");
    setRestoreError("");
    restoreDialogRef.current?.showModal();
  }

  function closeRestoreDialog() {
    restoreDialogRef.current?.close();
    setRestoreScanId("");
    setRestoreError("");
  }

  function restoreOneScan() {
    const id = Number(restoreScanId);
    if (restoreScanId === "" || !hiddenIds.includes(id)) return;
    const scan = scans.find(item => item.id === id);
    const key = scan ? scanIdentity(scan) : null;
    if (!key || !hiddenKeySet.has(key)) {
      setRestoreError("This scan is no longer available. Refresh history.");
      return;
    }
    const remaining = activeHiddenKeys.filter(hiddenKey => hiddenKey !== key);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(remaining));
      setHiddenKeys(remaining);
      setCheckedIds(previous => previous.filter(checkedId => checkedId !== id));
      setSearch("");
      setFilter("all");
      closeRestoreDialog();
    } catch {
      setRestoreError("Unable to restore this scan. Please try again.");
    }
  }

  const metrics = [

    ["Visible Scans", statistics.total, History],

    ["Completed", statistics.completed, CheckCircle],

    ["Tests Executed", statistics.tests, Activity],

    ["Findings", statistics.findings, ShieldAlert],

  ];


  return (

    <div className="api-page history-page">
      <style>{`
        .history-delete-dialog {
          box-sizing: border-box;
          width: min(440px, calc(100vw - 32px));
          max-width: none;
          margin: auto;
          padding: 26px;
          border: 1px solid #c9dce4;
          border-radius: 20px;
          background: #f7fbfd;
          color: #153243;
          box-shadow: 0 20px 70px rgba(22, 47, 64, .22);
        }
        .history-delete-dialog::backdrop {
          background: rgba(16, 35, 49, .46);
          backdrop-filter: blur(3px);
        }
        .history-delete-icon {
          display: grid;
          place-items: center;
          width: 50px;
          height: 50px;
          background: #ffe4e8;
          color: #b42338;
          border-radius: 15px;
          margin-bottom: 16px;
        }
        .history-delete-dialog h2 {
          margin: 0 0 10px;
          font-size: 22px;
          line-height: 1.3;
          color: #153243;
        }
        .history-delete-dialog p {
          margin: 0;
          color: #496779;
          font-size: 14px;
          line-height: 1.6;
        }
        .history-delete-note {
          margin-top: 16px !important;
          border: 1px solid #d3e4ec;
          background: #eef7fa;
          border-radius: 10px;
          padding: 12px;
        }
        .history-delete-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 24px;
        }
        .history-delete-actions button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 10px 16px;
          min-height: 42px;
          border: 1px solid #beccd4;
          border-radius: 10px;
          background: #fff;
          color: #153243;
          font: inherit;
          font-weight: 600;
          cursor: pointer;
        }
        .history-delete-actions .history-delete-confirm {
          border-color: #b42338;
          background: #b42338;
          color: #fff;
        }
        .history-delete-actions .history-delete-confirm:hover {
          background: #962035;
        }
        .history-restore-icon {
          background: #dff2f5;
          color: #087f95;
        }
        .history-restore-field {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-top: 18px;
        }
        .history-restore-field label {
          font-size: 14px;
          font-weight: 600;
        }
        .history-restore-field select {
          width: 100%;
          padding: 12px;
          border: 1px solid #b4cdd9;
          border-radius: 10px;
          background: #fff;
          color: #153243;
          font: inherit;
        }
        .history-delete-actions .history-restore-confirm {
          background: #087f95;
          border-color: #087f95;
          color: #fff;
        }
        .history-delete-actions .history-restore-confirm:disabled {
          opacity: .48;
          cursor: not-allowed;
        }
        .history-delete-actions button:focus-visible {
          outline: 3px solid #77bbdc;
          outline-offset: 3px;
        }
      `}</style>
      <dialog
        ref={deleteDialogRef}
        className="history-delete-dialog"
        aria-labelledby="history-delete-title"
        aria-describedby="history-delete-description"
        onClose={() => setPendingDeleteIds([])}
      >
        <div className="history-delete-icon">
          <Trash2 size={24} aria-hidden="true" />
        </div>
        <h2 id="history-delete-title">
          {pendingDeleteIds.length === 1 ? "Delete scan?" : `Delete ${pendingDeleteIds.length} scans?`}
        </h2>
        <p id="history-delete-description">
          Remove {pendingDeleteIds.length === 1
            ? `scan #${pendingDeleteIds[0]}`
            : `these ${pendingDeleteIds.length} selected scans`} from your history view?
        </p>
        <p className="history-delete-note">
          Your stored assessment records and evidence will be preserved.
          You can restore hidden scans at any time.
        </p>
        <div className="history-delete-actions">
          <button type="button" autoFocus onClick={closeDeleteDialog}>Cancel</button>
          <button type="button" className="history-delete-confirm" onClick={confirmRemoveFromView}>
            <Trash2 size={16} /> {pendingDeleteIds.length === 1 ? "Delete scan" : "Delete selected"}
          </button>
        </div>
      </dialog>

      <dialog
        ref={restoreDialogRef}
        className="history-delete-dialog"
        aria-labelledby="history-restore-title"
        aria-describedby="history-restore-description"
        onClose={() => {
          setRestoreScanId("");
          setRestoreError("");
        }}
      >
        <div className="history-delete-icon history-restore-icon">
          <RotateCcw size={24} aria-hidden="true" />
        </div>
        <h2 id="history-restore-title">Restore a hidden scan</h2>
        <p id="history-restore-description">
          Select one scan ID to restore. All other hidden scans will remain hidden.
        </p>
        <div className="history-restore-field">
          <label htmlFor="history-restore-id">Scan ID ({hiddenIds.length} hidden)</label>
          <select
            id="history-restore-id"
            value={restoreScanId}
            onChange={event => setRestoreScanId(event.target.value)}
          >
            <option value="">Choose a scan ID</option>
            {[...hiddenIds].sort((a, b) => b - a).map(id => {
              const scan = scans.find(item => item.id === id);
              return (
                <option value={String(id)} key={id}>
                  {`Scan #${id}${scan ? ` — ${scan.started_at || scan.target}` : ""}`}
                </option>
              );
            })}
          </select>
        </div>
        {restoreError && <p role="alert" style={{color: "#b42338", marginTop: 12}}>{restoreError}</p>}
        <div className="history-delete-actions">
          <button type="button" onClick={closeRestoreDialog}>Cancel</button>
          <button
            type="button"
            className="history-restore-confirm"
            onClick={restoreOneScan}
            disabled={!restoreScanId}
          >
            <RotateCcw size={16} /> Restore {restoreScanId ? `#${restoreScanId}` : "scan"}
          </button>
        </div>
      </dialog>

      <div className="head">

        <div>

          <h1>Scan History</h1>

          <p className="sub">
            Previous API authorization security assessments · Statistics reflect visible scans
          </p>

        </div>

        <History size={30} />

      </div>


      <div className="results-metrics">

        {metrics.map(([label, value, Icon]) => (

          <div className="card kpi" key={label}>

            <div className="history-metric-label">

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


      <section className="card api-section">

        <div className="results-toolbar">

          <h2>
            <i />
            Previous Security Scans
          </h2>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn ghost" onClick={toggleAll}
            disabled={!visibleIds.length || loading || detailsLoading}>
            {allSelected ? "Deselect All" : "Select All"}
          </button>
          <button className="btn ghost verdict-vulnerable"
            onClick={() => removeFromView(selectedVisibleIds)}
            disabled={!selectedVisibleIds.length || loading || detailsLoading}
            title="Remove selected rows from this view; preserve stored evidence">
            <Trash2 size={16} /> Delete Selected ({selectedVisibleIds.length})
          </button>
          {hiddenIds.length > 0 && (
            <button className="btn ghost" onClick={restoreHidden} disabled={loading || detailsLoading}>
              <RotateCcw size={16} /> Restore hidden scans ({hiddenIds.length})
            </button>
          )}
          <button
            className="btn ghost"
            onClick={loadScans}
            disabled={loading || detailsLoading}
          >

            <RefreshCw size={16} />

            Refresh

          </button>
          </div>

        </div>
        <p className="sub">Delete removes rows from this browser's history view only. Stored scans, findings and evidence remain unchanged.</p>


        <div className="history-filters">

          <div className="history-search">

            <Search size={18} />

            <input
              className="api-input"
              placeholder="Search scan ID or target..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />

          </div>


          <select
            className="api-input"
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value)
            }
          >

            <option value="all">All statuses</option>

            <option value="completed">Completed</option>

            <option value="running">Running</option>

            <option value="failed">Failed</option>

            <option value="pending">Pending</option>

          </select>

        </div>


        <div className="tablewrap">

          <table>

            <thead>

              <tr>

                <th><input type="checkbox" aria-label="Select all visible scans"
                  checked={allSelected} onChange={toggleAll} disabled={!visibleIds.length} /></th>
                <th>Scan ID</th>

                <th>Target</th>

                <th>Tests</th>

                <th>Passed</th>

                <th>Findings</th>

                <th>Status</th>

                <th>Date</th>

                <th>Action</th>

              </tr>

            </thead>


            <tbody>

              {filteredScans.map((scan) => (

                <tr key={scan.id}>

                  <td><input type="checkbox" aria-label={`Select scan ${scan.id}`}
                    checked={checkedIds.includes(scan.id)} onChange={() => toggleScan(scan.id)} /></td>
                  <td>#{scan.id}</td>

                  <td className="mono">
                    {scan.target}
                  </td>

                  <td>{scan.total_tests}</td>

                  <td className="verdict-passed">
                    {scan.passed}
                  </td>

                  <td className="verdict-vulnerable">
                    {scan.findings}
                  </td>

                  <td>

                    <span
                      className={
                        `scan-status status-${scan.status}`
                      }
                    >
                      {scan.status}
                    </span>

                  </td>

                  <td>
                    {scan.started_at || "—"}
                  </td>

                  <td>

                    <button
                      className="btn ghost"
                      disabled={detailsLoading}
                      onClick={() => viewScan(scan)}
                    >

                      <Eye size={16} />

                      View

                    </button>
                    <button className="btn ghost verdict-vulnerable"
                      disabled={detailsLoading || loading}
                      onClick={() => removeFromView([scan.id])}
                      title="Remove from history view">
                      <Trash2 size={16} /> Delete
                    </button>

                  </td>

                </tr>

              ))}


              {!filteredScans.length && (

                <tr>

                  <td colSpan={9}>

                    <div className="empty-state">

                      {loading
                        ? "Loading scan history..."
                        : "No matching scans found."}

                    </div>

                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

      </section>


      {selected && (

        <section className="card api-section">

          <div className="results-toolbar">

            <h2>

              <i />

              Scan #{selected.id} Details

            </h2>

            <button
              className="btn ghost"
              onClick={() => setSelected(null)}
              disabled={detailsLoading}
            >
              Close
            </button>

          </div>


          <div className="history-details">

            <div>

              <span>Target API</span>

              <strong>{selected.target}</strong>

            </div>

            <div>

              <span>Started At</span>

              <strong>
                {selected.started_at || "—"}
              </strong>

            </div>

            <div>

              <span>Completed At</span>

              <strong>
                {selected.completed_at || "—"}
              </strong>

            </div>

            <div>

              <span>Status</span>

              <strong>{selected.status}</strong>

            </div>

          </div>


          <div className="history-summary">

            {[
              ["Total Tests", selected.total_tests, ""],
              ["Passed", selected.passed, "passed"],
              ["Vulnerable", selected.vulnerable, "vulnerable"],
              ["Review", selected.review, "review"],
              ["Errors", selected.errors, "error"],
            ].map(([label, value, verdict]) => (

              <div
                className="history-summary-item"
                key={label}
              >

                <span>{label}</span>

                <strong className={`verdict-${verdict}`}>
                  {value || 0}
                </strong>

              </div>

            ))}

          </div>


          <div className="history-result-bar">

            {[
              ["passed", selected.passed],
              ["vulnerable", selected.vulnerable],
              ["review", selected.review],
              ["error", selected.errors],
            ].map(([verdict, count]) => (

              <div
                key={verdict}
                className={`history-bar-${verdict}`}
                style={{
                  width: `${
                    selected.total_tests
                      ? (count / selected.total_tests) * 100
                      : 0
                  }%`,
                }}
                title={`${verdict}: ${count}`}
              />

            ))}

          </div>


          <h3 className="history-result-title">

            <FileSearch size={18} />

            Security Test Results

          </h3>


          <div className="tablewrap">

            <table>

              <thead>

                <tr>

                  <th>Endpoint</th>

                  <th>Test Type</th>

                  <th>HTTP Status</th>

                  <th>Verdict</th>

                  <th>Duration</th>

                  <th>Evidence</th>

                </tr>

              </thead>


              <tbody>

                {results.map((result) => (

                  <tr key={result.id}>

                    <td className="mono">

                      {result.method}{" "}

                      {result.request_data?.path ||
                        result.path}

                    </td>

                    <td>{result.test_type}</td>

                    <td>
                      {result.status_code ?? "—"}
                    </td>

                    <td>

                      <span
                        className={
                          `verdict-${result.verdict}`
                        }
                      >

                        {result.response_data?.verification?.assessment_stage === "baseline"
                          ? result.response_data.verification.baseline_valid === true
                            ? "BASELINE VALID"
                            : result.response_data.verification.baseline_valid === false
                              ? "BASELINE FAILED"
                              : "BASELINE UNVERIFIED"
                          : result.verdict.toUpperCase()}

                      </span>

                    </td>

                    <td>

                      <Clock size={12} />{" "}

                      {result.duration_ms ?? "—"} ms

                    </td>

                    <td>

                      <Link
                        className="btn ghost"
                        to={`/evidence?result=${result.id}`}
                      >

                        <Eye size={15} />

                        Evidence

                      </Link>

                    </td>

                  </tr>

                ))}


                {!results.length && (

                  <tr>

                    <td colSpan={6}>

                      <div className="empty-state">

                        {detailsLoading
                          ? "Loading scan results..."
                          : "No results available."}

                      </div>

                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

        </section>

      )}

    </div>

  );

}
