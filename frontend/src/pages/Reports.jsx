import RemediationStatusPanel from "../components/RemediationStatusPanel";
import ManualEvidencePanel from "../components/ManualEvidencePanel";
import { useEffect, useState } from "react";

import {
  FileText,
  FileJson,
  FileSpreadsheet,
  Download,
  RefreshCw,
  ShieldAlert,
  Activity,
  CheckCircle,
  AlertCircle,
  FileBarChart,
} from "lucide-react";

import api from "../services/api";
import { isDesktopOffline } from "../services/appMode";
import { importDesktopReport } from "../services/desktopData";

import "../styles/api-pages.css";
import "../styles/results.css";
import "../styles/reports.css";


export default function Reports() {

  const [scans, setScans] = useState([]);
  const [scanId, setScanId] = useState("");
  const [reportResult, setReportResult] = useState(null);
  const report = reportResult?.scanId === scanId ? reportResult.data : null;

  const [loading, setLoading] = useState(true);
  const reportLoading = Boolean(scanId) && reportResult?.scanId !== scanId;
  const [downloading, setDownloading] = useState("");
  const [error, setError] = useState("");


  async function handleDesktopImport(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const imported = await importDesktopReport(file);
      await loadScans();
      setScanId(String(imported.scan.id));
      setReportResult({scanId:String(imported.scan.id), data:imported});
    } catch (err) { setError(err.message || "Report import failed."); }
  }

  async function loadScans() {

    setLoading(true);
    setError("");

    try {

      const response = await api.get("/scans");

      const items = response.data.scans || [];

      setScans(items);

      setScanId((previous) => {

        if (
          items.some(
            (item) => String(item.id) === previous
          )
        ) {
          return previous;
        }

        return items.length
          ? String(items[0].id)
          : "";

      });

    } catch {

      setError("Unable to load available scans.");

    } finally {

      setLoading(false);

    }

  }


  useEffect(() => {
    const controller = new AbortController();
    api.get("/scans", { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        const items = response.data.scans || [];
        setScans(items);
        setScanId((previous) =>
          items.some((item) => String(item.id) === previous)
            ? previous
            : items.length ? String(items[0].id) : ""
        );
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("Unable to load available scans.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!scanId) return;
    const controller = new AbortController();
    api.get(`/reports/${scanId}`, { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        setReportResult({ scanId, data: response.data.report });
        setError("");
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setReportResult({ scanId, data: null });
        setError(err.response?.data?.error || "Unable to load report.");
      });
    return () => controller.abort();
  }, [scanId]);

  function selectScan(nextId) {
    if (nextId === scanId) return;
    setReportResult(null);
    setError("");
    setScanId(nextId);
  }

  async function downloadReport(format) {

    if (!scanId || !report) return;

    setDownloading(format);
    setError("");

    try {

      const response = await api.get(
        `/reports/${scanId}/${format}`,
        {
          responseType: "blob",
          timeout: 60000,
        }
      );

      const url = URL.createObjectURL(
        response.data
      );

      const link = document.createElement("a");

      link.href = url;

      link.download =
        `AuthZ-Hunter-Scan-${scanId}.${format}`;

      document.body.appendChild(link);

      link.click();

      link.remove();

      setTimeout(
        () => URL.revokeObjectURL(url),
        1000
      );

    } catch {

      setError(
        `Unable to download ${format.toUpperCase()} report.`
      );

    } finally {

      setDownloading("");

    }

  }


  const summary = report?.summary || {};

  const isBaseline =
    report?.assessment_mode === "baseline";

  const severity = report?.severity || {};

  const findings = report?.findings || [];


  const metrics = [

    [
      isBaseline ? "Baseline Checks" : "Total Tests",
      summary.total || 0,
      Activity,
      "blue"
    ],

    [
      isBaseline ? "Valid Baselines" : "Passed",
      isBaseline
        ? summary.valid_baselines || 0
        : summary.passed || 0,
      CheckCircle,
      "green"
    ],

    [
      "Recorded findings",
      summary.vulnerable || 0,
      ShieldAlert,
      "red"
    ],

    [
      "Errors",
      summary.error || 0,
      AlertCircle,
      "amber"
    ],

  ];


  const formats = [

    {
      id: "pdf",
      title: "PDF Report",
      description:
        "Professional security assessment with findings, remediation and evidence.",
      icon: FileText,
      color: "red",
    },

    {
      id: "json",
      title: "JSON Export",
      description:
        "Structured assessment data for automation and further analysis.",
      icon: FileJson,
      color: "blue",
    },

    {
      id: "csv",
      title: "CSV Export",
      description:
        "Security test results for Excel and spreadsheet analysis.",
      icon: FileSpreadsheet,
      color: "green",
    },

  ];


  return (

    <div className="api-page reports-page">

      <div className="head">

        <div>

          <h1>Security Reports</h1>

          <p className="sub">
            Generate and export API security assessments
          </p>

        </div>

        <FileBarChart size={30} />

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
            Report Configuration
          </h2>

          <button
            className="btn ghost"
            onClick={loadScans}
            disabled={loading || !!downloading}
          >

            <RefreshCw size={16} />

            Refresh

          </button>

        </div>


        <div className="form-group">

          {isDesktopOffline && <div className="form-group"><label htmlFor="desktop-report-file">Import sanitized assessment JSON (optional)</label><input id="desktop-report-file" className="api-input" type="file" accept=".json" onChange={handleDesktopImport} /></div>}
          <label>Select Security Scan</label>

          <select
            className="api-input"
            value={scanId}
            disabled={loading || !!downloading}
            onChange={(event) =>
              selectScan(event.target.value)
            }
          >

            <option value="">
              Select a scan
            </option>

            {scans.map((scan) => (

              <option
                key={scan.id}
                value={scan.id}
              >

                Scan #{scan.id} — {scan.target}
                {" — "}
                {scan.status}

              </option>

            ))}

          </select>

        </div>


        {report && (

          <div className="report-target">

            <div>

              <span>Target API</span>

              <strong>{report.scan.target}</strong>

            </div>

            <div>

              <span>Scan ID</span>

              <strong>#{report.scan.id}</strong>

            </div>

            <div>

              <span>Assessment Status</span>

              <strong>{report.scan.status}</strong>

            </div>

          </div>

        )}

      </section>


      {reportLoading && (

        <div className="card empty-state">

          Loading security report...

        </div>

      )}


      <div className="results-metrics">

        {metrics.map(
          ([label, value, Icon, color]) => (

            <div
              className="card kpi"
              key={label}
            >

              <div className="report-metric-label">

                <span>{label}</span>

                <Icon
                  size={20}
                  className={`report-${color}`}
                />

              </div>

              <div className="v">

                {value}

              </div>

            </div>

          )
        )}

      </div>


      {report && (

        <div className="report-overview">

          <section className="card api-section">

            <h2>

              <i />

              Executive Summary

            </h2>

            <p className="report-description">

              {isDesktopOffline
                ? `This offline record contains ${summary.total || 0} checks and ${summary.findings || 0} recorded findings. No live verification was performed.`
                : isBaseline
                ? `This assessment completed ${summary.baseline_checks}
                   authorized baseline checks with
                   ${summary.valid_baselines} valid responses.`
                : `This assessment executed ${summary.authorization_tests}
                   authorization tests and recorded
                   ${summary.findings} recorded findings.`}

            </p>

            <div className="report-summary-list">

              {[
                [
                  isBaseline ? "Valid Baselines" : "Passed Tests",
                  isBaseline ? summary.valid_baselines : summary.passed
                ],
                ["Vulnerable Tests", summary.vulnerable],
                ["Review Required", summary.review],
                ["Request Errors", summary.error],
                ["Skipped Tests", summary.skipped],
              ].map(([label, value]) => (

                <div key={label}>

                  <span>{label}</span>

                  <strong>{value || 0}</strong>

                </div>

              ))}

            </div>

          </section>


          <section className="card api-section">

            <h2>

              <i />

              Severity Distribution

            </h2>

            <div className="report-severity-list">

              {[
                "critical",
                "high",
                "medium",
                "low",
                "info"
              ].map((level) => (

                <div
                  className="report-severity-row"
                  key={level}
                >

                  <span>{level}</span>

                  <div className="report-bar">

                    <div
                      className={`report-bar-${level}`}
                      style={{
                        width: `${
                          summary.findings
                            ? (
                                (severity[level] || 0) /
                                summary.findings
                              ) * 100
                            : 0
                        }%`,
                      }}
                    />

                  </div>

                  <strong>{severity[level] || 0}</strong>

                </div>

              ))}

            </div>

          </section>

        </div>

      )}


      <section className="card api-section">

        <h2>

          <i />

          Export Security Assessment

        </h2>


        <div className="report-formats">

          {formats.map((format) => {

            const Icon = format.icon;

            return (

              <div
                className="report-format-card"
                key={format.id}
              >

                <div
                  className={
                    `report-format-icon report-${format.color}`
                  }
                >

                  <Icon size={36} />

                </div>

                <h3>{format.title}</h3>

                <p>{format.description}</p>

                <button
                  className="btn"
                  disabled={
                    !report ||
                    reportLoading ||
                    !!downloading
                  }
                  onClick={() =>
                    downloadReport(format.id)
                  }
                >

                  <Download size={17} />

                  {downloading === format.id
                    ? "Generating..."
                    : `Download ${format.id.toUpperCase()}`}

                </button>

              </div>

            );

          })}

        </div>

      </section>


      {report && (

        <section className="card api-section">

          <h2>

            <i />

            Recorded Findings Summary

          </h2>

          <div className="tablewrap">

            <table>

              <thead>

                <tr>

                  <th>Finding</th>

                  <th>Category</th>

                  <th>Severity</th>

                  <th>Verification</th>

                </tr>

              </thead>

              <tbody>

                {findings.map((finding) => (

                  <tr key={finding.id}>

                    <td>{finding.title}</td>

                    <td>{finding.category}</td>

                    <td>

                      <span
                        className={
                          `severity-badge severity-${finding.severity}`
                        }
                      >

                        {finding.severity.toUpperCase()}

                      </span>

                    </td>

                    <td>

                      {finding.verified
                        ? "Verified"
                        : "Pending"}

                    </td>

                  </tr>

                ))}

                {!findings.length && (

                  <tr>

                    <td colSpan={4}>

                      <div className="empty-state">

                        {isBaseline
                          ? "Vulnerability detection was not performed in baseline mode."
                          : "No findings recorded."}

                      </div>

                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

        </section>

      )}

      {report?.limitations?.length > 0 && (
        <section className="card api-section">
          <h2><i />Assessment Limitations</h2>
          {report.limitations.map((item) => (
            <p key={item} className="report-description">
              {item}
            </p>
          ))}
        </section>
      )}

      <ManualEvidencePanel view="reports" />

        <RemediationStatusPanel />
    </div>

  );

}

