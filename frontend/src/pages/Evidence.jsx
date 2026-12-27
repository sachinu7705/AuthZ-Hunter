import ManualEvidencePanel from "../components/ManualEvidencePanel";
import { Fragment, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useHiddenScanKeys, hiddenScanIds } from "../services/scanVisibility";

import {
  FileSearch,
  RefreshCw,
} from "lucide-react";

import api from "../services/api";
import { isDesktopOffline } from "../services/appMode";

import "../styles/api-pages.css";
import "../styles/results.css";


function ResponsePanel({ title, data }) {

  return (
    <div className="response-panel">

      <h3>{title}</h3>

      <p className="sub">
        HTTP {data?.status_code ?? "—"}
      </p>

      <pre className="response-json">
        {JSON.stringify(
          data?.response ?? null,
          null,
          2
        )}
      </pre>

    </div>
  );
}


async function requestEvidence(readOnly, signal) {
  const [evidenceResponse, scansResponse] = await Promise.all([
    api.get(readOnly ? "/report-evidence" : "/evidence", { signal }),
    api.get("/scans", { signal })
  ]);
  const items = evidenceResponse.data?.evidence;
  const scans = scansResponse.data?.scans;
  if (!Array.isArray(items) || !Array.isArray(scans)) {
    throw new Error("Invalid evidence or scans response");
  }
  return { items, scans };
}

function EvidenceDetails({ selected, readOnly }) {
  const details = selected.response_data || {};
  return (
    <section className="card api-section" style={{ margin: 0, minWidth: 0 }}>
      <h2><i /> Evidence #{selected.id}</h2>
      <p className="mono">
        {selected.method}{" "}
        {selected.request_data?.path || selected.path}
      </p>

      {readOnly || isDesktopOffline ? (
        <p className="sub">Stored verdict and HTTP status only; raw request and response bodies are not displayed in reporting mode.</p>
      ) : (
        <div className="response-grid">
          <ResponsePanel title="Authorized Baseline" data={details.baseline} />
          <ResponsePanel title="Test Candidate" data={details.candidate} />
        </div>
      )}

      <div className="finding-details">
        <h3>Comparison Result</h3>
        <p>
          HTTP status: {selected.status_code ?? "—"} · Verdict:{" "}
          <strong className={`verdict-${selected.verdict}`}>
            {selected.verdict.toUpperCase()}
          </strong>
        </p>
        <p>Similarity: {details.similarity == null ? "Not applicable" : `${details.similarity}%`}</p>
        <p>{details.reason}</p>
      </div>

      {!readOnly && !isDesktopOffline && details.verification && (
        <ResponsePanel title="State Verification" data={details.verification} />
      )}
      {!readOnly && !isDesktopOffline && details.cleanup && (
        <ResponsePanel title="Cleanup Verification" data={details.cleanup} />
      )}
    </section>
  );
}

export default function Evidence({ readOnly = false } = {}) {
  const [evidence, setEvidence] = useState([]);
  const [scans, setScans] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setLoading] = useState(false);
  const [loadedResult, setLoadedResult] = useState(undefined);
  const [searchParams] = useSearchParams();
  const requestedResult = searchParams.get("result");
  const loading = refreshing || loadedResult !== requestedResult;

  const hiddenKeys = useHiddenScanKeys();
  const hiddenIds = hiddenScanIds(scans, hiddenKeys);
  const visibleEvidence = evidence.filter(item => !hiddenIds.has(String(item.scan_id)));
  const hiddenEvidenceCount = evidence.length - visibleEvidence.length;

  async function loadEvidence() {
    setLoading(true);
    setError("");
    try {
      const { items, scans: currentScans } = await requestEvidence(readOnly);
      setEvidence(items);
      setScans(currentScans);
      setSelectedId(previous => items.some(item => String(item.id) === previous)
        ? previous : null);
    } catch {
      setEvidence([]);
      setScans([]);
      setSelectedId(null);
      setError("Unable to load scan evidence and visibility information.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    requestEvidence(readOnly, controller.signal)
      .then(({ items, scans: currentScans }) => {
        if (controller.signal.aborted) return;
        setEvidence(items);
        setScans(currentScans);
        setSelectedId(items.some(item => String(item.id) === requestedResult)
          ? requestedResult : null);
        setError("");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setEvidence([]);
        setScans([]);
        setSelectedId(null);
        setError("Unable to load scan evidence and visibility information.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedResult(requestedResult);
      });
    return () => controller.abort();
  }, [requestedResult, readOnly]);

  return (

    <div className="api-page">

      <div className="head">

        <div>

          <h1>Evidence</h1>

          <p className="sub">
            {isDesktopOffline ? "Recorded HTTP status and verdict metadata" : "HTTP request and response comparison"}
          </p>

        </div>

        <FileSearch size={30} />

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
            Collected Evidence
          </h2>

          <button
            className="btn ghost"
            onClick={loadEvidence}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

        </div>

        {hiddenEvidenceCount > 0 && (
          <p className="sub">
            {hiddenEvidenceCount} evidence record(s) hidden by this browser's scan preferences.
            Records remain stored.{" "}<Link to="/history">Restore from Scan History</Link>.
          </p>
        )}

        <div className="tablewrap">

          <table>

            <thead>
              <tr>
                <th>Scan</th>
                <th>Endpoint</th>
                <th>Test Type</th>
                <th>HTTP</th>
                <th>Verdict</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>

              {!loading && !error && visibleEvidence.map((item) => (

                <Fragment key={item.id}>
                <tr>

                  <td>#{item.scan_id}</td>

                  <td className="mono">
                    {item.method}{" "}
                    {item.request_data?.path || item.path}
                  </td>

                  <td>{item.test_type}</td>

                  <td>{item.status_code ?? "—"}</td>

                  <td>
                    <span
                      className={`verdict-${item.verdict}`}
                    >
                      {item.verdict.toUpperCase()}
                    </span>
                  </td>

                  <td>
                    <button
                      className="btn ghost"
                      aria-expanded={selectedId === String(item.id)}
                      onClick={() => setSelectedId(previous =>
                        previous === String(item.id) ? null : String(item.id))}
                    >
                      {selectedId === String(item.id) ? "Close" : "View"}
                    </button>
                  </td>

                </tr>
                {selectedId === String(item.id) && (
                  <tr>
                    <td colSpan={6} style={{ padding: "12px", whiteSpace: "normal", textAlign: "left" }}>
                      <EvidenceDetails selected={item} readOnly={readOnly} />
                    </td>
                  </tr>
                )}
                </Fragment>

              ))}

              {(loading || (!error && !visibleEvidence.length)) && (

                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      {loading
                        ? "Loading evidence..."
                        : hiddenEvidenceCount
                          ? "All collected evidence is hidden. Restore scans in Scan History."
                          : "No evidence collected yet."}
                    </div>
                  </td>
                </tr>

              )}

            </tbody>

          </table>

        </div>

      </section>

      {!readOnly && <ManualEvidencePanel view="evidence" />}

    </div>
  );
}
