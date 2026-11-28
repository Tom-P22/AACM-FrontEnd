import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import ReservationList from "../components/ReservationList";
import { useAuth } from "../context/AuthContext";
import { useReservations } from "../context/ReservationContext";
import { cancelBooking, listBookings } from "../utils/gatewayReservas";

function LocalReservations() {
  const { user } = useAuth();
  const { reservations, cancelReservation } = useReservations();
  const [message, setMessage] = useState(null);
  if (!user) return <Navigate to="/login" replace />;

  const cancel = (id) => {
    const result = cancelReservation(id);
    setMessage({ success: result.success, text: result.success ? "Reserva cancelada. El horario vuelve a estar disponible." : result.message });
  };

  return (
    <div className="container py-5" style={{ maxWidth: "900px" }}>
      <h1 className="h3 fw-bold mb-4">Mis reservas</h1>
      {message && <div className={`alert ${message.success ? "alert-success" : "alert-danger"}`} role="alert">{message.text}</div>}
      <ReservationList reservations={reservations.filter((booking) => booking.userId === user.id)} onCancel={cancel} />
      <Link to="/productos" className="btn btn-primary mt-4">Volver al catálogo</Link>
    </div>
  );
}

function GatewayReservations({ userId, token }) {
  const { state } = useLocation();
  const [result, setResult] = useState({ bookings: [], error: "", loading: true });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    listBookings(userId, token, controller.signal)
      .then((bookings) => {
        if (!controller.signal.aborted) setResult({ bookings, error: "", loading: false });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ bookings: [], error: error.message, loading: false });
      });
    return () => controller.abort();
  }, [attempt, token, userId]);

  const cancel = async (id) => {
    setBusy(id);
    setMessage(null);
    try {
      await cancelBooking(id, token);
      setMessage({ success: true, text: "Reserva cancelada. El horario vuelve a estar disponible." });
    } catch (error) {
      setMessage({ success: false, text: error.message });
    } finally {
      setBusy(null);
      setAttempt((previous) => previous + 1);
    }
  };

  return (
    <div className="container py-5" style={{ maxWidth: "900px" }}>
      <h1 className="h3 fw-bold mb-4">Mis reservas</h1>
      {state?.bookingCreated && !message && <p className="alert alert-success" role="status">Horario apartado. La reserva queda pendiente durante un máximo de 15 minutos.</p>}
      {message && <p className={`alert ${message.success ? "alert-success" : "alert-danger"}`} role="alert">{message.text}</p>}
      {result.loading && <p role="status">Cargando reservas.</p>}
      {result.error && <p className="alert alert-warning" role="alert">{result.error} <button type="button" className="btn btn-link" onClick={() => setAttempt((previous) => previous + 1)}>Reintentar</button></p>}
      {!result.loading && !result.error && !result.bookings.length && <p className="text-muted">Todavía no tienes reservas.</p>}
      <ul className="list-group">
        {[...result.bookings].sort((a, b) => b.idReserva - a.idReserva).map((booking) => (
          <li key={booking.idReserva} className="list-group-item d-flex flex-wrap gap-3 align-items-center justify-content-between">
            <div>
              <h2 className="h6 mb-1">{booking.nombreCanchaForaneo || `Cancha ${booking.idCancha}`}</h2>
              <div className="small text-muted">{booking.fechaReserva} · {booking.horaInicio.slice(0, 5)}–{booking.horaFin.slice(0, 5)}</div>
            </div>
            <div className="d-flex gap-2 align-items-center">
              <span className="badge text-bg-light">{booking.estadoReserva}</span>
              {booking.estadoReserva === "PENDIENTE" && <button type="button" className="btn btn-sm btn-outline-danger" disabled={busy !== null} onClick={() => cancel(booking.idReserva)}>Cancelar reserva</button>}
            </div>
          </li>
        ))}
      </ul>
      <Link to="/productos" className="btn btn-primary mt-4">Volver al catálogo</Link>
    </div>
  );
}

export default function MisReservas() {
  const { usesBackend, user, token } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return usesBackend ? <GatewayReservations key={user.id} userId={user.id} token={token} /> : <LocalReservations />;
}