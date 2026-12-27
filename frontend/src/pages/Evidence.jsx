import ManualEvidencePanel from "../components/ManualEvidencePanel";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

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


export default function Evidence({ readOnly = false } = {}) {

  const [evidence, setEvidence] = useState([]);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setLoading] = useState(false);
  const [loadedResult, setLoadedResult] = useState(undefined);

  const [searchParams] = useSearchParams();

  const requestedResult = searchParams.get("result");
  const loading = refreshing || loadedResult !== requestedResult;

  async function loadEvidence() {

    setLoading(true);
    setError("");

    try {

      const response = await api.get(readOnly ? "/report-evidence" : "/evidence");

      const items = response.data.evidence;

      setEvidence(items);

      const match = items.find(
        (item) =>
          String(item.id) === requestedResult
      );

      setSelected(
        match || items[0] || null
      );

    } catch {

      setError("Unable to load scan evidence.");

    } finally {

      setLoading(false);

    }
  }

  useEffect(() => {
    const controller = new AbortController();
    api.get(readOnly ? "/report-evidence" : "/evidence", { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        const items = response.data.evidence;
        setEvidence(items);
        setSelected(items.find((item) => String(item.id) === requestedResult)
          || items[0] || null);
        setError("");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("Unable to load scan evidence.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedResult(requestedResult);
      });
    return () => controller.abort();
  }, [requestedResult, readOnly]);

  const details = selected?.response_data || {};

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

              {evidence.map((item) => (

                <tr key={item.id}>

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
                      onClick={() => setSelected(item)}
                    >
                      View
                    </button>
                  </td>

                </tr>

              ))}

              {!evidence.length && (

                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      {loading
                        ? "Loading evidence..."
                        : "No evidence collected yet."}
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

          <h2>
            <i />
            Evidence #{selected.id}
          </h2>

          <p className="mono">
            {selected.method}{" "}
            {selected.request_data?.path || selected.path}
          </p>

          {readOnly || isDesktopOffline ? <p className="sub">Stored verdict and HTTP status only; raw request and response bodies are not displayed in reporting mode.</p> : <div className="response-grid">

            <ResponsePanel
              title="Authorized Baseline"
              data={details.baseline}
            />

            <ResponsePanel
              title="Test Candidate"
              data={details.candidate}
            />

          </div>}

          <div className="finding-details">

            <h3>Comparison Result</h3>

            <p>
              HTTP status: {selected.status_code ?? "—"} · Verdict:{" "}
              <strong
                className={`verdict-${selected.verdict}`}
              >
                {selected.verdict.toUpperCase()}
              </strong>
            </p>

            <p>
              Similarity:{" "}
              {details.similarity == null
                ? "Not applicable"
                : `${details.similarity}%`}
            </p>

            <p>{details.reason}</p>

          </div>

          {details.verification && (

            <ResponsePanel
              title="State Verification"
              data={details.verification}
            />

          )}

          {details.cleanup && (

            <ResponsePanel
              title="Cleanup Verification"
              data={details.cleanup}
            />

          )}

        </section>

      )}

      {!readOnly && <ManualEvidencePanel view="evidence" />}

    </div>
  );
}
