import { useState } from "react";
import { municipalRequest } from "../../utils/gatewayMunicipal";
import { useNow } from "../../hooks/useNow";
import { formatCLP } from "../../utils/format";

export default function ReportsPanel({ token, user }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [inicio, setInicio] = useState("");
  const [fin, setFin] = useState("");
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(useNow());
  const today = ["year", "month", "day"].map((part) => parts.find((entry) => entry.type === part).value).join("-");

  async function generate(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const fechaInicio = fields.get("inicio");
    const fechaFin = fields.get("fin");
    setError("");
    setResult(null);
    if (fechaInicio > today || fechaFin > today) { setError("El reporte solo admite fechas hasta hoy."); return; }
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
      <div className="col-md"><label htmlFor="report-start" className="form-label">Desde</label><input id="report-start" name="inicio" className="form-control" type="date" max={fin || today} value={inicio} onChange={(event) => setInicio(event.target.value)} required /></div>
      <div className="col-md"><label htmlFor="report-end" className="form-label">Hasta</label><input id="report-end" name="fin" className="form-control" type="date" min={inicio || undefined} max={today} value={fin} onChange={(event) => setFin(event.target.value)} required /></div>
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
