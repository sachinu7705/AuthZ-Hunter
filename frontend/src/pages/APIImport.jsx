import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  UploadCloud,
  FileCode,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  Trash2,
} from "lucide-react";

import api from "../services/api";
import { isDesktopOffline } from "../services/appMode";
import "../styles/api-pages.css";

export default function APIImport({ readOnly = false } = {}) {

  const [file, setFile] = useState(null);

  const [baseUrl, setBaseUrl] = useState(
    "http://127.0.0.1:8888"
  );

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [specifications, setSpecifications] = useState([]);
  const [listError, setListError] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteNotice, setDeleteNotice] = useState("");
  const deleteDialog = useRef(null);

  function requestDelete(spec) {
    if (readOnly || loading || deleteBusy) return;
    setPendingDelete(spec);
    setDeleteError("");
    setDeleteNotice("");
    deleteDialog.current?.showModal();
  }

  async function confirmDelete() {
    if (readOnly || !pendingDelete || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      const { data } = await api.delete(
        isDesktopOffline
          ? `/desktop-inventory/specifications/${encodeURIComponent(pendingDelete.id)}`
          : `/specifications/${encodeURIComponent(pendingDelete.id)}`
      );
      setSpecifications(previous => previous.filter(spec => spec.id !== pendingDelete.id));
      setDeleteNotice(`Specification removed with ${data.removed_endpoints} endpoint(s).`);
      deleteDialog.current?.close();
      await loadSpecifications();
    } catch (err) {
      setDeleteError(err.response?.data?.error || "Unable to delete specification.");
    } finally {
      setDeleteBusy(false);
    }
  }

  async function loadSpecifications() {

    try {
      const response = await api.get("/specifications");

      setSpecifications(response.data.specifications);
      setListError("");

    } catch {
      setListError("Unable to load imported specifications.");
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    api.get("/specifications", { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) {
          setSpecifications(response.data.specifications);
          setListError("");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setListError("Unable to load imported specifications.");
        }
      });

    return () => controller.abort();
  }, []);

  async function handleImport(event) {

    event.preventDefault();
    if (readOnly) return;

    setMessage("");
    setError("");

    if (!file) {
      setError("Please select an OpenAPI file.");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("File must be smaller than 2 MB.");
      return;
    }

    const formData = new FormData();

    formData.append("file", file);
    formData.append("base_url", baseUrl);

    setLoading(true);

    try {

      const response = await api.post(
        "/import",
        formData
      );

      setMessage(
        `${response.data.name} imported successfully. ` +
        `${response.data.endpoint_count} endpoints extracted.`
      );

      await loadSpecifications();

    } catch (err) {

      setError(
        err.response?.data?.error ||
        "Import failed. Check the backend connection."
      );

    } finally {

      setLoading(false);

    }
  }

  return (
    <div className="api-page">

      <div className="head">
        <div>
          <h1>API Import</h1>

          <p className="sub">
            Import and validate your API specification.
          </p>
        </div>
      </div>

      <section className="card">

        <h2>
          <i />
          Import API specification
        </h2>

        <form onSubmit={handleImport}>
          {readOnly && <p className="sub">Stored specifications — importing is available in the local laboratory.</p>}

          <label className="upload-zone">

            <UploadCloud size={48} />

            <strong>
              {file
                ? file.name
                : "Upload OpenAPI specification"}
            </strong>

            <span>
              {isDesktopOffline ? "JSON — Maximum 2 MB" : "JSON, YAML or YML — Maximum 2 MB"}
            </span>

            <input
              type="file"
              disabled={readOnly}
              accept={isDesktopOffline ? ".json" : ".json,.yaml,.yml"}
              onChange={(event) =>
                setFile(event.target.files[0] || null)
              }
            />

          </label>

          <div className="form-group">

            <label htmlFor="base-url">
              Target base URL
            </label>

            <input
              id="base-url"
              className="api-input"
              type="url"
              disabled={readOnly || isDesktopOffline}
              value={baseUrl}
              onChange={(event) =>
                setBaseUrl(event.target.value)
              }
              placeholder="http://127.0.0.1:8888"
              required
            />

          </div>

          <div className="scope-notice">

            <ShieldCheck size={19} />

            {isDesktopOffline ? "Metadata only — no target contacted. Import sanitized specifications." : "Authorized local API targets only"}

          </div>

          {error && (
            <div className="api-alert api-error" role="alert">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          {message && (
            <div className="api-alert api-success" role="status">
              <CheckCircle size={18} />
              {message}
            </div>
          )}

          <div className="form-actions">

            <button
              className="btn"
              type="submit"
              disabled={loading || readOnly}
            >
              <FileCode size={18} />

              {loading
                ? "Validating..."
                : isDesktopOffline ? "Import API metadata" : "Validate & Import API"}
            </button>

            {message && (
              <Link className="btn ghost" to="/endpoints">
                View endpoints
              </Link>
            )}

          </div>

        </form>

      </section>

      <section className="card api-section">

        <h2>
          <i />
          Imported specifications
        </h2>
        <button className="btn ghost" onClick={loadSpecifications} disabled={deleteBusy}>Refresh</button>
        {deleteNotice && <p className="api-alert api-success" role="status">{deleteNotice}</p>}

        {listError && (
          <p className="api-alert api-error">
            {listError}
          </p>
        )}

        <div className="tablewrap">

          <table>

            <thead>
              <tr>
                <th>API name</th>
                <th>Version</th>
                <th>Base URL</th>
                <th>Endpoints</th>
                <th>Imported at (UTC)</th>
                {!readOnly && <th>Action</th>}
              </tr>
            </thead>

            <tbody>

              {specifications.map((spec) => (

                <tr key={spec.id}>

                  <td>{spec.name}</td>
                  <td>{spec.version}</td>
                  <td>{spec.base_url}</td>
                  <td>{spec.endpoint_count}</td>
                  <td>{spec.created_at}</td>
                  {!readOnly && (
                    <td>
                      <button type="button" className="btn ghost" style={{color:"#b52d4d",borderColor:"#d79aa8"}}
                        disabled={loading || deleteBusy}
                        onClick={() => requestDelete(spec)}
                        aria-label={`Delete specification ${spec.name}`}>
                        <Trash2 size={16} /> Delete
                      </button>
                    </td>
                  )}

                </tr>

              ))}

              {!specifications.length && !listError && (

                <tr>
                  <td colSpan={!readOnly ? 6 : 5} className="empty-state">
                    No specifications imported yet.
                  </td>
                </tr>

              )}

            </tbody>

          </table>

        </div>

      </section>

      {!readOnly && (
        <dialog ref={deleteDialog} aria-labelledby="delete-specification-title"
          onCancel={event => { if (deleteBusy) event.preventDefault(); }}
          onClose={() => setPendingDelete(null)}
          style={{
            width:"min(460px, calc(100% - 32px))", margin:"auto", padding:24,
            border:"1px solid #c3dfe4", borderRadius:16, color:"var(--tx)",
            background:"#fff", boxShadow:"0 18px 60px rgba(21,50,67,.24)"
          }}>
          <h2 id="delete-specification-title" style={{marginBottom:12}}>Delete imported API?</h2>
          <p style={{marginBottom:12,overflowWrap:"anywhere"}}>
            Remove <strong>{pendingDelete?.name}</strong> and its {pendingDelete?.endpoint_count ?? 0} associated endpoint(s) from the imported API inventory?
          </p>
          <p className="sub">Saved reports, findings, identities and scan history will not be deleted. You can import the source file again.</p>
          {deleteError && <p className="api-alert api-error" role="alert">{deleteError}</p>}
          <div style={{display:"flex", justifyContent:"flex-end", gap:10, marginTop:20}}>
            <button type="button" className="btn ghost" disabled={deleteBusy} onClick={() => deleteDialog.current?.close()}>
              Cancel
            </button>
            <button type="button" className="btn" disabled={deleteBusy || !pendingDelete}
              style={{background:"#b52d4d", color:"#fff", borderColor:"#b52d4d"}} onClick={confirmDelete}>
              <Trash2 size={16}/> {deleteBusy ? "Deleting..." : "Delete API"}
            </button>
          </div>
        </dialog>
      )}

    </div>
  );
}
