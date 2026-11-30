import { useEffect, useRef, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import GatewayContactForm from "../components/GatewayContactForm";
import { municipalRequest } from "../utils/gatewayMunicipal";
import Dialog from "../components/Dialog";
import ImageUpload from "../components/ImageUpload";
import { useAuth } from "../context/AuthContext";
import { useNow } from "../hooks/useNow";
import { matchesQuery } from "../utils/filters.js";
import { benefitTypes, estados, solicitar, tipos } from "../utils/gatewaySolicitudes";

function NewRequest({ token, user, benefit, onCreated, onClose }) {
  const [type, setType] = useState(benefit ? "" : "CONTACTO");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ageDate = new Date(useNow());
  ageDate.setFullYear(ageDate.getFullYear() - 60);
  const eligible = user.fechaNac && new Date(user.fechaNac + "T00:00:00") <= ageDate;
  const requiresProof = benefitTypes.includes(type);

  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const file = data.get("archivo");
    setBusy(true);
    setError("");
    try {
      let adjunto;
      if (file?.size) {
        if (file.size > 2 * 1024 * 1024) throw new Error("El archivo puede pesar hasta 2 MB.");
        adjunto = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
          reader.readAsDataURL(file);
        });
      }
      onCreated(await solicitar(token, "", "POST", { tipo: type, mensaje: data.get("mensaje").trim(), adjunto }));
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <Dialog title="Nueva solicitud" onClose={onClose}>
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        {error && <p className="alert alert-danger" role="alert">{error}</p>}
        <label htmlFor="solicitud-tipo" className="form-label">Tipo de solicitud</label>
        <select id="solicitud-tipo" className="form-select mb-3" value={type} onChange={(event) => setType(event.target.value)} required>
          <option value="">Selecciona un tipo</option>
          {Object.entries(tipos).filter(([id]) => id !== "INCIDENTE" && !benefitTypes.includes(id)).map(([id, name]) =>
            <option key={id} value={id}>{name}</option>)}
          <optgroup label="Solicitar beneficio">
            {benefitTypes.filter((id) => id !== "TERCERA_EDAD" || eligible).map((id) =>
              <option key={id} value={id}>{tipos[id]}</option>)}
          </optgroup>
        </select>
        {type === "TERCERA_EDAD" && <p className="small text-success">El 20% de descuento se aplica después de la aprobación.</p>}
        <label htmlFor="solicitud-mensaje" className="form-label">Mensaje</label>
        <textarea id="solicitud-mensaje" name="mensaje" rows={4} className="form-control mb-3" maxLength={2000} required />
        <label htmlFor="solicitud-archivo" className="form-label">{requiresProof ? "Documento de respaldo" : "Adjunto (opcional)"}</label>
        <input id="solicitud-archivo" name="archivo" type="file" className="form-control"
          accept={type === "CONTACTO" ? "image/png,image/jpeg,image/webp" : "application/pdf,image/png,image/jpeg,image/webp"} required={requiresProof} />
        <p className="small text-muted mt-2">Hasta 2 MB.</p>
        <button type="submit" className="btn btn-primary" disabled={!type}>{busy ? "Enviando…" : "Enviar solicitud"}</button>
      </fieldset>
    </form>
  </Dialog>;
}

