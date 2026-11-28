import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import CartItem from "../components/cart/CartItem";
import CartSummary from "../components/cart/CartSummary";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useReservations } from "../context/ReservationContext";
import { availableQuantity, BOOKING_HOURS, localDate } from "../utils/reservations.js";
import { useNow } from "../hooks/useNow";
import { createCartBookings, listAvailableHours } from "../utils/gatewayReservas";

export default function Carrito() {
  const { items, updateQuantity, removeFromCart, clearCart, applyCoupon, subtotal, discount, total,
    discountApplied, coupon, date, time, setSchedule, cartError, waitingForCatalog } = useCart();
  const { isAuthenticated, user, token, usesBackend } = useAuth();
  const { createReservation, reservations } = useReservations();
  const [couponInput, setCouponInput] = useState(coupon);
  const [couponMsg, setCouponMsg] = useState("");
  const [checkout, setCheckout] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [hours, setHours] = useState(null);
  const now = useNow();
  const courts = items.filter((item) => item.courtId);
  const courtIds = courts.map((item) => item.courtId).join(",");

  useEffect(() => {
    if (!date || !token || !courtIds) return;
    const controller = new AbortController();
    Promise.all(courtIds.split(",").map((id) => listAvailableHours(id, date, token, controller.signal)))
      .then((lists) => { if (!controller.signal.aborted) setHours({ date, courtIds, available: BOOKING_HOURS.filter((hour) => lists.every((list) => list.includes(hour))) }); })
      .catch((error) => { if (!controller.signal.aborted) setHours({ date, courtIds, error: error.message }); });
    return () => controller.abort();
  }, [courtIds, date, token]);
  const currentHours = hours?.date === date && hours.courtIds === courtIds ? hours : null;

  const handleCoupon = () => {
    const ok = applyCoupon(couponInput);
    setCouponMsg(ok ? "Cupón SANMIGUEL aplicado: 10% de descuento." : "Cupón inválido o no se pudo guardar. Usa SANMIGUEL.");
  };

  const handleCheckout = async () => {
    if (checkout?.success || submitting) return;
    if (!isAuthenticated) {
      setCheckout({ success: false, message: "Debes iniciar sesión para confirmar la reserva." });
      return;
    }
    if (courts.length) {
      if (!currentHours?.available?.includes(time)) {
        setCheckout({ success: false, message: "Selecciona un bloque disponible para todas tus canchas." });
        return;
      }
      setSubmitting(true);
      try {
        await createCartBookings(courts.map((item) => ({ courtId: item.courtId, userId: user.id, date, hour: time, coupon })), token);
        courts.forEach((item) => removeFromCart(item.id));
      } catch (error) {
        setCheckout({ success: false, message: error.message });
        return;
      } finally {
        setSubmitting(false);
      }
    }
    const remaining = items.filter((item) => !item.courtId);
    const result = remaining.length ? createReservation({ items: remaining, coupon, date, time }) : { success: true };
    if (!result.success) {
      setCheckout({ success: false, message: courts.length ? `Las canchas quedaron pendientes de pago en Mis reservas. ${result.message}` : result.message });
      return;
    }
    const cleared = clearCart();
    setCouponInput("");
    setCouponMsg("");
    const message = courts.length ? "Tus canchas quedaron reservadas. Puedes pagarlas en Mis reservas."
      : `Reserva ${result.item.id.slice(0, 8)} confirmada para ${date} a las ${time}.`;
    setCheckout({ success: true, message: message + (cleared.success ? "" : " No se pudo vaciar el carrito; revísalo antes de reservar nuevamente.") });
  };

  return (
    <div className="container py-5">
      <h1 className="h3 fw-bold mb-4">Mi carrito de reserva</h1>
      {isAuthenticated && <Link to="/mis-reservas" className="d-inline-block mb-3">Ver mis reservas</Link>}
      {checkout && <div className={`alert ${checkout.success ? "alert-success" : "alert-warning"}`} role="alert">
        {checkout.message} {checkout.success && <Link to="/mis-reservas">Ver mis reservas</Link>}
      </div>}
      {!isAuthenticated && <p className="alert alert-info"><Link to="/login">Inicia sesión</Link> o <Link to="/registro">regístrate</Link> para confirmar. Tu carrito se conservará.</p>}
      <div className="row g-4">
        <div className="col-lg-8">
          {waitingForCatalog && <p className="alert alert-info">Hay productos del carrito esperando datos del catálogo.
            <button type="button" className="btn btn-link" onClick={clearCart}>Vaciar carrito</button>
          </p>}
          {items.length === 0 ? <div className="card shadow-sm p-5 text-center">
            <h2 className="h5">Tu carrito está vacío</h2>
            <p>Agrega canchas o implementos desde el catálogo.</p>
            <Link to="/productos" className="btn btn-primary">Ver catálogo</Link>
          </div> : <>
            {items.map((item) => <CartItem key={item.id} item={item} onRemove={removeFromCart} onQuantityChange={updateQuantity} />)}
            <div className="card shadow-sm p-4 mb-3">
              <h2 className="h5 fw-bold">Fecha y horario</h2>
              <p className="text-muted small">Todos los artículos se reservan para el mismo bloque de 60 minutos. La disponibilidad depende del stock del catálogo y de las reservas existentes.</p>
              {usesBackend && items.some((item) => !item.courtId) && <p className="text-muted small">Los artículos sin pago en línea se registran en este navegador. Las canchas del municipio se pagan en Mis reservas.</p>}
              <div className="row g-3">
                <div className="col-sm-6">
                  <label htmlFor="reserva-fecha" className="form-label">Fecha *</label>
                  <input id="reserva-fecha" type="date" min={localDate(now)} className="form-control" value={date} onChange={(event) => { setCheckout(null); setSchedule(event.target.value, time); }} />
                </div>
                <div className="col-sm-6">
                  <label htmlFor="reserva-hora" className="form-label">Hora de inicio *</label>
                  <select id="reserva-hora" className="form-select" value={time} onChange={(event) => { setCheckout(null); setSchedule(date, event.target.value); }}>
                    <option value="">Selecciona una hora</option>
                    {BOOKING_HOURS.map((hour) => {
                      const past = !date || new Date(`${date}T${hour}:00`) <= now;
                      const unavailable = (courts.length > 0 && !currentHours?.available?.includes(hour)) ||
                        items.some((item) => !item.courtId && item.quantity > availableQuantity(item, date, hour, reservations));
                      return <option key={hour} disabled={past || unavailable} value={hour}>{hour}{unavailable ? " — sin disponibilidad" : ""}</option>;
                    })}
                  </select>
                </div>
                {date && courts.length > 0 && (currentHours?.error
                  ? <p className="small text-danger">{currentHours.error}</p>
                  : !currentHours && <p role="status" className="small text-muted">Consultando horarios.</p>)}
              </div>
            </div>
            <button className="btn btn-outline-danger btn-sm" onClick={() => { clearCart(); setCouponInput(""); setCouponMsg(""); setCheckout(null); }}>Vaciar carrito</button>
          </>}
        </div>
        <div className="col-lg-4">
          <CartSummary subtotal={subtotal} discount={discount} total={total} couponInput={couponInput}
            setCouponInput={setCouponInput} onApplyCoupon={handleCoupon} couponMsg={couponMsg}
            discountApplied={discountApplied} onCheckout={handleCheckout}
            disabled={submitting || waitingForCatalog || items.length === 0 || !!cartError || !!checkout?.success} />
        </div>
      </div>
    </div>
  );
}
