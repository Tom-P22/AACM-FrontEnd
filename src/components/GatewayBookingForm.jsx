import { useRef, useState } from "react";
import { listAvailableHours } from "../utils/gatewayReservas";
import { availableQuantity, BOOKING_HOURS, localDate } from "../utils/reservations";

export default function GatewayBookingForm({ product, token, selected, now, reservations, onAdd }) {
  const [date, setDate] = useState(selected?.date || localDate(now));
  const [hours, setHours] = useState([]);
  const [selection, setSelection] = useState([]);
  const [quantity, setQuantity] = useState(selected?.quantity || 1);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const request = useRef(0);
  const capacity = selection.length && !product.courtId
    ? Math.min(...selection.map((hour) => availableQuantity(product, date, hour, reservations))) : 1;
  const units = Math.min(quantity, capacity);

  const consult = async () => {
    const sequence = ++request.current;
    setStatus("loading");
    setError("");
    try {
      const available = product.courtId ? await listAvailableHours(product.courtId, date, token)
        : BOOKING_HOURS.filter((hour) => new Date(`${date}T${hour}:00`) > now &&
          availableQuantity(product, date, hour, reservations) > 0);
      if (sequence !== request.current) return;
      setHours(available);
      setSelection((previous) => (previous.length ? previous : selected?.date === date ? selected.hours || [] : [])
        .filter((hour) => available.includes(hour)));
      setStatus("ready");
    } catch (failure) {
      if (sequence === request.current) {
        setStatus("");
        setError(failure.message);
      }
    }
  };

  const toggle = (hour) => {
    setSelection((previous) => previous.includes(hour) ? previous.filter((value) => value !== hour)
      : product.courtId ? [...previous, hour] : [hour]);
    setError("");
  };

  return <form className="mt-4 border-top pt-3" onSubmit={(event) => {
    event.preventDefault();
    if (!selection.length || status !== "ready") return;
    const result = onAdd(date, selection, units);
    if (!result.success) setError(result.message);
  }}>
    <div className="row g-2 align-items-end">
      <div className="col-sm">
        <label htmlFor="reserva-fecha" className="form-label fw-semibold">Fecha de reserva</label>
        <input id="reserva-fecha" type="date" className="form-control" value={date} min={localDate(now)} onChange={(event) => {
          request.current++;
          setDate(event.target.value);
          setHours([]);
          setSelection([]);
          setStatus("");
          setError("");
        }} required />
      </div>
      <div className="col-sm-auto">
        <button type="button" className="btn btn-success w-100" disabled={!date || status === "loading"} onClick={consult}>Consultar horario</button>
      </div>
    </div>
    {status === "loading" && <p role="status" className="small mt-3">Consultando horarios.</p>}
    {status === "ready" && (hours.length ? <fieldset className="mt-3">
      <legend className="h6">Bloques disponibles</legend>
      <div className="d-flex flex-wrap gap-2">
        {hours.map((hour) => <button className={`btn btn-sm ${selection.includes(hour) ? "btn-primary" : "btn-outline-primary"}`}
          type="button" key={hour} aria-pressed={selection.includes(hour)} onClick={() => toggle(hour)}>{hour}</button>)}
      </div>
    </fieldset> : <p className="small mt-3">Sin bloques disponibles en esta fecha.</p>)}
    {error && <p role="alert" className="small text-danger mt-2">{error}</p>}
    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
      {product.courtId ? <span className="fw-semibold" aria-live="polite">{selection.length} {selection.length === 1 ? "bloque seleccionado" : "bloques seleccionados"}</span>
        : <div className="d-flex align-items-center gap-2">
          <button type="button" className="btn btn-outline-secondary btn-sm" aria-label="Reducir cantidad" disabled={units <= 1} onClick={() => setQuantity(units - 1)}>−</button>
          <span>Cantidad: {units}</span>
          <button type="button" className="btn btn-outline-secondary btn-sm" aria-label="Aumentar cantidad" disabled={units >= capacity} onClick={() => setQuantity(units + 1)}>+</button>
        </div>}
      <button type="submit" className="btn btn-primary fw-semibold" disabled={status !== "ready" || !selection.length || !Number.isFinite(product.precio)}>
        {selected ? "Actualizar carrito" : "Agregar al carrito"}
      </button>
    </div>
  </form>;
}
