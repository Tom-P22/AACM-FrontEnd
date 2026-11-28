import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import Dialog from "../components/Dialog";
import ImageUpload from "../components/ImageUpload";
import { useAuth } from "../context/AuthContext";
import { estados, solicitar, tipos } from "../utils/gatewaySolicitudes";

export function BenefitForm({ token, eligible }) {
  const [tipo, setTipo] = useState("");
  const [archivo, setArchivo] = useState(null);
  const [mensaje, setMensaje] = useState("");
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy || !archivo || !tipo) return;
    setBusy(true);
    try {
      const adjunto = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
        reader.readAsDataURL(archivo);
      });
      await solicitar(token, "", "POST", { tipo, mensaje, adjunto });
      event.target.reset();
      setTipo(""); setArchivo(null); setMensaje("");
      setStatus({ ok: true, text: "Solicitud enviada para revisión." });
    } catch (error) { setStatus({ ok: false, text: error.message }); }
    finally { setBusy(false); }
  }

  return <section className="card border-0 shadow-sm p-4 mt-4">
    <h2 className="h5 fw-bold">Solicitar beneficio</h2>
    {eligible && <p className="small text-success">Puedes solicitar el beneficio de tercera edad del 20%. Se aplica después de la aprobación.</p>}
    {status && <p role="status" className={status.ok ? "text-success" : "text-danger"}>{status.text}</p>}
    <form onSubmit={submit}>
      <label htmlFor="tipo-beneficio" className="form-label">Tipo de beneficio</label>
      <select id="tipo-beneficio" className="form-select mb-3" value={tipo} onChange={(event) => setTipo(event.target.value)} required>
        <option value="">Selecciona un beneficio</option>
        {Object.entries(tipos).filter(([id]) => id !== "CONTACTO" && (id !== "TERCERA_EDAD" || eligible)).map(([id, name]) =>
          <option key={id} value={id}>{name}</option>)}
      </select>
      <label htmlFor="beneficio-documento" className="form-label">Documento o imagen de respaldo</label>
      <input id="beneficio-documento" type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="form-control mb-2" required onChange={(event) => {
        const file = event.target.files?.[0];
        if (file && file.size > 2 * 1024 * 1024) {
          event.target.value = "";
          setArchivo(null);
          setStatus({ ok: false, text: "El archivo puede pesar hasta 2 MB." });
        } else { setArchivo(file); setStatus(null); }
      }} />
      <p className="small text-muted">PDF, JPG, PNG o WebP de hasta 2 MB.</p>
      <label htmlFor="beneficio-comentario" className="form-label">Comentario</label>
      <textarea id="beneficio-comentario" className="form-control mb-3" value={mensaje} onChange={(event) => setMensaje(event.target.value)} maxLength={2000} required />
      <div className="d-flex gap-3 align-items-center flex-wrap">
        <button type="submit" className="btn btn-primary" disabled={busy || !archivo}>Enviar solicitud</button>
        <Link to="/solicitudes">Mis solicitudes</Link>
      </div>
    </form>
  </section>;
}