function TicketConversation({ detail, admin, onUpdate, onRevision, onRefresh }) {
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState("");
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const [closing, setClosing] = useState(false);
  const log = useRef(null);
  const messages = [
    { texto: detail.mensaje, adjunto: detail.adjunto, enviada: detail.creada, administrador: false },
    ...(detail.mensajes?.length ? detail.mensajes : detail.respuesta
      ? [{ texto: detail.respuesta, adjunto: detail.fotoRespuesta, administrador: true }] : []),
  ];
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages.length]);

  async function run(operation) {
    setBusy(true);
    setError("");
    try { await operation(); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <>
    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
      <p className="small fw-semibold mb-0">{estados[detail.estado]}{detail.descuento ? " · " + detail.descuento + "% de descuento" : ""}</p>
      <div className="d-flex align-items-center gap-2">
        {detail.cerrada && <span className="badge text-bg-secondary">Cerrada</span>}
        <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busy} onClick={() => run(onRefresh)}>Actualizar</button>
      </div>
    </div>
    <div ref={log} className="ticket-log d-flex flex-column gap-3 bg-light rounded p-3" role="log" aria-label="Conversación">
      {messages.map((entry, index) => <div key={index} className={"ticket-bubble rounded-3 px-3 py-2 " +
        (entry.administrador ? "align-self-start bg-white border" : "align-self-end bg-primary-subtle")}>
        <div className="small fw-semibold">{entry.administrador ? "Administración" : detail.nombre || "Vecino"}</div>
        <p className="ticket-text mb-1">{entry.texto}</p>
        {entry.adjunto && (entry.adjunto.startsWith("data:image/")
          ? <img src={entry.adjunto} alt="Imagen adjunta" className="ticket-image img-fluid rounded" />
          : <a href={entry.adjunto} download="documento-solicitud.pdf">Descargar documento PDF</a>)}
        {entry.enviada && <time className="d-block text-muted small" dateTime={entry.enviada}>{new Date(entry.enviada).toLocaleString("es-CL")}</time>}
      </div>)}
    </div>
    {error && <p className="alert alert-danger mt-2" role="alert">{error}</p>}
    {!detail.cerrada && (review ? <Revision detail={detail} draft={{ text, setText, photo, setPhoto, reading, setReading }}
      onBack={() => setReview(false)} onSave={async (body) => {
        await onRevision(body);
        setText("");
        setPhoto("");
        setReview(false);
      }} /> : <>
      <form className="mt-3" onSubmit={(event) => {
        event.preventDefault();
        if (!text.trim() || busy || reading) return;
        run(async () => { await onUpdate("/mensajes", "POST", { texto: text, adjunto: photo }); setText(""); setPhoto(""); });
      }}>
        <label htmlFor="ticket-texto" className="form-label">Responder</label>
        <textarea id="ticket-texto" rows={2} className="form-control mb-2" value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} required />
        {!detail.soporte && <ImageUpload label="Adjuntar foto (opcional)" value={photo} onChange={setPhoto} onBusyChange={setReading} />}
        <div className="d-flex align-items-center gap-2 flex-wrap mt-3">
          <button type="submit" className="btn btn-primary" disabled={busy || reading || !text.trim()}>Enviar mensaje</button>
          {admin && <button type="button" className="btn btn-outline-primary" onClick={() => { setClosing(false); setReview(true); }} disabled={busy || reading}>Gestionar estado</button>}
          <button type="button" className="btn btn-outline-secondary ms-sm-auto" onClick={() => setClosing(!closing)} aria-expanded={closing}>Cerrar solicitud</button>
        </div>
      </form>
      {closing && <div className="border rounded p-3 mt-3">
        <p className="mb-2">Al cerrar la solicitud, se desactiva el envío de mensajes.</p>
        <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => run(() => onUpdate("/cerrar", "PUT"))}>Confirmar cierre</button>
      </div>}
    </>)}
  </>;
}

function Revision({ detail, draft, onBack, onSave }) {
  const { text, setText, photo, setPhoto, reading, setReading } = draft;
  const benefit = benefitTypes.includes(detail.tipo);
  const [state, setState] = useState(detail.soporte && detail.estado === "PENDIENTE" ? "EN_REVISION" : detail.estado);
  const [discount, setDiscount] = useState(detail.descuento || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <form className="mt-3 border-top pt-3" onSubmit={async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (!text.trim() || reading || busy) return;
    setBusy(true);
    setError("");
    try {
      await onSave({ estado: state, mensaje: text, foto: photo, descuento: discount ? Number(discount) : null, cerrar: data.has("cerrar") });
    }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }}>
    <fieldset disabled={busy}>
      {error && <p className="text-danger" role="alert">{error}</p>}
      <label htmlFor="revision-estado" className="form-label">Estado</label>
      <select id="revision-estado" className="form-select mb-3" value={state} onChange={(event) => setState(event.target.value)}>
        {(detail.soporte ? ["EN_REVISION", "RESPONDIDA"] : benefit ? ["PENDIENTE", "EN_REVISION", "APROBADA", "RECHAZADA"] : ["PENDIENTE", "EN_REVISION", "RESPONDIDA"]).map((value) =>
          <option key={value} value={value}>{value === "RESPONDIDA" ? "Resuelta" : estados[value]}</option>)}
      </select>
      {state === "APROBADA" && (detail.tipo === "TERCERA_EDAD" ? <p>Descuento de tercera edad del 20%.</p>
        : <><label htmlFor="revision-descuento" className="form-label">Descuento (%)</label><input id="revision-descuento" type="number" min="1" max="40" className="form-control mb-3" value={discount} onChange={(event) => setDiscount(event.target.value)} required /></>)}
      <label htmlFor="revision-mensaje" className="form-label">Mensaje para el vecino</label>
      <textarea id="revision-mensaje" value={text} onChange={(event) => setText(event.target.value)} className="form-control mb-3" maxLength={detail.soporte ? 255 : 2000} required />
      {!detail.soporte && <ImageUpload label="Adjuntar foto (opcional)" value={photo} onChange={setPhoto} onBusyChange={setReading} />}
      {!detail.soporte && <label className="form-check my-3"><input className="form-check-input" type="checkbox" name="cerrar" /> Cerrar al guardar</label>}
      <button type="submit" className="btn btn-primary" disabled={reading || !text.trim()}>Guardar estado</button>
      <button type="button" className="btn btn-outline-secondary ms-2" disabled={reading} onClick={onBack}>Volver a responder</button>
    </fieldset>
  </form>;
}

