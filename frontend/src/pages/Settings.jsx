import { useEffect, useState } from "react";

import {
  Settings as SettingsIcon,
  ShieldCheck,
  Activity,
  Server,
  Lock,
  Save,
  RotateCcw,
  CheckCircle,
} from "lucide-react";

import api from "../services/api";
import { isDesktopOffline } from "../services/appMode";

import "../styles/api-pages.css";
import "../styles/settings.css";


export default function Settings({ readOnly = false } = {}) {

  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");


  useEffect(() => {
    const controller = new AbortController();

    api.get("/settings", { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) {
          setSettings(response.data.settings);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError("Unable to load settings.");
        }
      });

    return () => controller.abort();
  }, []);


  function updateField(key, value) {
    if (readOnly) return;

    setSettings((previous) => ({
      ...previous,
      [key]: Number(value),
    }));

    setMessage("");

  }


  async function saveSettings() {
    if (readOnly) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {

      const response = await api.put("/settings", {

        request_timeout: settings.request_timeout,

        rate_limit: settings.rate_limit,

        similarity_threshold:
          settings.similarity_threshold,

      });

      setSettings(response.data.settings);

      setMessage("Settings saved successfully.");

    } catch (err) {

      setError(
        err.response?.data?.error ||
        "Unable to save settings."
      );

    } finally {

      setSaving(false);

    }

  }


  async function resetSettings() {
    if (readOnly) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {

      const response = await api.post(
        "/settings/reset"
      );

      setSettings(response.data.settings);

      setMessage("Default settings restored.");

    } catch {

      setError("Unable to restore settings.");

    } finally {

      setSaving(false);

    }

  }


  if (!settings) {

    return (

      <div className="card empty-state">

        {error || "Loading settings..."}

      </div>

    );

  }


  const securityOptions = [

    ["Local Targets Only", "local_targets_only"],

    ["Credential Redaction", "redact_credentials"],

    ["TLS Verification", "verify_tls"],

    ["Block HTTP Redirects", "block_redirects"],

  ];


  return (

    <div className="api-page settings-page">

      <div className="head">

        <div>

          <h1>Settings</h1>
          {readOnly && <p className="sub">Current local configuration — read-only.</p>}

          <p className="sub">
            {isDesktopOffline ? "Local configuration preferences — no requests are executed" : "Configure AuthZ Hunter security testing"}
          </p>

        </div>

        <SettingsIcon size={30} />

      </div>


      {error && (

        <div className="api-alert api-error">
          {error}
        </div>

      )}


      {message && (

        <div className="settings-success">

          <CheckCircle size={18} />

          {message}

        </div>

      )}


      <section className="card api-section">

        <h2 className="settings-heading">

          <Activity size={20} />

          {isDesktopOffline ? "Stored configuration preferences (illustrative)" : "Scanner Configuration"}

        </h2>


        <div className="settings-grid">

          <div className="settings-field">

            <label>Request Timeout</label>

            <input
              className="api-input"
              type="number"
              disabled={readOnly}
              min="1"
              max="10"
              value={settings.request_timeout}
              onChange={(event) =>
                updateField(
                  "request_timeout",
                  event.target.value
                )
              }
            />

            <span>Maximum timeout: 10 seconds</span>

          </div>


          <div className="settings-field">

            <label>Rate Limit</label>

            <input
              className="api-input"
              type="number"
              disabled={readOnly}
              min="1"
              max="5"
              value={settings.rate_limit}
              onChange={(event) =>
                updateField(
                  "rate_limit",
                  event.target.value
                )
              }
            />

            <span>Maximum 5 requests per second</span>

          </div>

        </div>


        <div className="settings-field">

          <div className="settings-range-heading">

            <label>Response Similarity Threshold</label>

            <strong>
              {settings.similarity_threshold}%
            </strong>

          </div>

          <input
            className="settings-range"
            type="range"
            disabled={readOnly}
            min="50"
            max="100"
            value={settings.similarity_threshold}
            onChange={(event) =>
              updateField(
                "similarity_threshold",
                event.target.value
              )
            }
          />

          <span>
            Similarity alone does not confirm a
            vulnerability.
          </span>

        </div>

      </section>


      <section className="card api-section">

        <h2 className="settings-heading">

          <ShieldCheck size={20} />

          Security and Scope

        </h2>


        {securityOptions.map(([label, key]) => (

          <div className="settings-security-row" key={key}>

            <div>

              <strong>{label}</strong>

              <span>Backend security policy</span>

            </div>

            <div className="settings-locked">

              <Lock size={15} />

              {settings[key] ? "Enabled" : "Disabled"}

            </div>

          </div>

        ))}

      </section>


      <section className="card api-section">

        <h2 className="settings-heading">

          <Server size={20} />

          Authorized Lab Targets

        </h2>


        {settings.allowed_targets.map((target) => (

          <div className="settings-target" key={target}>

            <Server size={23} />

            <div>

              <strong>

                {target.includes(":8000")
                  ? "Sample API"
                  : "OWASP crAPI"}

              </strong>

              <span className="mono">{target}</span>

            </div>

          </div>

        ))}

        <p className="sub">

          {isDesktopOffline ? "No network targets are available in this offline edition." : "These targets are permitted by policy. Availability is checked separately."}

        </p>

      </section>


      <div className="settings-actions">

        <button
          className="btn ghost"
          disabled={saving || readOnly}
          onClick={resetSettings}
        >

          <RotateCcw size={17} />

          Reset Defaults

        </button>


        <button
          className="btn"
          disabled={saving || readOnly}
          onClick={saveSettings}
        >

          <Save size={17} />

          {saving ? "Saving..." : "Save Settings"}

        </button>

      </div>

    </div>

  );

}
