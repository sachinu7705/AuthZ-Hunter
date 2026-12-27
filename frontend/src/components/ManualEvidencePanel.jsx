import { useState, useEffect } from "react";
import api from "../services/api";
import { isDesktopOffline } from "../services/appMode";

const initial = {
  finding_id: "",
  title: "",
  category: "BOLA",
  severity: "high",
  description: "",
  remediation: "",
  source: "manual_user_reported"
};

export default function ManualEvidencePanel({ view }) {
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const response = await api.get("/manual-evidence");
      setRecords(response.data.records || []);
    } catch {
      setMessage("Unable to load manual evidence.");
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    api.get("/manual-evidence", { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        setRecords(response.data.records || []);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setMessage("Unable to load manual evidence.");
      });
    return () => controller.abort();
  }, []);

  async function save(event) {
    event.preventDefault();

    try {
      await api.post("/manual-evidence", form);
      setForm(initial);
      setMessage("Observation saved for review.");
      await load();
    } catch (error) {
      setMessage(
        error.response?.data?.error || "Unable to save observation."
      );
    }
  }

  async function download(format) {
    try {
      const response = await api.get(
        `/manual-evidence/export/${format}`,
        { responseType: "blob" }
      );

      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");

      link.href = url;
      link.download = `Manual-Assessment.${format}`;
      link.click();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setMessage("Export failed.");
    }
  }

  function field(key, label, multiline = false) {
    const props = {
      className: "api-input",
      value: form[key],
      maxLength: 1500,
      required: true,
      onChange: event =>
        setForm({ ...form, [key]: event.target.value })
    };

    return (
      <label className="form-group">
        {label}
        {multiline
          ? <textarea {...props} rows={3} />
          : <input {...props} />}
      </label>
    );
  }

  return (
    <section className="card api-section">
      <h2>
        {view === "reports"
          ? "Manual Assessment Reports"
          : "Manual Security Observations"}
      </h2>

      <p className="sub">
        Manual observations — pending independent review.
        {isDesktopOffline && " Notes are stored locally, not encrypted. Only enter sanitized information."}
      </p>

      {message && <p role="status">{message}</p>}

      {view === "findings" && (
        <form onSubmit={save}
          style={{ display: "grid", gap: 12 }}>

          <p>
            Enter sanitized observations only.
            Do not include passwords, tokens or personal data.
          </p>

          {field("finding_id", "Finding ID")}
          {field("title", "Title")}
          {field("category", "Category")}

          <label className="form-group">
            Provisional severity
            <select
              className="api-input"
              value={form.severity}
              onChange={e =>
                setForm({ ...form, severity: e.target.value })}
            >
              {["critical", "high", "medium", "low", "info"]
                .map(value => (
                  <option key={value}>{value}</option>
                ))}
            </select>
          </label>

          <label className="form-group">
            Evidence source
            <select
              className="api-input"
              value={form.source}
              onChange={e =>
                setForm({ ...form, source: e.target.value })}
            >
              <option value="manual_user_reported">
                Manual observation
              </option>
              <option value="static_source_review">
                Source review
              </option>
              <option value="historical_record">
                Historical record
              </option>
            </select>
          </label>

          {field("description", "Observation", true)}
          {field("remediation", "Remediation", true)}

          <button className="btn" type="submit">
            Save Manual Observation
          </button>
        </form>
      )}

      {view === "reports" && (
        <div style={{ display: "flex", gap: 8, margin: "12px 0" }}>
          {["pdf", "json", "csv"].map(format => (
            <button
              key={format}
              className="btn"
              onClick={() => download(format)}
            >
              Export {format.toUpperCase()}
            </button>
          ))}
        </div>
      )}

      <p>Total manual observations: {records.length}</p>

      {!records.length && <p>No manual observations recorded.</p>}

      {records.map(record => (
        <div
          key={record.id}
          style={{
            borderTop: "1px solid #dce3ec",
            padding: "16px 0",
            overflowWrap: "anywhere"
          }}
        >
          <h3>{record.finding_id} — {record.title}</h3>

          <p>
            {record.category} · {record.severity.toUpperCase()}
            {" (provisional)"}
          </p>

          <p>Status: Pending independent review</p>
          <p>Source: {record.source}</p>
          <p>Recorded: {record.created_at}</p>

          <p><strong>Observation:</strong> {record.description}</p>
          <p><strong>Remediation:</strong> {record.remediation}</p>
        </div>
      ))}
    </section>
  );
}
