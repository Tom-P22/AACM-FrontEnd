import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createBooking, listAvailableHours } from "../utils/gatewayReservas";
import { localDate } from "../utils/reservations";

export default function GatewayBookingForm({ courtId, userId, token, initialDate, initialHour, now, onScheduleChange }) {
  const navigate = useNavigate();
  const [date, setDate] = useState(initialDate || localDate(now));
  const [hour, setHour] = useState(initialHour || "");
  const [result, setResult] = useState({ date: "", hours: [], error: "" });
  const [attempt, setAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const hours = date === result.date ? result.hours : [];
  const loading = Boolean(date) && date !== result.date;

  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    listAvailableHours(courtId, date, token, controller.signal)
      .then((hours) => {
        if (!controller.signal.aborted) setResult({ date, hours, error: "" });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ date, hours: [], error: error.message });
      });
    return () => controller.abort();
  }, [attempt, courtId, date, token]);

  const reload = () => {
    setResult({ date: "", hours: [], error: "" });
    setAttempt((previous) => previous + 1);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting || !hours.includes(hour)) return;
    setSubmitting(true);
    setError("");
    try {
      await createBooking({ courtId, userId, date, hour }, token);
      navigate("/mis-reservas", { state: { bookingCreated: true } });
    } catch (error) {
      setError(error.message);
      if (error.cause === 409) reload();
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-3">
      <fieldset disabled={submitting}>
        <div className="row g-2">
          <div className="col-sm-6">
            <label htmlFor="reserva-fecha" className="form-label">Fecha</label>
            <input id="reserva-fecha" type="date" className="form-control" value={date} min={localDate(now)} required onChange={(event) => {
              setDate(event.target.value);
              setHour("");
              setError("");
              onScheduleChange?.(event.target.value, "");
            }} />
          </div>
          <div className="col-sm-6">
            <label htmlFor="reserva-hora" className="form-label">Hora de inicio</label>
            <select id="reserva-hora" className="form-select" value={hours.includes(hour) ? hour : ""} disabled={!hours.length} onChange={(event) => {
              setHour(event.target.value);
              onScheduleChange?.(date, event.target.value);
            }} required>
              <option value="">Selecciona una hora</option>
              {hours.map((value) => <option key={value}>{value}</option>)}
            </select>
          </div>
        </div>
        {loading && <p className="small text-muted mt-2" role="status">Consultando horarios.</p>}
        {date === result.date && result.error && (
          <p className="small text-danger mt-2" role="alert">{result.error} <button type="button" className="btn btn-link btn-sm p-0" onClick={reload}>Reintentar</button></p>
        )}
        {date && !loading && !result.error && !hours.length && <p className="small text-muted mt-2">Sin horarios disponibles para esta fecha.</p>}
        {error && <p className="small text-danger mt-2" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary mt-3" disabled={!hours.includes(hour)}>
          {submitting ? "Reservando…" : "Reservar horario"}
        </button>
      </fieldset>
    </form>
  );
}
