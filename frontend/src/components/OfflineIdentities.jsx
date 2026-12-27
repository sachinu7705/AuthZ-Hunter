import { useState } from "react";
import {
  Users, UserPlus, Pencil, Trash2, Search, RefreshCw, ShieldCheck,
  KeyRound, CheckCircle2, X,
} from "lucide-react";

const ROLES = ["user", "administrator", "support", "viewer"];
const EMPTY = { name: "", role: "user", notes: "" };

function normalizeIdentity(form) {
  const name = form.name.trim();
  const role = form.role.trim();
  const notes = form.notes.trim();
  if (!name || name.length > 80) throw new Error("Enter an identity name of 1–80 characters.");
  if (!role || role.length > 40) throw new Error("Enter a role label of 1–40 characters.");
  if (notes.length > 240) throw new Error("Notes must be 240 characters or fewer.");
  return { name, role, notes };
}

export default function OfflineIdentities({ identities, onIdentitiesChange }) {
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const roles = [...new Set(identities.map(identity => identity.role))].sort();
  const search = query.trim().toLowerCase();
  const rows = identities.filter(identity =>
    (roleFilter === "all" || identity.role === roleFilter) &&
    (!search || `${identity.name} ${identity.role} ${identity.notes || ""}`.toLowerCase().includes(search))
  );
  const deleteTarget = identities.find(identity => identity.id === deleting);

  function openForm(identity) {
    setEditing(identity?.id || null);
    setForm(identity ? { name: identity.name, role: identity.role, notes: identity.notes || "" } : { ...EMPTY });
    setShowForm(true);
    setDeleting(null);
    setError("");
    setMessage("");
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm({ ...EMPTY });
    setError("");
  }

  function changeField(event) {
    const { name, value } = event.target;
    setForm(previous => ({ ...previous, [name]: value }));
  }

  function save(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const record = normalizeIdentity(form);
      const duplicate = identities.some(identity =>
        identity.id !== editing && identity.name.toLowerCase() === record.name.toLowerCase()
      );
      if (duplicate) throw new Error("An identity with this name already exists.");

      const now = new Date().toISOString();
      if (editing) {
        onIdentitiesChange(previous => previous.map(identity =>
          identity.id === editing ? { ...identity, ...record, updatedAt: now } : identity
        ));
        setMessage("Identity metadata updated.");
      } else {
        const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        onIdentitiesChange(previous => [...previous, {
          id, ...record, createdAt: now, updatedAt: now,
        }]);
        setMessage("Identity metadata added.");
      }
      setRoleFilter("all");
      setQuery("");
      closeForm();
    } catch (err) {
      setError(err.message || "Unable to save identity metadata.");
    }
  }

  function confirmDelete() {
    if (!deleting) return;
    onIdentitiesChange(previous => previous.filter(identity => identity.id !== deleting));
    setDeleting(null);
    setRoleFilter("all");
    setMessage("Identity removed from this session.");
    setError("");
  }

  const metrics = [
    ["Total identities", identities.length, Users],
    ["Unique role labels", roles.length, KeyRound],
    ["Matching identities", rows.length, Search],
  ];

  return (
    <div className="offline-identities">
      <style>{`
        .offline-identities {color:#153243;}
        .offline-identities .oi-notice {display:flex;align-items:center;gap:9px;padding:12px 15px;background:#e9f7fa;color:#376878;border:1px solid #bcdde5;border-radius:11px;margin:0 0 18px;font-size:13px;}
        .offline-identities .oi-metrics {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:18px;}
        .offline-identities .oi-metric {padding:18px;min-width:0;}
        .offline-identities .oi-metric span {display:flex;align-items:center;justify-content:space-between;gap:7px;font-size:13px;color:#557383;}
        .offline-identities .oi-metric strong {display:block;font-size:32px;margin-top:10px;}
        .offline-identities .oi-card {padding:19px;min-width:0;margin-bottom:18px;}
        .offline-identities .oi-card h2 {display:flex;align-items:center;gap:8px;margin:0 0 15px;font-size:15px;}
        .offline-identities .oi-card h2 svg {color:#087f98;}
        .offline-identities .oi-toolbar,.offline-identities .oi-actions {display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
        .offline-identities .oi-toolbar {justify-content:space-between;margin-bottom:14px;}
        .offline-identities .oi-toolbar h2 {margin:0;}
        .offline-identities .oi-actions {margin-top:14px;}
        .offline-identities .oi-search {display:flex;align-items:center;gap:8px;flex:1;min-width:190px;}
        .offline-identities .oi-search input {width:100%;min-width:0;}
        .offline-identities .oi-control {min-height:40px;border:1px solid #c0dfe7;border-radius:9px;padding:9px 11px;background:#fafdfd;color:#153243;font:inherit;box-sizing:border-box;}
        .offline-identities .oi-fields {display:grid;grid-template-columns:1fr 1fr;gap:14px;}
        .offline-identities .oi-field {display:grid;gap:6px;}
        .offline-identities .oi-field label {font-size:13px;font-weight:600;}
        .offline-identities .oi-field input,.offline-identities .oi-field textarea {width:100%;}
        .offline-identities .oi-full {grid-column:1/-1;}
        .offline-identities .oi-field small {color:#557383;font-size:12px;}
        .offline-identities .oi-scroll {overflow-x:auto;}
        .offline-identities .oi-table {width:100%;border-collapse:collapse;text-align:left;font-size:13px;}
        .offline-identities .oi-table th,.offline-identities .oi-table td {padding:12px 9px;border-bottom:1px solid #d8e9ef;vertical-align:middle;}
        .offline-identities .oi-table th {background:#f0f8fa;color:#557383;}
        .offline-identities .oi-table td {overflow-wrap:anywhere;}
        .offline-identities .oi-name {display:flex;align-items:center;gap:10px;font-weight:600;}
        .offline-identities .oi-avatar {display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#d5eff4;color:#087f98;flex-shrink:0;}
        .offline-identities .oi-role {display:inline-block;padding:5px 9px;border-radius:7px;background:#e9f7fa;color:#087f98;font-size:12px;}
        .offline-identities .oi-row-actions {display:flex;gap:6px;align-items:center;flex-wrap:wrap;}
        .offline-identities .oi-message {padding:12px;border-radius:9px;background:#e6f8ef;color:#087e60;margin-bottom:14px;display:flex;align-items:center;gap:8px;}
        .offline-identities .oi-error {padding:12px;border-radius:9px;background:#fdebf1;color:#ad3557;margin-top:12px;}
        .offline-identities .oi-confirm {border:1px solid #e8c5cc;background:#fff4f6;border-radius:12px;padding:16px;margin:0 0 18px;}
        .offline-identities .oi-confirm h2 {font-size:16px;margin:0 0 8px;}
        .offline-identities .oi-delete {background:#b73b5b;color:white;border-color:#b73b5b;}
        .offline-identities .oi-empty {padding:24px 8px;text-align:center;color:#557383;}
        @media(max-width:760px){.offline-identities .oi-metrics,.offline-identities .oi-fields{grid-template-columns:1fr;}}
      `}</style>

      <div className="head">
        <div><h1>Identities</h1><p className="sub">Manage offline identity names and role labels</p></div>
        <button type="button" className="btn" onClick={() => openForm(null)}><UserPlus size={18} /> Add identity</button>
      </div>
      <div className="oi-notice"><ShieldCheck size={19} /> Offline metadata only. Role labels do not grant permissions; no credentials or authentication requests are used.</div>

      <div className="oi-metrics">
        {metrics.map(([label,value,Icon]) => <div className="card oi-metric" key={label}><span>{label}<Icon size={18}/></span><strong>{value}</strong></div>)}
      </div>
      {message && <div role="status" className="oi-message"><CheckCircle2 size={17}/>{message}</div>}

      {showForm && <section className="card oi-card">
        <div className="oi-toolbar">
          <h2><Users size={18}/>{editing ? "Edit identity" : "Register offline identity"}</h2>
          <button type="button" className="btn ghost" aria-label="Close form" onClick={closeForm}><X size={16}/></button>
        </div>
        <form onSubmit={save}>
          <div className="oi-fields">
            <div className="oi-field"><label htmlFor="oi-name">Identity name</label><input id="oi-name" name="name" className="oi-control" value={form.name} onChange={changeField} placeholder="Demo User A" maxLength={80} required/></div>
            <div className="oi-field"><label htmlFor="oi-role">Role label</label><input id="oi-role" name="role" className="oi-control" list="oi-roles" value={form.role} onChange={changeField} maxLength={40} required/><datalist id="oi-roles">{ROLES.map(role => <option key={role} value={role}/>)}</datalist><small>Informational label only.</small></div>
            <div className="oi-field oi-full"><label htmlFor="oi-notes">Notes (optional)</label><textarea id="oi-notes" name="notes" className="oi-control" value={form.notes} onChange={changeField} placeholder="Non-sensitive description" rows={3} maxLength={240}/><small>Do not enter passwords, tokens, email addresses or personal information.</small></div>
          </div>
          {error && <div className="oi-error" role="alert">{error}</div>}
          <div className="oi-actions"><button type="submit" className="btn"><CheckCircle2 size={16}/>{editing ? "Save changes" : "Add identity"}</button><button type="button" className="btn ghost" onClick={closeForm}>Cancel</button></div>
        </form>
      </section>}

      {deleteTarget && <section className="oi-confirm" role="alert">
        <h2>Remove identity?</h2>
        <p>Remove {deleteTarget.name} from the offline inventory? No private account or database record will be changed.</p>
        <div className="oi-actions">
          <button type="button" className="btn ghost" onClick={() => setDeleting(null)}>Cancel</button>
          <button type="button" className="btn oi-delete" onClick={confirmDelete}><Trash2 size={16}/>Remove identity</button>
        </div>
      </section>}

      <section className="card oi-card">
        <div className="oi-toolbar">
          <h2><Users size={18}/>Registered offline identities</h2>
          <button type="button" className="btn ghost" onClick={() => {setQuery("");setRoleFilter("all");}}><RefreshCw size={16}/>Reset filters</button>
        </div>
        <div className="oi-toolbar">
          <div className="oi-search"><Search size={18}/><input className="oi-control" aria-label="Search identities" placeholder="Search names or roles…" value={query} onChange={event => setQuery(event.target.value)}/></div>
          <select className="oi-control" aria-label="Filter identities by role" value={roleFilter} onChange={event => setRoleFilter(event.target.value)}>
            <option value="all">All roles</option>{roles.map(role => <option key={role} value={role}>{role}</option>)}
          </select>
        </div>

        <div className="oi-scroll"><table className="oi-table">
          <thead><tr><th>Identity</th><th>Role</th><th>Authentication</th><th>Notes</th><th>Actions</th></tr></thead>
          <tbody>{rows.map(identity => <tr key={identity.id}>
            <td><div className="oi-name"><span className="oi-avatar"><Users size={17}/></span>{identity.name}</div></td>
            <td><span className="oi-role">{identity.role}</span></td>
            <td>Not connected</td><td>{identity.notes || "—"}</td>
            <td><div className="oi-row-actions">
              <button type="button" className="btn ghost" aria-label={`Edit ${identity.name}`} onClick={() => openForm(identity)}><Pencil size={15}/>Edit</button>
              <button type="button" className="btn ghost" aria-label={`Remove ${identity.name}`} onClick={() => {closeForm();setDeleting(identity.id);setMessage("");}}><Trash2 size={15}/>Delete</button>
            </div></td>
          </tr>)}</tbody>
        </table></div>
        {!rows.length && <div className="oi-empty">{identities.length ? "No matching identities." : "No identities registered in this offline session."}</div>}
      </section>
      <p className="sub">Records remain in this application session until reload or closing the desktop. They are not synced to the local laboratory database.</p>
    </div>
  );
}
