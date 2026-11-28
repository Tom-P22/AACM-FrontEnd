import { useEffect, useState } from "react";
import { municipalRequest } from "../utils/gatewayMunicipal";

export default function CourtReviews({ courtId, token }) {
  const [reviews, setReviews] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    municipalRequest(token, "resenas/servicio/" + courtId, { signal: request.signal })
      .then((items) => { if (!request.signal.aborted) setReviews(items); })
      .catch((failure) => { if (!request.signal.aborted) setError(failure.message); });
    return () => request.abort();
  }, [courtId, token]);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const comentario = fields.get("comentario").trim();
    if (!comentario) { setError("Escribe un comentario."); return; }
    setError("");
    setBusy(true);
    try {
      const item = await municipalRequest(token, "resenas/crear", {
        method: "POST", body: { idServicio: courtId, calificacion: Number(fields.get("nota")), comentario },
      });
      setReviews((items) => [...(items || []), item]);
      form.reset();
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <section className="border-top mt-3 pt-3">
    <h3 className="h6">Reseñas de la cancha</h3>
    {error && <p className="text-danger" role="alert">{error}</p>}
    {reviews?.length === 0 && <p className="small text-muted">Todavía no hay reseñas.</p>}
    {reviews?.length > 0 && <ul className="list-group mb-3">{[...reviews].reverse().map((item) => <li className="list-group-item text-break" key={item.id}>
      <strong>{item.calificacion}/5</strong> · {item.comentario}
    </li>)}</ul>}
    <form className="row g-2 align-items-end" onSubmit={submit}>
      <div className="col-sm-3"><label htmlFor="court-rating" className="form-label">Nota</label><select id="court-rating" name="nota" className="form-select">{[5,4,3,2,1].map((value) => <option key={value}>{value}</option>)}</select></div>
      <div className="col-sm"><label htmlFor="court-review" className="form-label">Comentario</label><input id="court-review" name="comentario" maxLength={500} required className="form-control" /></div>
      <div className="col-sm-auto"><button className="btn btn-outline-primary" disabled={busy || reviews === null}>Publicar reseña</button></div>
    </form>
  </section>;
}
