import { useState } from "react";
import Dialog from "./Dialog";
import { municipalRequest } from "../utils/gatewayMunicipal";

export default function CourtReviews({ booking, token, onSaved, onClose }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await municipalRequest(token, "resenas/crear", {
        method: "POST", body: { idReserva: booking.idReserva, calificacion: Number(fields.get("nota")), comentario: fields.get("comentario").trim() },
      });
      onSaved(booking.idReserva);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return <Dialog title={"Evaluar reserva #" + booking.idReserva} onClose={onClose}>
    <p>{booking.nombreCanchaForaneo}</p>
    <form onSubmit={submit}>
      <label className="form-label d-block">Calificación
        <select className="form-select mb-3" name="nota">{[5, 4, 3, 2, 1].map((stars) =>
          <option value={stars} key={stars}>{"★".repeat(stars)} · {stars}/5</option>)}</select>
      </label>
      <label className="form-label d-block">¿Cómo fue tu experiencia?
        <textarea name="comentario" className="form-control mb-3" rows={3} maxLength={500} required />
      </label>
      {error && <p className="alert alert-warning" role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar reseña"}</button>
    </form>
  </Dialog>;
}
