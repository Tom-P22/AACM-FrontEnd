import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import CourtReviews from "../components/CourtReviews";
import { municipalRequest } from "../utils/gatewayMunicipal";
import ConfirmDialog from "../components/ConfirmDialog";
import Dialog from "../components/Dialog";
import ReservationList from "../components/ReservationList";
import { useAuth } from "../context/AuthContext";
import { useReservations } from "../context/ReservationContext";
import { useNow } from "../hooks/useNow";
import { formatCLP } from "../utils/format";
import { cancelBooking, listBookings } from "../utils/gatewayReservas";
import { isWebpayOrder } from "../utils/gatewayWebpay";

function EquipmentList({ items }) {
  return <ul className="small mb-2">
    {items.map(({ idImplemento, nombre, cantidad, fecha, hora }) =>
      <li key={[idImplemento, fecha, hora].join("/")}>{cantidad} × {nombre} · {fecha} · {hora.slice(0, 5)}</li>
    )}
  </ul>;
}

function GatewayReceipt({ booking, onClose }) {
  return <Dialog title="Comprobante de reserva" onClose={onClose}>
    <div className="print-receipt">
      <p className="text-primary fw-bold">DEPORTES SAN MIGUEL</p>
      <h2 className="h4">Reserva #{booking.idReserva}</h2>
      <dl>
        <dt>Cancha</dt><dd>{booking.nombreCanchaForaneo}</dd>
        <dt>Fecha y horario</dt><dd>{booking.fechaReserva} · {booking.horaInicio.slice(0, 5)}–{booking.horaFin.slice(0, 5)}</dd>
        {booking.implementos?.length > 0 && <>
          <dt>Equipamiento</dt>
          <dd><EquipmentList items={booking.implementos} /></dd>
        </>}
        <dt>Estado</dt><dd>{booking.estadoReserva}</dd>
        <dt>{booking.implementos?.length ? "Monto de cancha y equipamiento" : "Monto del bloque"}</dt><dd>{Number.isInteger(booking.montoPagado) ? formatCLP(booking.montoPagado) : "Monto histórico no disponible"}</dd>
      </dl>
    </div>
    <button type="button" className="btn btn-primary no-print" onClick={() => window.print()}>Imprimir comprobante</button>
  </Dialog>;
}

