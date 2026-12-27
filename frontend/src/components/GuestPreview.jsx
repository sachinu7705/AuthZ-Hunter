import { Link, useLocation } from "react-router-dom";
import robot from "../assets/sentinel.svg";
import OfflineEngine from "./OfflineEngine"; 
import { useEffect, useState } from "react";
import OfflineInventory from "./OfflineInventory";
import OfflineIdentities from "./OfflineIdentities";
import OfflineWorkspace from "./OfflineWorkspace";



const demo = {
  resources: 6,
  users: 2,
  checks: 6,
  baselines: 4,
  passed: 1,
  review: 1,
  findings: 1,
};

function DemoTable({ columns, rows }) {
  return (
    <div className="guest-table-scroll">
      <table className="guest-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="card guest-section">
      <h2>
        <i />
        {title}
      </h2>

      {children}
    </section>
  );
}

function DashboardPreview() {
  return (
    <>
      <div className="guest-kpis">

        {[
          [
            "API resources",
            demo.resources,
            "Illustrative catalog",
          ],
          [
            "Demo identities",
            demo.users,
            "Fictional identities",
          ],
          [
            "Sample checks",
            demo.checks,
            "4 baselines · 2 checks",
          ],
          [
            "Recorded findings",
            demo.findings,
            "Pending verification",
          ],
        ].map(([label, value, detail]) => (
          <div className="card guest-kpi" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{detail}</small>
          </div>
        ))}

      </div>

      <div className="guest-dashboard-grid">

        <Section title="Assessment statistics">

          <div className="guest-ring-area">
            <div className="guest-ring guest-baseline-ring">
              <strong>4/4</strong>
              <small>Valid baselines</small>
            </div>

            <p className="sub">
              Illustrative baseline checks
            </p>
          </div>

          <div className="guest-mini-stats">
            <div>
              <small>Passed checks</small>
              <strong>{demo.passed}</strong>
            </div>

            <div>
              <small>Review needed</small>
              <strong>{demo.review}</strong>
            </div>
          </div>

          <h3>Resource inventory</h3>

          <div className="guest-method">
            <span>Read</span>
            <progress max="6" value="4" />
            <b>4</b>
          </div>

          <div className="guest-method">
            <span>Other</span>
            <progress max="6" value="2" />
            <b>2</b>
          </div>

        </Section>

        <section className="card guest-robot">

          <span className="guest-pill">
            AuthZ Sentinel core
          </span>

          <img
            src={robot}
            alt="AuthZ Hunter Sentinel robot"
          />

          <span className="sub">
            Demonstration workspace
          </span>

        </section>

        <Section title="Recorded finding severity">

          <div className="guest-ring-area">
            <div className="guest-ring guest-finding-ring">
              <strong>{demo.findings}</strong>
              <small>Sample finding</small>
            </div>
          </div>

          <p className="sub">
            One fictional observation awaiting verification.
          </p>

          <h3>Demo identities and roles</h3>

          <div className="guest-ident">
            <span>A</span>

            <div>
              <strong>Demo User A</strong>
              <small>Fictional user</small>
            </div>
          </div>

          <div className="guest-ident">
            <span>B</span>

            <div>
              <strong>Demo User B</strong>
              <small>Fictional user</small>
            </div>
          </div>

        </Section>

      </div>

      <Section title="Sample assessment history">

        <DemoTable
          columns={[
            "Record",
            "Checks",
            "Recorded findings",
            "Status",
          ]}
          rows={[
            [
              "DEMO-001",
              6,
              1,
              "Illustrative assessment",
            ],
          ]}
        />

        <Link className="btn ghost" to="/reports">
          View sample report
        </Link>

      </Section>
    </>
  );
}

