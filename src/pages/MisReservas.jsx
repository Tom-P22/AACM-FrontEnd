import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import ReservationList from "../components/ReservationList";
import { useAuth } from "../context/AuthContext";
import { useReservations } from "../context/ReservationContext";
import { cancelBooking, listBookings } from "../utils/gatewayReservas";
import { confirmWebpay, getWebpayAmount, isWebpayOrder, openWebpay } from "../utils/gatewayWebpay";
import { formatCLP } from "../utils/format";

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
  const { state, search } = useLocation();
  const navigate = useNavigate();
  const webpayOrder = new URLSearchParams(search).get("webpay");
  const [result, setResult] = useState({ bookings: [], error: "", loading: true });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const [amount, setAmount] = useState(null);
  const [paymentAttempt, setPaymentAttempt] = useState(0);
  const [paymentError, setPaymentError] = useState("");
  const { reservations, cancelReservation } = useReservations();
  const localBookings = reservations.filter((booking) => booking.userId === userId);

  useEffect(() => {
    const restore = (event) => {
      if (!event.persisted) return;
      setBusy(null);
      setAttempt((previous) => previous + 1);
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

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

  useEffect(() => {
    const controller = new AbortController();
    getWebpayAmount(controller.signal)
      .then((value) => { if (!controller.signal.aborted) setAmount(value); })
      .catch(() => { if (!controller.signal.aborted) setAmount(null); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!isWebpayOrder(webpayOrder)) return;
    const controller = new AbortController();
    confirmWebpay(webpayOrder, token, controller.signal)
      .then(({ aprobado }) => {
        if (controller.signal.aborted) return;
        setMessage(aprobado
          ? { success: true, text: "Webpay aprobó el pago de prueba y confirmó tu reserva." }
          : { success: false, text: "Webpay rechazó el pago de prueba." });
        setAttempt((previous) => previous + 1);
        navigate("/mis-reservas", { replace: true });
      })
      .catch((error) => { if (!controller.signal.aborted) setPaymentError(error.message); });
    return () => controller.abort();
  }, [navigate, paymentAttempt, token, webpayOrder]);

  const pay = async (id) => {
    setBusy(id);
    setMessage(null);
    try {
      const order = await openWebpay(id, token);
      if (order) {
        navigate(`/mis-reservas?webpay=${order}`, { replace: true });
        setBusy(null);
      }
    } catch (error) {
      setMessage({ success: false, text: error.message });
      setBusy(null);
      setAttempt((previous) => previous + 1);
    }
  };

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
      {webpayOrder === "cancelado" && <p className="alert alert-warning" role="status">Se canceló el pago en Webpay.</p>}
      {isWebpayOrder(webpayOrder) && (paymentError
        ? <p className="alert alert-warning" role="alert">{paymentError} <button type="button" className="btn btn-link" onClick={() => {
          setPaymentError("");
          setPaymentAttempt((previous) => previous + 1);
        }}>Reintentar confirmación</button></p>
        : <p role="status">Verificando el resultado con Webpay.</p>)}
      {state?.bookingCreated && !message && <p className="alert alert-success" role="status">Horario apartado. La reserva queda pendiente durante un máximo de 15 minutos.</p>}
      {message && <p className={`alert ${message.success ? "alert-success" : "alert-danger"}`} role="alert">{message.text}</p>}
      {result.loading && <p role="status">Cargando reservas.</p>}
      {result.error && <p className="alert alert-warning" role="alert">{result.error} <button type="button" className="btn btn-link" onClick={() => setAttempt((previous) => previous + 1)}>Reintentar</button></p>}
      {!result.loading && !result.error && !result.bookings.length && !localBookings.length && <p className="text-muted">Todavía no tienes reservas.</p>}
      <ul className="list-group">
        {[...result.bookings].sort((a, b) => b.idReserva - a.idReserva).map((booking) => (
          <li key={booking.idReserva} className="list-group-item d-flex flex-wrap gap-3 align-items-center justify-content-between">
            <div>
              <h2 className="h6 mb-1">{booking.nombreCanchaForaneo || `Cancha ${booking.idCancha}`}</h2>
              <div className="small text-muted">{booking.fechaReserva} · {booking.horaInicio.slice(0, 5)}–{booking.horaFin.slice(0, 5)}</div>
            </div>
            <div className="d-flex gap-2 align-items-center">
              <span className="badge text-bg-light">{booking.estadoReserva}</span>
              {booking.estadoReserva === "PENDIENTE" && <>
                {amount !== null && <button type="button" className="btn btn-sm btn-primary" disabled={busy !== null || isWebpayOrder(webpayOrder)} onClick={() => pay(booking.idReserva)}>Pagar {formatCLP(booking.cupon === "SANMIGUEL" ? amount - Math.round(amount * 0.1) : amount)} con Webpay de prueba</button>}
                <button type="button" className="btn btn-sm btn-outline-danger" disabled={busy !== null || isWebpayOrder(webpayOrder)} onClick={() => cancel(booking.idReserva)}>Cancelar reserva</button>
              </>}
            </div>
          </li>
        ))}
      </ul>
      {localBookings.length > 0 && <section className="mt-4">
        <h2 className="h5">Reservas registradas en este navegador</h2>
        <ReservationList reservations={localBookings} onCancel={(id) => {
          const result = cancelReservation(id);
          setMessage({ success: result.success, text: result.success ? "Reserva cancelada. El horario vuelve a estar disponible." : result.message });
        }} />
      </section>}
      <Link to="/productos" className="btn btn-primary mt-4">Volver al catálogo</Link>
    </div>
  );
}

export default function MisReservas() {
  const { usesBackend, user, token } = useAuth();
  const { search } = useLocation();
  const webpayOrder = new URLSearchParams(search).get("webpay");
  if (!user) return <Navigate to="/login" replace state={usesBackend && isWebpayOrder(webpayOrder) ? { webpayOrder } : undefined} />;
  return usesBackend ? <GatewayReservations key={user.id} userId={user.id} token={token} /> : <LocalReservations />;
}