function ticketView(ticket, mensajes) {
  return {
    id: ticket.idTicket, soporte: true, tipo: "INCIDENTE",
    idUsuario: ticket.idUsuario,
    nombre: "Vecino #" + ticket.idUsuario,
    creada: ticket.fechaCreacion,
    cerrada: ticket.estado === "RESUELTO",
    estado: { ABIERTO: "PENDIENTE", EN_PROCESO: "EN_REVISION", RESUELTO: "RESPONDIDA" }[ticket.estado],
    mensaje: ticket.tipoIncidente + " · Cancha #" + ticket.idCancha + " · " + ticket.descripcion,
    respuesta: ticket.comentariosAdmin,
    mensajes,
  };
}

const listKey = (item) => (item.soporte ? "soporte-" : "solicitud-") + item.id;

function requestDetail(token, admin, item, suffix = "", method = "GET", body) {
  if (!item.soporte) return solicitar(token, (admin ? "/admin/" : "/") + item.id + suffix, method, body);
  const path = "soporte/" + (admin ? "admin/" : "") + "tickets/" + item.id + suffix;
  return municipalRequest(token, path, { method, body: body ? { texto: body.texto } : undefined })
    .then(({ ticket, mensajes }) => ticketView(ticket, mensajes));
}

export function RequestList({ token, userId, userName, users = [], admin = false, created }) {
  const [items, setItems] = useState(null);
  const [selection, setSelection] = useState(null);
  const [record, setRecord] = useState(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      solicitar(token, admin ? "/admin" : ""),
      admin || userId ? municipalRequest(token, admin ? "soporte/tickets" : "soporte/tickets/usuario/" + userId) : Promise.resolve([]),
    ]).then(([requests, tickets]) => {
      if (!active) return;
      const support = tickets.status === "fulfilled" ? tickets.value.filter((ticket) => Number.isInteger(ticket.idTicket)).map((ticket) => ticketView(ticket)) : [];
      const cases = requests.status === "fulfilled" ? requests.value : [];
      setItems([...cases, ...support].sort((left, right) => (right.creada || "").localeCompare(left.creada || "")));
      const failures = [[requests, "Solicitudes"], [tickets, "Incidentes"]]
        .filter(([result]) => result.status === "rejected")
        .map(([result, label]) => label + " · " + result.reason.message);
      setError(failures.join(" "));
    });
    return () => { active = false; };
  }, [admin, token, created, userId, retry]);
  useEffect(() => {
    if (selection === null) return;
    let active = true;
    requestDetail(token, admin, selection).then((detail) => { if (active) setRecord({ selection, detail }); })
      .catch((failure) => { if (active) setRecord({ selection, error: failure.message }); });
    return () => { active = false; };
  }, [admin, selection, token]);
  const selected = record?.selection === selection ? record : null;
  const owner = (item) => item.soporte && admin ? users.find((account) => account.id === item.idUsuario) : undefined;
  const author = (item) => item.soporte
    ? (admin ? owner(item)?.nombre : item.idUsuario === userId ? userName : undefined) || item.nombre
    : item.nombre;
  const statusOptions = { ...estados, PENDIENTE: "Recibidas", CERRADA: "Cerradas" };
  const visible = items?.filter((item) => !admin || (
    (!status || (item.cerrada ? "CERRADA" : item.estado) === status) &&
    matchesQuery(query, [item.id, tipos[item.tipo], author(item), owner(item)?.correo ?? item.correo, item.mensaje])
  ));

  const sync = (updated) => setItems((previous) => previous?.map((item) => listKey(item) === listKey(updated) ? { ...item, ...updated } : item));

  return <>
    {error && <div className="alert alert-warning" role="alert">{error} <button type="button" className="btn btn-link p-0 ms-2" onClick={() => setRetry((value) => value + 1)}>Reintentar</button></div>}
    {!items && !error && <p role="status">Cargando solicitudes.</p>}
    {items?.length === 0 && !admin && <p className="text-muted">Todavía no hay solicitudes.</p>}
    {admin && <div className="row g-3 mb-3">
      <div className="col-md-8"><label htmlFor="solicitudes-buscar" className="form-label">Buscar por vecino, correo o contenido</label>
        <input id="solicitudes-buscar" className="form-control" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <div className="col-md-4"><label htmlFor="solicitudes-estado" className="form-label">Estado</label>
        <select id="solicitudes-estado" className="form-select" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Todos los estados</option>
          {Object.entries(statusOptions).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      {visible && <p className="small text-muted mb-0">{visible.length} solicitudes</p>}
      {visible?.length === 0 && <p className="text-muted">No hay solicitudes que coincidan con los filtros.</p>}
    </div>}
    <div className="list-group">
      {visible?.map((item) => <button type="button" className="list-group-item list-group-item-action d-flex align-items-center gap-2 flex-wrap justify-content-between py-2"
        key={listKey(item)} onClick={() => { setRecord(null); setSelection(item); }}>
        <span className="text-break">{tipos[item.tipo]} #{item.id}{admin ? " · " + author(item) : ""}</span>
        <span className="badge text-bg-light">{item.cerrada ? "Cerrada" : estados[item.estado]}</span>
      </button>)}
    </div>
    {selection !== null && <Dialog className="ticket-dialog" title={selected?.detail ? tipos[selected.detail.tipo] + " #" + selection.id : "Solicitud #" + selection.id}
      onClose={() => { setSelection(null); setRecord(null); }}>
      {!selected && <p role="status">Cargando conversación.</p>}
      {selected?.error && <p className="alert alert-danger" role="alert">{selected.error}</p>}
      {selected?.detail && <TicketConversation key={listKey(selection)} detail={{ ...selected.detail, nombre: author(selected.detail) }} admin={admin}
        onUpdate={async (path, method, body) => {
          const detail = await requestDetail(token, admin, selection, path, method, body);
          sync({ id: detail.id, soporte: detail.soporte, estado: detail.estado, cerrada: detail.cerrada });
          setRecord((current) => current?.selection === selection ? { selection, detail } : current);
        }}
        onRefresh={async () => {
          const detail = await requestDetail(token, admin, selection);
          sync({ id: detail.id, soporte: detail.soporte, estado: detail.estado, cerrada: detail.cerrada });
          setRecord((current) => current?.selection === selection ? { selection, detail } : current);
        }}
        onRevision={async (body) => {
          const updated = selection.soporte
            ? ticketView(await municipalRequest(token, "soporte/tickets/" + selection.id + "/resolver", {
              method: "PUT", body: { nuevoEstado: body.estado === "RESPONDIDA" ? "RESUELTO" : "EN_PROCESO", comentariosAdmin: body.mensaje },
            }))
            : await solicitar(token, "/admin/" + selection.id, "PUT", body);
          sync(updated);
          const detail = await requestDetail(token, admin, selection);
          setRecord((current) => current?.selection === selection ? { selection, detail } : current);
        }} />}
    </Dialog>}
  </>;
}