const pages = {

  "/import": {
    title: "API Import",
    subtitle: "API specification catalog",
    section: "Imported specifications",

    columns: [
      "Specification",
      "Version",
      "Resources",
      "Status",
    ],

    rows: [
      ["Demo API", "1.0", 6, "Illustrative only"],
    ],

    note:
      "Sample specification inventory. No files are uploaded to a backend.",
  },

  "/endpoints": {
    title: "Endpoints",
    subtitle: "API resource inventory",
    section: "Sample resources",

    columns: [
      "Resource",
      "Category",
      "Access",
    ],

    rows: [
      ["Resource A", "Read", "Example"],
      ["Resource B", "Read", "Example"],
      ["Resource C", "Read", "Example"],
      ["Resource D", "Read", "Example"],
      ["Resource E", "Other", "Example"],
      ["Resource F", "Other", "Example"],
    ],
  },

  "/identities": {
    title: "Identities",
    subtitle: "Identity and role inventory",
    section: "Demo identities",

    columns: [
      "Identity",
      "Role",
      "Authentication",
    ],

    rows: [
      ["Demo User A", "User", "Not connected"],
      ["Demo User B", "User", "Not connected"],
    ],

    note: "Illustrative identities without real credentials.",
  },

  "/engine": {
    title: "Test Engine",
    subtitle: "Assessment results demonstration",
    section: "Sample test results",

    columns: [
      "Check",
      "Type",
      "Verdict",
    ],

    rows: [
      ["CHK-01", "Authorized baseline", "Baseline valid"],
      ["CHK-02", "Authorized baseline", "Baseline valid"],
      ["CHK-03", "Authorized baseline", "Baseline valid"],
      ["CHK-04", "Authorized baseline", "Baseline valid"],
      ["CHK-05", "Assessment check", "Passed"],
      ["CHK-06", "Assessment check", "Review needed"],
    ],

    note:
      "Fictional assessment results. No live network requests are executed.",
  },

  "/findings": {
    title: "Findings",
    subtitle: "Security assessment findings",
    section: "Recorded observations",

    columns: [
      "Reference",
      "Category",
      "Verification",
    ],

    rows: [
      [
        "F-001",
        "Sample authorization observation",
        "Pending independent review",
      ],
    ],
  },

  "/evidence": {
    title: "Evidence",
    subtitle: "Assessment evidence summary",
    section: "Sample evidence",

    columns: [
      "Record",
      "Classification",
      "Status",
    ],

    rows: [
      ["DEMO-001", "Baseline observations", "4 valid"],
      [
        "DEMO-001",
        "Other observations",
        "1 passed · 1 review",
      ],
    ],

    note:
      "Illustrative evidence without private request or response data.",
  },

  "/reports": {
    title: "Security Reports",
    subtitle: "Assessment executive summary",
    section: "Report DEMO-001",

    columns: [
      "Metric",
      "Recorded value",
    ],

    rows: [
      ["Total checks", 6],
      ["Valid baselines", 4],
      ["Authorization checks", 2],
      ["Passed checks", 1],
      ["Pending review", 1],
      ["Request errors", 0],
    ],

    note:
      "All records in this report are fictional demonstration data.",
  },

  "/history": {
    title: "Scan History",
    subtitle: "Previous assessment records",
    section: "Sample assessments",

    columns: [
      "Record",
      "Scope",
      "Checks",
      "Status",
    ],

    rows: [
      [
        "DEMO-001",
        "Fictional local lab",
        6,
        "Illustrative assessment",
      ],
    ],
  },

  "/settings": {
    title: "Settings",
    subtitle: "Application configuration",
    section: "Website configuration",

    columns: [
      "Setting",
      "Value",
    ],

    rows: [
      ["Application mode", "Web Edition"],
      ["Data source", "Demonstration data"],
      ["Backend assessment access", "Disabled"],
      ["Credentials", "Not stored"],
    ],
  },

};

const DESKTOP_KEY = "authz-hunter-offline-workspace-v1";
const DEFAULT_SETTINGS = { persistHistory: true, compact: false };

function readDesktopState() {
  const empty = { runs: [], imported: [], hidden: [], settings: DEFAULT_SETTINGS };
  if (window.location.protocol !== "file:") return empty;
  try {
    const stored = JSON.parse(window.localStorage.getItem(DESKTOP_KEY) || "{}");
    if (!stored || typeof stored !== "object") return empty;
    const settings = {
      persistHistory: stored.settings?.persistHistory !== false,
      compact: stored.settings?.compact === true,
    };
    if (!settings.persistHistory) return { ...empty, settings };
    return {
      settings,
      runs: Array.isArray(stored.runs) ? stored.runs.filter(run =>
        typeof run?.id === "string" && typeof run.fixture === "string" &&
        Array.isArray(run.results) && run.summary
      ).slice(0,30) : [],
      imported: Array.isArray(stored.imported) ? stored.imported.filter(report =>
        typeof report?.id === "string" && typeof report.title === "string" &&
        typeof report.createdAt === "string" && Array.isArray(report.results) &&
        Array.isArray(report.findings) && report.summary
      ).slice(0,50) : [],
      hidden: Array.isArray(stored.hidden) ? stored.hidden.filter(id => typeof id === "string").slice(0,200) : [],
    };
  } catch {
    return empty;
  }
}

