import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import CartItem from "../components/cart/CartItem";
import CartSummary from "../components/cart/CartSummary";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useReservations } from "../context/ReservationContext";
import { createCartBookings } from "../utils/gatewayReservas";
import { confirmWebpay, getWebpayTariff, isWebpayOrder, openWebpay } from "../utils/gatewayWebpay";
import { solicitar } from "../utils/gatewaySolicitudes";
import { municipalRequest } from "../utils/gatewayMunicipal";
import { CART_KEY } from "../utils/cart";

export default function Carrito() {
  const cart = useCart();
  const { user, token, usesBackend } = useAuth();
  const { createReservation } = useReservations();
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const [couponInput, setCouponInput] = useState(cart.coupon);
  const [couponMsg, setCouponMsg] = useState("");
  const [message, setMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [retry, setRetry] = useState(0);
  const [benefit, setBenefit] = useState(null);
  const order = new URLSearchParams(search).get("webpay");
  const key = `aacm:carrito:pago:${user?.id}`;
  const courtItems = cart.items.filter((item) => item.courtId);
  const equipment = cart.items.filter((item) => !item.courtId);
  const unavailable = courtItems.length > 0 && equipment.some((item) => !item.equipmentId);
  const missingBlocks = cart.items.some((item) => !item.date || !item.hours?.length);
  const signature = JSON.stringify([cart.coupon, cart.items.map(({ id, date, hours, quantity }) => [id, date, hours, quantity])]);
  const percentage = Math.max(cart.coupon ? 10 : 0, benefit?.token === token ? benefit.porcentaje : 0);
  const subtotal = cart.subtotal;
  const discount = courtItems.length
    ? cart.items.reduce((amount, item) => amount + Math.round(item.precio * percentage / 100) * item.quantity, 0) : cart.discount;

  useEffect(() => {
    if (!token || !usesBackend) return;
    let active = true;
    solicitar(token, "/descuento").then(({ porcentaje }) => { if (active) setBenefit({ token, porcentaje }); })
      .catch(() => { if (active) setBenefit({ token, porcentaje: 0 }); });
    return () => { active = false; };
  }, [token, usesBackend]);

  useEffect(() => {
    if (!token || !isWebpayOrder(order)) return;
    const controller = new AbortController();
    confirmWebpay(order, token, controller.signal).then(({ aprobado }) => {
      if (controller.signal.aborted) return;
      if (aprobado) {
        const pending = JSON.parse(sessionStorage.getItem(key) || "null");
        if (pending?.snapshot && pending.snapshot === localStorage.getItem(CART_KEY)) {
          if (pending.mixed) pending.ids.forEach(cart.removeFromCart);
          else cart.clearCart();
        }
        sessionStorage.removeItem(key);
      }
      navigate("/carrito", { replace: true, state: { payment: aprobado ? "aprobado" : "rechazado" } });
    }).catch((error) => { if (!controller.signal.aborted) setMessage({ success: false, text: error.message }); });
    return () => controller.abort();
    // The checkout result belongs to the order in the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, navigate, order, retry, token]);

  useEffect(() => {
    const restore = (event) => { if (event.persisted) setSubmitting(false); };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  const checkout = async () => {
    if (submitting || missingBlocks || unavailable || !user) return;
    setMessage(null);
    if (!courtItems.length) {
      const [first] = cart.items;
      if (cart.items.some((item) => item.date !== first.date || item.hours[0] !== first.hours[0])) {
        setMessage({ success: false, text: "Reserva los implementos de cada bloque por separado." });
        return;
      }
      if (usesBackend) {
        setSubmitting(true);
        try {
          const decision = await municipalRequest(token, "restricciones/validar", {
            method: "POST", body: { idUsuario: user.id, fechaReserva: first.date },
          });
          if (!decision.aprobado) {
            setMessage({ success: false, text: decision.mensaje || "Tu cuenta tiene una restricción para arrendar." });
            return;
          }
        } catch (error) {
          setMessage({ success: false, text: error.message });
          return;
        } finally { setSubmitting(false); }
      }
      const result = createReservation({ items: cart.items, coupon: cart.coupon, date: first.date, time: first.hours[0] });
      if (result.success) cart.clearCart();
      setMessage({ success: result.success, text: result.success ? "Reserva registrada. Revísala en Mis reservas." : result.message });
      return;
    }
    setSubmitting(true);
    try {
      const { pagoHabilitado } = await getWebpayTariff();
      if (!pagoHabilitado) {
        setMessage({ success: false, text: "El pago con Webpay de prueba no está habilitado." });
        return;
      }
      let pending = JSON.parse(sessionStorage.getItem(key) || "null");
      if (pending?.signature !== signature) {
        const details = courtItems.flatMap((item) => item.hours.map((hour) => ({
          courtId: item.courtId, userId: user.id, date: item.date, hour, coupon: cart.coupon, price: item.precio,
        })));
        const booked = await createCartBookings(details, token, equipment);
        const id = Array.isArray(booked) ? Math.min(...booked.map((item) => item.idReserva)) : booked.idReserva;
        pending = { id, signature, snapshot: localStorage.getItem(CART_KEY) };
        sessionStorage.setItem(key, JSON.stringify(pending));
      }
      const approved = await openWebpay(pending.id, token);
      if (approved) navigate(`/carrito?webpay=${approved}`, { replace: true });
    } catch (error) {
      if (error.cause === 409) sessionStorage.removeItem(key);
      setMessage({ success: false, text: error.message });
    } finally {
      setSubmitting(false);
    }
  };

  const paymentNotice = state?.payment === "aprobado"
    ? { success: true, text: "Webpay aprobó el pago y confirmó tus bloques." }
    : state?.payment === "rechazado" || order === "cancelado"
      ? { success: false, text: "El pago no se completó. Puedes reintentar desde el carrito." } : null;
  const notice = message || paymentNotice;

  if (user?.role === "encargado") return <Navigate to="/admin" replace />;
  return <div className="container py-5">
    <h1 className="h3 fw-bold mb-4">Carrito</h1>
    {notice && <div className={`alert ${notice.success ? "alert-success" : "alert-warning"}`} role="status">
      {notice.text} {notice.success && <Link to="/mis-reservas">Ver mis reservas</Link>}
      {message && isWebpayOrder(order) && <button type="button" className="btn btn-link" onClick={() => { setMessage(null); setRetry((value) => value + 1); }}>Reintentar confirmación</button>}
    </div>}
    {isWebpayOrder(order) && !message && <p role="status">Verificando el pago con Webpay.</p>}
    {!user && <p className="alert alert-info"><Link to="/login" state={{ returnToCart: true, webpayOrder: order }}>Inicia sesión</Link> para continuar.</p>}
    {missingBlocks && <p className="alert alert-warning">Vuelve al catálogo y selecciona el bloque de los artículos que todavía no tienen horario.</p>}
    {unavailable && <p className="alert alert-warning">
      {equipment.filter((item) => !item.equipmentId).map((item) => item.nombre).join(", ")} todavía no figura en el inventario municipal.
      {user?.role === "admin" && <> Puedes registrarlo desde <Link to="/admin">el panel de administración</Link>.</>}
    </p>}
    {usesBackend && cart.items.length > 0 && !courtItems.length && <p className="small text-muted">Los implementos se registran en este navegador.</p>}
    <div className="row g-4">
      <div className="col-lg-8">
        {cart.waitingForCatalog && <p className="alert alert-info">Cargando los artículos del catálogo.</p>}
        {cart.items.length === 0 ? <div className="card shadow-sm p-5 text-center">
          <h2 className="h5">Tu carrito está vacío</h2>
          <Link to="/productos" className="btn btn-primary">Ver catálogo</Link>
        </div> : <>
          {cart.items.map((item) => <CartItem key={item.id} item={item} onRemove={cart.removeFromCart} />)}
          <div className="d-flex gap-2">
            <Link to="/productos" className="btn btn-outline-primary btn-sm">Volver al catálogo</Link>
            <button className="btn btn-outline-danger btn-sm" onClick={() => { cart.clearCart(); setCouponInput(""); setCouponMsg(""); }}>Vaciar carrito</button>
          </div>
        </>}
      </div>
      <div className="col-lg-4">
        {courtItems.length > 0 && percentage > 10 && <p className="small text-success">Beneficio aprobado: {percentage}% de descuento.</p>}
        <CartSummary subtotal={subtotal} discount={discount} total={subtotal - discount} couponInput={couponInput}
          setCouponInput={setCouponInput} onApplyCoupon={() => setCouponMsg(cart.applyCoupon(couponInput) ? "Cupón SANMIGUEL aplicado." : "Cupón inválido.")}
          couponMsg={couponMsg} discountApplied={cart.discountApplied} onCheckout={checkout}
          checkoutLabel={courtItems.length ? "Pagar" : "Registrar reserva"} disabled={!user || submitting || isWebpayOrder(order) || missingBlocks || unavailable || !cart.items.length || cart.waitingForCatalog} />
      </div>
    </div>
  </div>;
}