export default function Solicitudes() {
  const { user, token, usesBackend } = useAuth();
  const [params, setParams] = useSearchParams();
  const [created, setCreated] = useState(null);
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "encargado") return <Navigate to="/admin" replace />;
  const form = params.get("nueva");
  const close = () => setParams({}, { replace: true });
  return <main className="container py-5">
    <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
      <h1 className="h3 fw-bold mb-0">Mis solicitudes</h1>
      {usesBackend && <div className="d-flex flex-wrap gap-2"><button type="button" className="btn btn-outline-primary" onClick={() => setParams({ nueva: "incidente" })}>Reportar incidente</button><button type="button" className="btn btn-primary" onClick={() => setParams({ nueva: "consulta" })}>Nueva solicitud</button></div>}
    </div>
    {created && <p className="alert alert-success" role="status">{typeof created === "number" ? "Solicitud #" + created : "Ticket de " + created} enviado.</p>}
    {usesBackend ? <RequestList token={token} userId={user.id} userName={user.nombre} created={created} /> : <p className="text-muted">El seguimiento de solicitudes está disponible con el servicio municipal conectado.</p>}
    {usesBackend && form === "incidente" && <Dialog title="Nuevo ticket de soporte" onClose={close}>
      <GatewayContactForm user={user} token={token} embedded onCreated={(id) => { setCreated("incidente #" + id); close(); }} />
    </Dialog>}
    {usesBackend && form && form !== "incidente" && <NewRequest token={token} user={user} benefit={form === "beneficio"} onClose={close}
      onCreated={(item) => { setCreated(item.id); close(); }} />}
  </main>;
}