export default function MisReservas() {
  const { usesBackend, user, token } = useAuth();
  const { reservations, cancelReservation } = useReservations();
  const { search } = useLocation();
  const order = new URLSearchParams(search).get("webpay");
  const [result, setResult] = useState({ bookings: [], error: "", loading: true });
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState("activas");
  const [message, setMessage] = useState(null);
  const [review, setReview] = useState(null);
  const [reviewed, setReviewed] = useState(null);
  const [reviewError, setReviewError] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [pending, setPending] = useState(null);
  const now = useNow();
  const userId = user?.id;

  useEffect(() => {
    if (!token || !userId || !usesBackend) return;
    const controller = new AbortController();
    listBookings(userId, token, controller.signal).then((bookings) => {
      if (!controller.signal.aborted) setResult({ bookings, error: "", loading: false });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ bookings: [], error: error.message, loading: false });
    });
    return () => controller.abort();
  }, [attempt, token, userId, usesBackend]);

  useEffect(() => {
    if (!token || !usesBackend || view !== "historial") return;
    const request = new AbortController();
    municipalRequest(token, "resenas/reservas-evaluadas", { signal: request.signal })
      .then((ids) => { if (!request.signal.aborted) { setReviewed(ids); setReviewError(""); } })
      .catch((error) => { if (!request.signal.aborted) setReviewError(error.message); });
    return () => request.abort();
  }, [token, usesBackend, view]);

  if (usesBackend && (isWebpayOrder(order) || order === "cancelado")) return <Navigate to={`/carrito?webpay=${order}`} replace />;
  if (!user) return <Navigate to="/login" replace />;
  const localBookings = reservations.filter((booking) => booking.userId === userId);
  const isActive = (booking) => ["CONFIRMADA", "PENDIENTE"].includes(booking.estadoReserva) &&
    new Date(`${booking.fechaReserva}T${booking.horaInicio}`) > now;
  const visible = result.bookings.filter((booking) => view === "historial" || isActive(booking))
    .sort((left, right) => right.idReserva - left.idReserva);

  async function cancel(booking) {
    setPending(null);
    try {
      await cancelBooking(booking.idReserva, token);
      setMessage({ success: true, text: "Reserva cancelada. El horario vuelve a estar disponible." });
      setAttempt((value) => value + 1);
    } catch (error) { setMessage({ success: false, text: error.message }); }
  }

  return <main className="container py-5" style={{ maxWidth: 900 }}>
    <h1 className="h3 fw-bold mb-4">Mis reservas</h1>
    {message && <p role="status" className={`alert ${message.success ? "alert-success" : "alert-danger"}`}>{message.text}</p>}
    {usesBackend && <>
      <div className="btn-group mb-3" aria-label="Vista de reservas">
        <button type="button" className={`btn ${view === "activas" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setView("activas")}>Activas</button>
        <button type="button" className={`btn ${view === "historial" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setView("historial")}>Historial</button>
      </div>
      {view === "historial" && reviewError && <p className="text-muted">No se pudo consultar qué reservas ya evaluaste.</p>}
      {result.loading && <p role="status">Cargando reservas.</p>}
      {result.error && <p className="alert alert-warning" role="alert">{result.error} <button type="button" className="btn btn-link" onClick={() => setAttempt((value) => value + 1)}>Reintentar</button></p>}
      {!result.loading && !result.error && visible.length === 0 && <p className="text-muted">No hay reservas en esta vista.</p>}
      <ul className="list-group">
        {visible.map((booking) => <li className="list-group-item d-flex gap-3 flex-wrap align-items-center justify-content-between" key={booking.idReserva}>
          <div>
            <h2 className="h6 mb-1">{booking.nombreCanchaForaneo || `Cancha ${booking.idCancha}`}</h2>
            <p className="small mb-1">{booking.fechaReserva} · {booking.horaInicio.slice(0, 5)}–{booking.horaFin.slice(0, 5)}</p>
            {booking.implementos?.length > 0 && <EquipmentList items={booking.implementos} />}
            <span className="badge text-bg-light">{booking.estadoReserva}</span>
          </div>
          <div className="d-flex gap-2 flex-wrap">
            {(booking.estadoReserva === "CONFIRMADA" || booking.montoPagado != null) &&
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setReceipt(booking)}>Ver comprobante</button>}
            {view === "historial" && reviewed && booking.estadoReserva === "CONFIRMADA" &&
              new Date(booking.fechaReserva + "T" + booking.horaFin) <= now &&
              (reviewed.includes(booking.idReserva) ? <span className="align-self-center small text-muted">Evaluada</span>
                : <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setReview(booking)}>Evaluar experiencia</button>)}
            {isActive(booking) && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setPending(booking)}>Cancelar reserva</button>}
          </div>
        </li>)}
      </ul>
    </>}
    {(!usesBackend || localBookings.length > 0) && <section className="mt-4">
      {usesBackend && <h2 className="h5">Reservas de este navegador</h2>}
      <ReservationList reservations={localBookings} onCancel={(id) => {
        const cancelled = cancelReservation(id);
        setMessage({ success: cancelled.success, text: cancelled.success ? "Reserva cancelada." : cancelled.message });
      }} />
    </section>}
    {review && <CourtReviews booking={review} token={token} onClose={() => setReview(null)} onSaved={(id) => {
      setReviewed((ids) => [...(ids || []), id]);
      setReview(null);
      setMessage({ success: true, text: "Tu reseña quedó registrada." });
    }} />}
    {receipt && <GatewayReceipt booking={receipt} onClose={() => setReceipt(null)} />}
    {pending && <ConfirmDialog title="Cancelar reserva" confirmLabel="Sí, cancelar" onClose={() => setPending(null)} onConfirm={() => cancel(pending)}>
      <p>El bloque quedará disponible.</p>
      {pending.estadoReserva === "CONFIRMADA" && <p className="mb-0">La cancelación no genera un reembolso automático.</p>}
    </ConfirmDialog>}
    <Link to="/productos" className="btn btn-primary mt-4">Volver al catálogo</Link>
  </main>;
}
