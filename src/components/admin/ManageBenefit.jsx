import { useEffect, useState } from "react";
import Dialog from "../Dialog";
import { benefitTypes, solicitar, tipos } from "../../utils/gatewaySolicitudes";

export default function ManageBenefit({ account, token, onClose }) {
  const [benefits, setBenefits] = useState(null);
  const [type, setType] = useState("");
  const [percent, setPercent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revoke, setRevoke] = useState("");
  const path = "/admin/usuarios/" + account.id + "/beneficios";
  const senior = type === "TERCERA_EDAD";

  useEffect(() => {
    let active = true;
    solicitar(token, path).then((items) => { if (active) setBenefits(items); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [token, path]);

  async function save(method, selected, body) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      setBenefits(await solicitar(token, path + "/" + selected, method, body));
      setRevoke("");
      setNotice(method === "DELETE" ? "Beneficio revocado." : "Beneficio guardado.");
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <Dialog title={"Beneficios de " + [account.nombre, account.apellidos].filter(Boolean).join(" ")} onClose={() => { if (!busy) onClose(); }}>
    <p className="text-muted">{account.correo}</p>
    {error && <p className="alert alert-warning" role="alert">{error}</p>}
    {notice && <p className="alert alert-success" role="status">{notice}</p>}
    {!benefits && !error && <p role="status">Cargando beneficios.</p>}
    {benefits && <>
      {benefits.length === 0 ? <p>Esta cuenta no tiene beneficios activos.</p>
        : <ul className="list-group mb-3">{benefits.map(({ tipo, porcentaje }) => <li key={tipo + porcentaje} className="list-group-item d-flex align-items-center justify-content-between gap-2">
          <span>{tipos[tipo]} <strong>{porcentaje}%</strong></span>
          <button type="button" className="btn btn-sm btn-outline-danger" disabled={busy} onClick={() => setRevoke(tipo)}>Revocar</button>
        </li>)}</ul>}
      {revoke && <div className="alert alert-warning">
        <p>¿Revocar el beneficio de {tipos[revoke]}?</p>
        <button type="button" className="btn btn-sm btn-danger me-2" disabled={busy} onClick={() => save("DELETE", revoke)}>Confirmar</button>
        <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busy} onClick={() => setRevoke("")}>Volver</button>
      </div>}
      <form onSubmit={(event) => { event.preventDefault(); save("PUT", type, { porcentaje: senior ? 20 : Number(percent) }); }}>
        <fieldset disabled={busy || Boolean(revoke)}>
          <label htmlFor="benefit-type" className="form-label">Tipo de beneficio</label>
          <select id="benefit-type" className="form-select mb-3" value={type} required onChange={(event) => {
            const selected = event.target.value;
            setType(selected);
            setPercent(benefits.find((item) => item.tipo === selected)?.porcentaje ?? "");
          }}>
            <option value="">Selecciona un beneficio</option>
            {benefitTypes.map((value) => <option key={value} value={value}>{tipos[value]}</option>)}
          </select>
          {senior ? <p>20% para personas de 60 años o más, según la fecha de nacimiento registrada.</p> : <>
            <label htmlFor="benefit-percent" className="form-label">Descuento (%)</label>
            <input id="benefit-percent" className="form-control mb-3" type="number" min="1" max="40" value={percent} onChange={(event) => setPercent(event.target.value)} required />
          </>}
          <button type="submit" className="btn btn-primary">Guardar beneficio</button>
        </fieldset>
      </form>
    </>}
  </Dialog>;
}
