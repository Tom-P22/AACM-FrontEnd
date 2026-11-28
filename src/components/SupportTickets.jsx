import { useEffect, useState } from "react";
import { municipalRequest } from "../utils/gatewayMunicipal";

const statusLabels = { ABIERTO: "Abierto", EN_PROCESO: "En proceso", RESUELTO: "Resuelto" };

function TicketUpdate({ ticket, token, onUpdate }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const updated = await municipalRequest(token, "soporte/tickets/" + ticket.idTicket + "/resolver", {
        method: "PUT", body: { nuevoEstado: data.get("estado"), comentariosAdmin: data.get("respuesta").trim() },
      });
      onUpdate(updated);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return <form className="mt-3" onSubmit={save}>
    <fieldset disabled={busy}>
      <label className="form-label d-block">Estado
        <select className="form-select" name="estado" defaultValue={ticket.estado === "RESUELTO" ? "RESUELTO" : "EN_PROCESO"}>
          <option value="EN_PROCESO">En proceso</option><option value="RESUELTO">Resuelto</option>
        </select>
      </label>
      <label className="form-label d-block">Respuesta
        <textarea name="respuesta" className="form-control" defaultValue={ticket.comentariosAdmin} maxLength={255} required />
      </label>
      <button className="btn btn-primary btn-sm">Guardar estado</button>
    </fieldset>
    {error && <p className="text-danger mt-2" role="alert">{error}</p>}
  </form>;
}

export default function SupportTickets({ token, userId, admin = false, revision }) {
  const [tickets, setTickets] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);
  useEffect(() => {
    const request = new AbortController();
    const path = "soporte/tickets" + (admin ? "" : "/usuario/" + userId);
    municipalRequest(token, path, { signal: request.signal })
      .then((data) => { if (!request.signal.aborted) { setTickets(data); setError(""); } })
      .catch((failure) => { if (!request.signal.aborted) setError(failure.message); });
    return () => request.abort();
  }, [admin, token, userId, revision]);

  return <section className="mt-3">
    <h2 className="h4">{admin ? "Incidentes de canchas" : "Mis incidentes"}</h2>
    {error && <p className="alert alert-warning" role="alert">{error}</p>}
    {!tickets && !error && <p role="status">Cargando incidentes.</p>}
    {tickets?.length === 0 && <p className="text-muted">Todavía no hay incidentes.</p>}
    {tickets?.map((ticket) => <article className="card p-3 mb-2" key={ticket.idTicket}>
      <h3 className="h6">Ticket #{ticket.idTicket} · Cancha {ticket.idCancha}</h3>
      <p className="small mb-1">{statusLabels[ticket.estado] || ticket.estado} · {ticket.tipoIncidente}</p>
      <p className="text-break mb-1">{ticket.descripcion}</p>
      {ticket.comentariosAdmin && <p className="text-break mb-1"><strong>Administración</strong> · {ticket.comentariosAdmin}</p>}
      {admin && (open === ticket.idTicket
        ? <TicketUpdate ticket={ticket} token={token} onUpdate={(item) => {
          setTickets((previous) => previous.map((entry) => entry.idTicket === item.idTicket ? item : entry));
          setOpen(null);
        }} />
        : <button className="btn btn-outline-primary btn-sm align-self-start mt-2" onClick={() => setOpen(ticket.idTicket)}>Gestionar ticket</button>)}
    </article>)}
  </section>;
}
