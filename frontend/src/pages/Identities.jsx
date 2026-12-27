import { useEffect, useState } from "react";

import {
  Users,
  UserPlus,
  ShieldCheck,
  KeyRound,
  Trash2,
  Pencil,
  RefreshCw,
} from "lucide-react";

import api from "../services/api";
import { isDesktopOffline } from "../services/appMode";

import "../styles/api-pages.css";
import "../styles/identities.css";


const emptyForm = {
  name: "",
  role: "user",
  auth_type: "bearer",
  access_token: "",
  login_url: "",
  login_body: "{}",
  token_path: "access_token",
  refresh_url: "",
  refresh_token_path: "",
};


export default function Identities({ readOnly = false } = {}) {

  const [identities, setIdentities] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [testUrl, setTestUrl] = useState("");
  const [results, setResults] = useState({});


  async function loadIdentities() {

    try {

      const response = await api.get("/identities");

      setIdentities(response.data.identities);

    } catch {

      setError("Unable to load identities.");

    }
  }


  useEffect(() => {
    const controller = new AbortController();

    api.get("/identities", { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) {
          setIdentities(response.data.identities);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError("Unable to load identities.");
        }
      });

    return () => controller.abort();
  }, []);


  function updateField(event) {

    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }


  function addIdentity() {
    if (readOnly) return;

    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
    setError("");
    setMessage("");
  }


  function editIdentity(identity) {
    if (readOnly) return;

    setEditing(identity.id);

    setForm({
      ...emptyForm,
      name: identity.name,
      role: identity.role,
      auth_type: isDesktopOffline
        ? (identity.auth_profile || "none")
        : identity.auth_type,
    });

    setShowForm(true);
    setError("");
    setMessage("");
  }


  async function saveIdentity(event) {

    event.preventDefault();
    if (readOnly) return;

    setError("");
    setMessage("");
    setBusy(true);

    try {

      const data = {
        name: form.name,
        role: form.role,
        auth_type: form.auth_type,
      };

      if (isDesktopOffline) {

        // A profile is a display-only classification, not authentication.
        data.auth_type = "none";
        data.auth_profile = form.auth_type;

      } else if (form.auth_type === "bearer") {

        if (form.access_token || !editing) {

          data.credentials = {
            access_token: form.access_token,
          };

        }

      } else if (form.auth_type === "login") {

        if (form.login_url || !editing) {

          data.credentials = {
            login_url: form.login_url,
            login_body: JSON.parse(form.login_body),
            token_path: form.token_path,
            refresh_url: form.refresh_url,
            refresh_token_path: form.refresh_token_path,
          };

        }

      } else {

        data.credentials = {};

      }

      if (editing) {

        await api.put(`/identities/${editing}`, data);

      } else {

        await api.post("/identities", data);

      }

      setMessage("Identity saved successfully.");

      setShowForm(false);
      setForm(emptyForm);
      setEditing(null);
      setResults({});

      await loadIdentities();

    } catch (err) {

      setError(
        err.response?.data?.error ||
        err.message ||
        "Unable to save identity."
      );

    } finally {

      setBusy(false);

    }
  }


  async function deleteIdentity(identity) {
    if (readOnly) return;

    if (!window.confirm(`Delete ${identity.name}?`)) {
      return;
    }

    try {

      await api.delete(`/identities/${identity.id}`);

      setMessage("Identity deleted.");
      setError("");

      await loadIdentities();

    } catch (err) {

      setError(
        err.response?.data?.error ||
        "Unable to delete identity."
      );

    }
  }


  async function testIdentity(identity) {
    if (readOnly || isDesktopOffline) return;

    if (!testUrl.trim()) {

      setError("Enter a protected API endpoint to test.");
      return;

    }

    setBusy(true);
    setError("");

    try {

      const response = await api.post(
        `/identities/${identity.id}/test`,
        { url: testUrl },
        { timeout: 45000 }
      );

      setResults((previous) => ({
        ...previous,
        [identity.id]: {
          status: response.data.status_code,
          accepted: response.data.accepted,
        },
      }));

    } catch (err) {

      setError(
        err.response?.data?.error ||
        "Authentication test failed."
      );

    } finally {

      setBusy(false);

    }
  }


  const roleCount = new Set(
    identities.map((identity) => identity.role)
  ).size;


  const acceptedCount = identities.filter(
    (identity) => results[identity.id]?.accepted
  ).length;


  return (

    <div className="api-page identities-page">

      <div className="head">

        <div>

          <h1>Identities</h1>
          {readOnly && <p className="sub">Registered identities — private read-only inventory.</p>}

          <p className="sub">
            Manage test users, roles and authentication.
          </p>

        </div>

        <button className="btn" disabled={readOnly} onClick={addIdentity}>

          <UserPlus size={18} />
          Add identity

        </button>

      </div>


      <div className="endpoint-metrics">

        <div className="card kpi">

          <div className="identity-metric-label">

            <span>Total identities</span>
            <Users size={19} />

          </div>

          <div className="v">{identities.length}</div>

        </div>


        <div className="card kpi">

          <div className="identity-metric-label">

            <span>Accepted in last test</span>
            <ShieldCheck size={19} />

          </div>

          <div className="v">{readOnly || isDesktopOffline ? "—" : acceptedCount}</div>

        </div>


        <div className="card kpi">

          <div className="identity-metric-label">

            <span>Unique roles</span>
            <KeyRound size={19} />

          </div>

          <div className="v">{roleCount}</div>

        </div>

      </div>


      {message && (

        <div className="api-alert api-success">
          {message}
        </div>

      )}


      {error && (

        <div className="api-alert api-error">
          {error}
        </div>

      )}


      {!readOnly && showForm && (

        <section className="card api-section">

          <h2>

            <i />

            {editing ? "Edit identity" : "Register identity"}

          </h2>


          <form onSubmit={saveIdentity}>

            <div className="identity-form-grid">

              <div className="form-group">

                <label>Identity name</label>

                <input
                  className="api-input"
                  name="name"
                  value={form.name}
                  onChange={updateField}
                  placeholder="Customer A"
                  required
                />

              </div>


              <div className="form-group">

                <label>Role</label>

                <input
                  className="api-input"
                  name="role"
                  value={form.role}
                  onChange={updateField}
                  placeholder="user, admin, support"
                  required
                />

              </div>

            </div>


            <div className="form-group">

              <label>Authentication type</label>

              <select
                className="api-input"
                name="auth_type"
                value={form.auth_type}
                onChange={updateField}
              >

                <option value="bearer">
                  {isDesktopOffline ? "Bearer token (demo profile)" : "Bearer token"}
                </option>

                <option value="login">
                  {isDesktopOffline ? "Automatic API login (demo profile)" : "Automatic API login"}
                </option>

                <option value="none">
                  No authentication
                </option>

              </select>

            </div>


            {isDesktopOffline && form.auth_type === "bearer" && (
              <div className="form-group">
                <label>Access token (example only)</label>
                <input
                  className="api-input"
                  type="text"
                  value="Demo token — not collected or stored"
                  disabled
                  readOnly
                />
              </div>
            )}

            {isDesktopOffline && form.auth_type === "login" && (
              <>
                <div className="form-group">
                  <label>Login URL (example only)</label>
                  <input className="api-input" value="Not connected — offline profile" disabled readOnly />
                </div>
                <div className="form-group">
                  <label>Login request body (JSON example)</label>
                  <textarea className="api-input identity-textarea" value="{}" rows={5} disabled readOnly />
                </div>
                <div className="form-group">
                  <label>Access token JSON path (example)</label>
                  <input className="api-input" value="access_token" disabled readOnly />
                </div>
                <div className="form-group">
                  <label>Refresh URL (optional)</label>
                  <input className="api-input" placeholder="Not available offline" disabled readOnly />
                </div>
                <div className="form-group">
                  <label>Refresh token JSON path (example)</label>
                  <input className="api-input" value="refresh_token" disabled readOnly />
                </div>
              </>
            )}

            {!isDesktopOffline && form.auth_type === "bearer" && (

              <div className="form-group">

                <label>Access token</label>

                <input
                  className="api-input"
                  type="password"
                  name="access_token"
                  value={form.access_token}
                  onChange={updateField}
                  placeholder={
                    editing
                      ? "Leave blank to keep existing token"
                      : "Enter Bearer token"
                  }
                  required={!editing}
                  autoComplete="off"
                />

              </div>

            )}


            {!isDesktopOffline && form.auth_type === "login" && (

              <>

                <div className="form-group">

                  <label>Login URL</label>

                  <input
                    className="api-input"
                    name="login_url"
                    value={form.login_url}
                    onChange={updateField}
                    placeholder="http://127.0.0.1:8000/api/login"
                    required={!editing}
                  />

                </div>


                <div className="form-group">

                  <label>Login request body (JSON)</label>

                  <textarea
                    className="api-input identity-textarea"
                    name="login_body"
                    value={form.login_body}
                    onChange={updateField}
                    rows={5}
                    spellCheck={false}
                  />

                </div>


                <div className="form-group">

                  <label>Access token JSON path</label>

                  <input
                    className="api-input"
                    name="token_path"
                    value={form.token_path}
                    onChange={updateField}
                    placeholder="access_token"
                  />

                </div>


                <div className="form-group">

                  <label>Refresh URL (optional)</label>

                  <input
                    className="api-input"
                    name="refresh_url"
                    value={form.refresh_url}
                    onChange={updateField}
                  />

                </div>


                <div className="form-group">

                  <label>Refresh token JSON path</label>

                  <input
                    className="api-input"
                    name="refresh_token_path"
                    value={form.refresh_token_path}
                    onChange={updateField}
                    placeholder="refresh_token"
                  />

                </div>

              </>

            )}


            <div className="scope-notice">

              <ShieldCheck size={18} />

              {isDesktopOffline ? "Offline: only fictional identity names, roles and demo profile types are saved. Credentials are never accepted or stored." : "Credentials are encrypted in local storage."}

            </div>


            <div className="form-actions">

              <button
                className="btn"
                type="submit"
                disabled={busy || readOnly}
              >

                {busy ? "Saving..." : "Save identity"}

              </button>


              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setForm(emptyForm);
                  setEditing(null);
                }}
              >

                Cancel

              </button>

            </div>

          </form>

        </section>

      )}


      <section className="card api-section">

        <h2>

          <i />
          Authentication test

        </h2>

        <p className="sub">
          {isDesktopOffline ? "Live authentication tests are not available offline." : "Enter a protected, read-only local API endpoint."}
        </p>

        <div className="form-group">

          <input
            className="api-input"
            value={testUrl}
            disabled={readOnly || isDesktopOffline}
            onChange={(event) => {
              setTestUrl(event.target.value);
              setResults({});
            }}
            placeholder="http://127.0.0.1:8000/api/profile"
          />

        </div>

      </section>


      <section className="card api-section">

        <h2>

          <i />
          Registered identities

        </h2>
        <button className="btn ghost" onClick={loadIdentities}>Refresh</button>


        <div className="tablewrap">

          <table>

            <thead>

              <tr>

                <th>Identity</th>
                <th>Role</th>
                <th>Authentication</th>
                <th>Last test</th>
                <th>Actions</th>

              </tr>

            </thead>


            <tbody>

              {identities.map((identity) => (

                <tr key={identity.id}>

                  <td>

                    <div className="identity-name">

                      <div className="identity-avatar">

                        <Users size={18} />

                      </div>

                      {identity.name}

                    </div>

                  </td>


                  <td>

                    <span className="role-badge">
                      {identity.role}
                    </span>

                  </td>


                  <td>
                    {isDesktopOffline
                      ? ({
                          bearer: "Bearer token (demo)",
                          login: "Automatic API login (demo)",
                          none: "No authentication",
                        }[identity.auth_profile || "none"] || "No authentication")
                      : identity.auth_type}
                  </td>


                  <td>

                    {results[identity.id] ? (

                      <span
                        className={
                          results[identity.id].accepted
                            ? "identity-accepted"
                            : "identity-rejected"
                        }
                      >

                        HTTP {results[identity.id].status}

                      </span>

                    ) : readOnly || isDesktopOffline ? "Not available" : "Not tested"}

                  </td>


                  <td>

                    <div className="identity-actions">

                      <button
                        className="detail-button"
                        title={isDesktopOffline ? "Live authentication unavailable offline" : "Test identity"}
                        disabled={busy || readOnly || isDesktopOffline}
                        onClick={() => testIdentity(identity)}
                      >

                        <RefreshCw size={16} />

                      </button>


                      <button
                        className="detail-button"
                        title="Edit identity"
                        disabled={busy || readOnly}
                        onClick={() => editIdentity(identity)}
                      >

                        <Pencil size={16} />

                      </button>


                      <button
                        className="detail-button delete-identity"
                        title="Delete identity"
                        disabled={busy || readOnly}
                        onClick={() => deleteIdentity(identity)}
                      >

                        <Trash2 size={16} />

                      </button>

                    </div>

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>


        {!identities.length && (

          <div className="empty-state">

            <Users size={32} />

            <p>No test identities registered yet.</p>

            <button className="btn" disabled={readOnly} onClick={addIdentity}>

              Register first identity

            </button>

          </div>

        )}

      </section>

    </div>

  );
}
