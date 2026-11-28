import { useEffect, useState } from "react";
import { listManagedCourts } from "../../utils/gatewayCanchas";
import { municipalRequest } from "../../utils/gatewayMunicipal";

export default function CourtRatings({ token }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([listManagedCourts(token), municipalRequest(token, "resenas/puntajes")])
      .then(([courts, scores]) => { if (active) setResult({ courts, scores }); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [token]);
  return <section className="card p-4">
    <h2 className="h4">Puntaje de canchas</h2>
    {error && <p className="alert alert-warning" role="alert">{error}</p>}
    {!result && !error && <p role="status">Cargando puntajes.</p>}
    {result?.courts.length === 0 && <p className="text-muted">Todavía no hay canchas.</p>}
    <ul className="list-group list-group-flush">{result?.courts.map((court) => {
      const score = result.scores.find((item) => item.idCancha === court.idCancha);
      const stars = Math.round(score?.promedio || 0);
      return <li key={court.idCancha} className="list-group-item d-flex justify-content-between flex-wrap gap-2">
        <span>{court.nombre}{court.activo === false && <small className="text-muted ms-2">Archivada</small>}</span>
        <span><span className="text-warning me-2" aria-hidden="true">{"★".repeat(stars) + "☆".repeat(5 - stars)}</span>
          {score ? score.promedio.toFixed(1) + "/5 · " + score.cantidad + " reseñas" : "Sin reseñas"}</span>
      </li>;
    })}</ul>
  </section>;
}