export default function GuestPreview() {
  const { pathname } = useLocation();
  const [catalog, setCatalog] = useState([]);
  const [identities, setIdentities] = useState([
    { id: "demo-1", name: "Demo User A", role: "user", notes: "Fictional test identity" },
    { id: "demo-2", name: "Demo User B", role: "user", notes: "Fictional test identity" },
  ]);
  const [runs, setRuns] = useState(() => readDesktopState().runs);
  const [imported, setImported] = useState(() => readDesktopState().imported);
  const [hidden, setHidden] = useState(() => readDesktopState().hidden);
  const [settings, setSettings] = useState(() => readDesktopState().settings);
  const page = pages[pathname];
  const desktop = window.location.protocol === "file:";

  useEffect(() => {
    if (!desktop) return;
    try {
      window.localStorage.setItem(DESKTOP_KEY, JSON.stringify({
        settings,
        runs: settings.persistHistory ? runs : [],
        imported: settings.persistHistory ? imported : [],
        hidden: settings.persistHistory ? hidden : [],
      }));
    } catch {
      // The workspace remains usable in memory when storage is unavailable.
    }
  }, [desktop, runs, imported, hidden, settings]);

  if (desktop && pathname === "/engine") {
    return <OfflineEngine runs={runs} onRunsChange={setRuns} />;
  }

  if (desktop && (pathname === "/import" || pathname === "/endpoints")) {
    return <OfflineInventory mode={pathname === "/import" ? "import" : "endpoints"}
      catalog={catalog} onCatalogChange={setCatalog} />;
  }

  if (desktop && pathname === "/identities") {
    return <OfflineIdentities identities={identities} onIdentitiesChange={setIdentities} />;
  }

  if (desktop) {
    return <OfflineWorkspace key={pathname} mode={pathname === "/" ? "dashboard" : pathname.slice(1)}
      robot={robot} catalog={catalog} identities={identities}
      runs={runs} imported={imported} setImported={setImported}
      hidden={hidden} setHidden={setHidden}
      settings={settings} setSettings={setSettings}
      clearHistory={() => { setRuns([]); setImported([]); setHidden([]); }} />;
  }

  return (
    <div className="guest-preview">

      <style>{`

        .guest-preview .head {
          margin-bottom: 18px;
        }

        .guest-preview .guest-banner {
          margin-bottom: 18px;
          padding: 12px 15px;
          border-radius: 11px;
          background: #e9f7fa;
          border: 1px solid #c0dfe7;
          color: #376878;
          font-size: 13px;
        }

        .guest-preview .guest-kpis {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
          margin-bottom: 18px;
        }

        .guest-preview .guest-kpi {
          padding: 19px;
          min-width: 0;
        }

        .guest-preview .guest-kpi span,
        .guest-preview .guest-kpi small {
          display: block;
          color: #557383;
          font-size: 13px;
        }

        .guest-preview .guest-kpi strong {
          display: block;
          font-size: 34px;
          line-height: 1.25;
          color: #153243;
          margin: 7px 0;
        }

        .guest-preview .guest-dashboard-grid {
          display: grid;
          grid-template-columns: 1fr 1.1fr 1fr;
          gap: 14px;
          margin-bottom: 18px;
        }

        .guest-preview .guest-section {
          padding: 19px;
          min-width: 0;
          margin-bottom: 18px;
        }

        .guest-preview .guest-dashboard-grid .guest-section {
          margin-bottom: 0;
        }

        .guest-preview .guest-section h2 {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 15px;
          font-size: 15px;
        }

        .guest-preview .guest-section h2 i {
          width: 8px;
          height: 8px;
          border-radius: 2px;
          background: #0b90af;
          box-shadow: 0 0 0 3px #dff4f8;
        }

        .guest-preview .guest-section h3 {
          font-size: 14px;
          margin: 20px 0 12px;
        }

        .guest-preview .guest-ring-area {
          display: flex;
          align-items: center;
          flex-direction: column;
          gap: 10px;
          margin: 16px 0;
        }

        .guest-preview .guest-ring {
          width: 116px;
          height: 116px;
          border: 10px solid #35bdcb;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
        }

        .guest-preview .guest-ring strong {
          font-size: 26px;
          color: #153243;
        }

        .guest-preview .guest-ring small {
          font-size: 11px;
          color: #557383;
        }

        .guest-preview .guest-finding-ring {
          border-color: #e4a04a;
        }

        .guest-preview .guest-mini-stats {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 9px;
        }

        .guest-preview .guest-mini-stats div {
          border: 1px solid #d1e5ec;
          border-radius: 9px;
          padding: 12px;
        }

        .guest-preview .guest-mini-stats strong,
        .guest-preview .guest-mini-stats small {
          display: block;
        }

        .guest-preview .guest-mini-stats strong {
          font-size: 19px;
        }

        .guest-preview .guest-method {
          display: grid;
          grid-template-columns: 45px 1fr 20px;
          align-items: center;
          gap: 8px;
          margin: 13px 0;
          font-size: 13px;
        }

        .guest-preview progress {
          width: 100%;
          accent-color: #23b4ca;
        }

        .guest-preview .guest-robot {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 16px;
          padding: 18px;
          min-height: 370px;
        }

        .guest-preview .guest-robot img {
          width: 100%;
          max-width: 290px;
          height: auto;
        }

        .guest-preview .guest-pill {
          padding: 7px 12px;
          border-radius: 30px;
          font-size: 12px;
          color: #087f98;
          background: #eefaff;
          border: 1px solid #a8d9e6;
        }

        .guest-preview .guest-ident {
          display: flex;
          align-items: center;
          gap: 11px;
          margin: 14px 0;
        }

        .guest-preview .guest-ident > span {
          width: 31px;
          height: 31px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #cdeef5;
          color: #087f98;
          flex-shrink: 0;
        }

        .guest-preview .guest-ident small {
          display: block;
          color: #557383;
          font-size: 12px;
        }

        .guest-preview .guest-table-scroll {
          overflow-x: auto;
        }

        .guest-preview .guest-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 14px;
        }

        .guest-preview .guest-table th,
        .guest-preview .guest-table td {
          padding: 14px 10px;
          border-bottom: 1px solid #d8e9ef;
        }

        .guest-preview .guest-table th {
          color: #557383;
          font-size: 13px;
          background: #f3fafc;
        }

        .guest-preview .guest-section > .btn,
        .guest-preview .guest-section > .sub {
          margin-top: 16px;
        }

        @media (max-width: 1100px) {

          .guest-preview .guest-dashboard-grid {
            grid-template-columns: 1fr 1fr;
          }

          .guest-preview .guest-dashboard-grid > :last-child {
            grid-column: 1 / -1;
          }

          .guest-preview .guest-kpis {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

        }

        @media (max-width: 700px) {

          .guest-preview .guest-dashboard-grid {
            grid-template-columns: 1fr;
          }

          .guest-preview .guest-kpis {
            grid-template-columns: 1fr;
          }

        }

      `}</style>

      <div className="head">

        <div>

          <h1>
            {page?.title || "Dashboard"}
          </h1>

          <p className="sub">
            {page?.subtitle || "API Security Assessment"}
          </p>

        </div>

      </div>

      <div className="guest-banner">
        AuthZ Hunter — Demonstration workspace
      </div>

      {page ? (

        <Section title={page.section}>

          <DemoTable
            columns={page.columns}
            rows={page.rows}
          />

          {page.note && (
            <p className="sub">
              {page.note}
            </p>
          )}

          {pathname === "/history" && (
            <Link className="btn ghost" to="/reports">
              View sample report
            </Link>
          )}

        </Section>

      ) : (

        <DashboardPreview />

      )}

    </div>
  );
}