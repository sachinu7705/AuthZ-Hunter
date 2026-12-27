import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import CyberCard from "./CyberCard";

const modules = {
  import: {
    title: "API Import",
    key: "specifications",
    columns: ["id", "name", "version", "created_at"],
  },
  endpoints: {
    title: "Endpoints",
    key: "endpoints",
    columns: ["id", "spec_id", "method", "path"],
  },
  identities: {
    title: "Identities",
    key: "identities",
    columns: ["id", "name", "role", "auth_type"],
  },
  engine: {
    title: "Test Engine — Assessment Summary",
    key: "assessments",
    columns: ["scan_id", "total"],
  },
  evidence: {
    title: "Evidence — Stored Results",
    key: "assessments",
    columns: ["scan_id", "total"],
  },
  settings: {
    title: "Settings",
    key: "settings",
    columns: ["setting", "value"],
  },
};

export default function ReportingModule({ module }) {
  const [inventory, setInventory] = useState({});
  const [error, setError] = useState("");

  const config = modules[module];

  useEffect(() => {
    const controller = new AbortController();

    api.get("/report-inventory", {
      signal: controller.signal,
    })
      .then(({ data }) => setInventory(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setError("Unable to load reporting records.");
        }
      });

    return () => controller.abort();
  }, []);

  const settings = [
    {
      setting: "Application mode",
      value: "Private Reporting",
    },
    {
      setting: "Authentication",
      value: "Administrator verification required",
    },
    {
      setting: "Network scope",
      value: "Localhost only",
    },
    {
      setting: "Session duration",
      value: "20 minutes",
    },
  ];

  const rows =
    module === "settings"
      ? settings
      : inventory[config.key] || [];

  return (
    <div>
      <div className="head">
        <div>
          <h1>{config.title}</h1>
          <p className="sub">
            Verified Administrator — Private Reporting
          </p>
        </div>
      </div>

      {error && (
        <div className="api-alert api-error">
          {error}
        </div>
      )}

      <CyberCard title="Available Records">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%" }}>
            <thead>
              <tr>
                {config.columns.map((column) => (
                  <th key={column}>
                    {column.replaceAll("_", " ").toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>
                  {config.columns.map((column) => (
                    <td key={column} style={{ padding: 12 }}>
                      {String(row[column] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          {!rows.length && !error && (
            <p className="sub">No records available.</p>
          )}
        </div>
      </CyberCard>

      {(module === "engine" || module === "evidence") && (
        <Link className="btn" to="/history">
          View stored assessment history
        </Link>
      )}
    </div>
  );
}
