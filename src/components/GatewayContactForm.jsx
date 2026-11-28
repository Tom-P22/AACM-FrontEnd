import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listActiveCourts } from "../utils/gatewayCanchas";

export default function GatewayContactForm({ user, token, onCreated, embedded = false }) {
  const [catalog, setCatalog] = useState({ loading: true, courts: [], error: "" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!token) return;
    const request = new AbortController();
    listActiveCourts(request.signal)
      .then((courts) => {
        if (!request.signal.aborted) setCatalog({ loading: false, courts, error: "" });
      })
      .catch((error) => {
        if (!request.signal.aborted) setCatalog({ loading: false, courts: [], error: error.message });
      });
    return () => request.abort();
  }, [attempt, token]);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const descripcion = values.get("descripcion").trim();
    if (descripcion.length < 10) {
      setResult({ error: "Escribe al menos 10 caracteres para describir el problema." });
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch("/api/v1/soporte/tickets", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          idUsuario: user.id,
          idCancha: Number(values.get("cancha")),
          tipoIncidente: values.get("tipo"),
          descripcion,
        }),
      });
      if (!response.ok) {
        throw new Error(response.status === 401
          ? "Tu sesión venció. Vuelve a iniciar sesión."
          : "No se pudo registrar el incidente. Revisa los datos e intenta nuevamente.");
      }
      const ticket = await response.json();
      setResult({ id: ticket.idTicket });
      onCreated?.(ticket.idTicket);
      form.reset();
    } catch (error) {
      setResult({ error: error.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={embedded ? "" : "container py-5"}>
      <div className={embedded ? "" : "card shadow-sm p-4 mx-auto"} style={embedded ? undefined : { maxWidth: "600px" }}>
        {!embedded && <h1 className="h4 fw-bold">Reportar incidente</h1>}
        {!user ? <p className="mb-0"><Link to="/login">Inicia sesión</Link> para reportar un incidente en una cancha.</p> : <>
          {result && <div className={`alert ${result.error ? "alert-danger" : "alert-success"}`} role="status">
            {result.error || `Incidente registrado. Número de ticket ${result.id}.`}
          </div>}
          {catalog.loading && <p role="status">Cargando canchas.</p>}
          {catalog.error && <p className="alert alert-warning" role="alert">{catalog.error} <button type="button" className="btn btn-link" onClick={() => setAttempt((previous) => previous + 1)}>Reintentar</button></p>}
          {!catalog.loading && !catalog.error && !catalog.courts.length && <p className="text-muted">No hay canchas en el catálogo.</p>}
          <form onSubmit={submit}>
            <fieldset disabled={busy || !catalog.courts.length}>
              <label htmlFor="soporte-cancha" className="form-label fw-semibold">Cancha</label>
              <select id="soporte-cancha" name="cancha" className="form-select mb-3" defaultValue="" required>
                <option value="">Selecciona una cancha</option>
                {catalog.courts.map((court) => <option key={court.idCancha} value={court.idCancha}>{court.nombre}</option>)}
              </select>
              <label htmlFor="soporte-tipo" className="form-label fw-semibold">Tipo de incidente</label>
              <select id="soporte-tipo" name="tipo" className="form-select mb-3" required>
                <option value="INFRAESTRUCTURA">Infraestructura</option>
                <option value="ILUMINACION">Iluminación</option>
                <option value="REEMBOLSO">Reembolso</option>
              </select>
              <label htmlFor="soporte-descripcion" className="form-label fw-semibold">Descripción</label>
              <textarea id="soporte-descripcion" name="descripcion" className="form-control mb-3" rows={4} minLength={10} maxLength={500} required />
              <button className="btn btn-primary w-100" type="submit">{busy ? "Enviando…" : "Enviar incidente"}</button>
            </fieldset>
          </form>
        </>}
      </div>
    </div>
  );
}
