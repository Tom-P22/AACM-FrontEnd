import { useState } from "react";
import { municipalRequest } from "../../utils/gatewayMunicipal";
import { formatCLP } from "../../utils/format";

export default function ReportsPanel({ token, user }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function generate(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const fechaInicio = fields.get("inicio");
    const fechaFin = fields.get("fin");
    setError("");
    setResult(null);
    if (fechaInicio > fechaFin) { setError("La fecha de inicio debe ser anterior o igual a la fecha final."); return; }
    setBusy(true);
    try {
      setResult(await municipalRequest(token, "reportes/generar", {
        method: "POST", body: { tipoReporte: "CONSOLIDADO", fechaInicio, fechaFin, generadoPor: user.correo },
      }));
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <section className="card p-4">
    <h2 className="h4">Reportes</h2>
    <form className="row g-3 align-items-end" onSubmit={generate}>
      <div className="col-md"><label htmlFor="report-start" className="form-label">Desde</label><input id="report-start" name="inicio" className="form-control" type="date" required /></div>
      <div className="col-md"><label htmlFor="report-end" className="form-label">Hasta</label><input id="report-end" name="fin" className="form-control" type="date" required /></div>
      <div className="col-md-auto"><button className="btn btn-primary" disabled={busy}>{busy ? "Generando…" : "Generar reporte"}</button></div>
    </form>
    {error && <p className="alert alert-warning mt-3" role="alert">{error}</p>}
    {result && <div className="mt-4" role="status">
      <h3 className="h5">Reporte #{result.idReporte}</h3>
      <dl className="row mb-0">
        <div className="col-md"><dt>Recaudación</dt><dd>{formatCLP(result.totalRecaudado)}</dd></div>
        <div className="col-md"><dt>Reservas</dt><dd>{result.totalReservas}</dd></div>
        <div className="col-md"><dt>Cancha más reservada</dt><dd>{result.canchaEstrella}</dd></div>
      </dl>
    </div>}
  </section>;
}
