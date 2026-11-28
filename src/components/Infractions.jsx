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
    {items?.length > 0 && <div className="table-responsive">
      <table className="table table-hover align-middle mb-0">
        <thead className="table-light"><tr>
          <th scope="col">Usuario</th><th scope="col">Infracción</th>
          <th scope="col">Estado</th><th scope="col">Acción</th>
        </tr></thead>
        {[...grouped].map(([id, records]) => {
          const active = records.filter((item) => item.activa).length;
          const account = users.find((user) => Number(user.id) === Number(id));
          return <tbody key={id}>{records.map((item, index) => <tr key={item.id}>
            {index === 0 && <th scope="rowgroup" rowSpan={records.length}>
              <span className="d-block"><i className="fa-solid fa-circle-user text-primary me-2" aria-hidden="true" />{account ? [account.nombre, account.apellidos].filter(Boolean).join(" ") : "Usuario #" + id}</span>
              <span className={"badge mt-2 " + (active >= 3 ? "text-bg-danger" : "text-bg-light")}>
                {active >= 3 && <><i className="fa-solid fa-ban me-1" aria-hidden="true" />Arriendo suspendido · </>}{active} {active === 1 ? "vigente" : "vigentes"}
              </span>
            </th>}
            <td className="text-break">
              <strong><i className="fa-solid fa-triangle-exclamation me-2" aria-hidden="true" />{categories[item.categoria] || item.categoria}</strong>
              <div className="text-muted">{item.motivo}</div>
            </td>
            <td><span className={"badge " + (item.activa ? "text-bg-warning" : "text-bg-light")}>{item.activa ? "Vigente" : "Levantada"}</span></td>
            <td>{item.activa && <button type="button" className="btn btn-outline-secondary btn-sm" disabled={busy}
              onClick={() => write("restricciones/infracciones/" + item.id + "/levantar", "PUT")}>Levantar infracción</button>}</td>
          </tr>)}</tbody>;
        })}
      </table>
    </div>}
  </section>;
}