function Revision({ detail, onSave }) {
  const benefit = detail.tipo !== "CONTACTO";
  const [estado, setEstado] = useState(detail.estado);
  const [mensaje, setMensaje] = useState(detail.respuesta || "");
  const [foto, setFoto] = useState(detail.fotoRespuesta || "");
  const [descuento, setDescuento] = useState(detail.descuento || "");
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <form className="mt-4 border-top pt-3" onSubmit={async (event) => {
    event.preventDefault();
    if (busy || reading) return;
    setBusy(true);
    try { await onSave({ estado, mensaje, foto, descuento: descuento ? Number(descuento) : null }); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }}>
    {error && <p className="text-danger" role="alert">{error}</p>}
    <label htmlFor="revision-estado" className="form-label">Estado</label>
    <select id="revision-estado" className="form-select mb-3" value={estado} onChange={(event) => setEstado(event.target.value)}>
      {(benefit ? ["PENDIENTE","EN_REVISION","APROBADA","RECHAZADA"] : ["PENDIENTE","EN_REVISION","RESPONDIDA"]).map((value) =>
        <option key={value} value={value}>{estados[value]}</option>)}
    </select>
    {estado === "APROBADA" && (detail.tipo === "TERCERA_EDAD" ? <p>Descuento de tercera edad: 20%.</p>
      : <><label htmlFor="revision-descuento" className="form-label">Descuento (%)</label><input id="revision-descuento" type="number" min="1" max="40" className="form-control mb-3" value={descuento} onChange={(event) => setDescuento(event.target.value)} required /></>)}
    <label htmlFor="revision-mensaje" className="form-label">Respuesta</label>
    <textarea id="revision-mensaje" className="form-control mb-3" value={mensaje} onChange={(event) => setMensaje(event.target.value)} maxLength={2000} required />
    <ImageUpload label="Adjuntar foto (opcional)" value={foto} onChange={setFoto} onBusyChange={setReading} />
    <button type="submit" className="btn btn-primary mt-3" disabled={busy || reading}>Guardar respuesta</button>
  </form>;
}

export function RequestList({ token, admin = false }) {
  const [items, setItems] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  const [record, setRecord] = useState(null);
  useEffect(() => {
    let active = true;
    solicitar(token, admin ? "/admin" : "").then((data) => { if (active) setItems(data); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [admin, token]);
  useEffect(() => {
    if (record === null) return;
    let active = true;
    solicitar(token, `/${record}`).then((data) => { if (active) setDetail(data); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [record, token]);

  return <>
    {error && <p className="alert alert-danger" role="alert">{error}</p>}
    {!items && !error && <p role="status">Cargando solicitudes.</p>}
    {items?.length === 0 && <p className="text-muted">Todavía no hay solicitudes.</p>}
    <div className="list-group">
      {items?.map((item) => <button type="button" className="list-group-item list-group-item-action d-flex gap-2 flex-wrap justify-content-between"
        key={item.id} onClick={() => { setDetail(null); setError(""); setRecord(item.id); }}>
        <span>{tipos[item.tipo]} #{item.id}{admin ? ` · ${item.nombre}` : ""}</span>
        <span className="badge text-bg-light">{estados[item.estado]}</span>
      </button>)}
    </div>
    {detail && <Dialog title={`${tipos[detail.tipo]} #${detail.id}`} onClose={() => { setDetail(null); setRecord(null); }}>
      <p><strong>{estados[detail.estado]}</strong>{detail.descuento ? ` · ${detail.descuento}% de descuento` : ""}</p>
      <p style={{ whiteSpace: "pre-wrap" }}>{detail.mensaje}</p>
      {detail.adjunto && (detail.adjunto.startsWith("data:image/")
        ? <img src={detail.adjunto} alt="Adjunto de la solicitud" className="img-fluid rounded mb-3" />
        : <a href={detail.adjunto} download={`solicitud-${detail.id}.pdf`}>Descargar documento PDF</a>)}
      {detail.respuesta && <section className="mt-3"><h3 className="h6">Respuesta del administrador</h3><p style={{ whiteSpace: "pre-wrap" }}>{detail.respuesta}</p>
        {detail.fotoRespuesta && <img src={detail.fotoRespuesta} alt="Foto de la respuesta" className="img-fluid rounded" />}</section>}
      {admin && <Revision detail={detail} onSave={async (body) => {
        const updated = await solicitar(token, `/admin/${detail.id}`, "PUT", body);
        setItems((previous) => previous.map((item) => item.id === updated.id ? updated : item));
        setDetail(null); setRecord(null);
      }} />}
    </Dialog>}
  </>;
}

export default function Solicitudes() {
  const { user, token, usesBackend } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <main className="container py-5">
    <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
      <h1 className="h3 fw-bold mb-0">Mis solicitudes</h1>
      <Link to="/contacto" className="btn btn-primary">Nueva solicitud</Link>
    </div>
    {usesBackend ? <RequestList token={token} /> : <p className="text-muted">El seguimiento de solicitudes está disponible con el servicio municipal conectado.</p>}
  </main>;
}
