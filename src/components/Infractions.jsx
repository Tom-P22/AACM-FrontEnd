import { useEffect, useState } from "react";
import { municipalRequest } from "../utils/gatewayMunicipal";

const categories = { ROBO: "Robo", DANOS: "Daños", CONDUCTA: "Conducta indebida", OTRA: "Otra" };

export function ProfileInfractions({ token }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const request = new AbortController();
    municipalRequest(token, "restricciones/infracciones/propias", { signal: request.signal })
      .then((data) => { if (!request.signal.aborted) setItems(data.filter((entry) => entry.activa)); })
      .catch(() => { if (!request.signal.aborted) setError(true); });
    return () => request.abort();
  }, [token]);
  if (error) return <p className="small text-muted">No se pudieron consultar tus infracciones.</p>;
  if (!items?.length) return null;
  return <section className={"alert text-start " + (items.length >= 3 ? "alert-danger" : "alert-warning")}>
    <h2 className="h6">{items.length >= 3 ? "Arriendo suspendido" : "Infracciones vigentes"}</h2>
    <p className="mb-1">{items.length >= 3 ? items.length + " infracciones vigentes." : items.length + " de 3 infracciones antes del bloqueo."}</p>
    <ul className="small mb-0">{items.map((item) => <li className="text-break" key={item.id}>{categories[item.categoria]} · {item.motivo}</li>)}</ul>
  </section>;
}

export function InfractionsPanel({ token, users }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    municipalRequest(token, "restricciones/infracciones", { signal: request.signal })
      .then((data) => { if (!request.signal.aborted) setItems(data); })
      .catch((failure) => { if (!request.signal.aborted) setError(failure.message); });
    return () => request.abort();
  }, [revision, token]);

  async function write(path, method, body) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      await municipalRequest(token, path, { method, body });
      setRevision((value) => value + 1);
      return true;
    } catch (failure) { setError(failure.message); return false; }
    finally { setBusy(false); }
  }

  const grouped = new Map();
  items?.forEach((item) => {
    if (!grouped.has(item.idUsuario)) grouped.set(item.idUsuario, []);
    grouped.get(item.idUsuario).push(item);
  });

  return <section className="card p-4">
    <h2 className="h4">Usuarios infractores</h2>
    <p className="text-muted">Tres infracciones vigentes suspenden el arriendo. Levantar una infracción conserva su registro.</p>
    {error && <p className="alert alert-warning" role="alert">{error}</p>}
    <form className="border-bottom pb-3 mb-3" onSubmit={async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const fields = new FormData(form);
      if (await write("restricciones/infracciones", "POST", {
        idUsuario: Number(fields.get("usuario")), categoria: fields.get("categoria"), motivo: fields.get("motivo").trim(),
      })) form.reset();
    }}>
      <fieldset className="row g-2 align-items-end" disabled={busy}>
        <label className="form-label col-md-4">Usuario
          <select className="form-select" name="usuario" required><option value="">Selecciona una cuenta</option>
            {users.map((account) => <option key={account.id} value={account.id}>{account.nombre} · {account.correo}</option>)}</select>
        </label>
        <label className="form-label col-md-3">Tipo de infracción
          <select className="form-select" name="categoria">{Object.entries(categories).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        </label>
        <label className="form-label col-md-5">Motivo
          <input className="form-control" name="motivo" maxLength={255} required />
        </label>
        <div><button className="btn btn-primary" disabled={!users.length}>Registrar infracción</button></div>
      </fieldset>
    </form>
    {!items && !error && <p role="status">Cargando infracciones.</p>}
    {items?.length === 0 && <p className="text-muted">Aún no hay infracciones registradas.</p>}
    {[...grouped].map(([id, records]) => {
      const active = records.filter((item) => item.activa).length;
      return <section key={id} className="border-bottom mb-3 pb-2">
        <h3 className="h6">{users.find((user) => user.id === id)?.nombre || "Usuario #" + id}
          <span className={"badge ms-2 " + (active >= 3 ? "text-bg-danger" : "text-bg-light")}>{active >= 3 ? "Suspendido · " : ""}{active} vigentes</span>
        </h3>
        <ul className="list-group list-group-flush">{records.map((item) => <li key={item.id} className="list-group-item d-flex align-items-center justify-content-between gap-2 flex-wrap">
          <span className="text-break">{categories[item.categoria]} · {item.motivo}</span>
          {item.activa ? <button type="button" className="btn btn-outline-secondary btn-sm" disabled={busy}
            onClick={() => write("restricciones/infracciones/" + item.id + "/levantar", "PUT")}>Levantar infracción</button> : <span className="small text-muted">Levantada</span>}
        </li>)}</ul>
      </section>;
    })}
  </section>;
}
