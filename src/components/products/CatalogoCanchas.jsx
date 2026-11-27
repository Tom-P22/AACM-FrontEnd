import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listActiveCourts } from "../../utils/gatewayCanchas.js";
import { matchesQuery } from "../../utils/filters.js";

export default function CatalogoCanchas({ isAuthenticated }) {
  const [requestId, setRequestId] = useState(0);
  const [state, setState] = useState({ loading: true, courts: [], error: null });
  const [query, setQuery] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    listActiveCourts(controller.signal)
      .then((courts) => {
        if (!controller.signal.aborted) setState({ loading: false, courts, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ loading: false, courts: [], error });
      });
    return () => controller.abort();
  }, [requestId]);

  const retry = () => {
    setState({ loading: true, courts: [], error: null });
    setRequestId((current) => current + 1);
  };
  const matches = state.courts.filter((court) =>
    matchesQuery(query, [court.nombre, court.tipoDeCancha, court.recinto, court.direccion])
  );

  return (
    <div className="container py-5">
      <h1 className="h3 fw-bold mb-4">Catálogo de canchas</h1>
      {state.loading && <p role="status" className="text-muted">Cargando canchas…</p>}
      {state.error && (
        <div className="alert alert-warning" role="alert">
          <p className="mb-2">{state.error.message}</p>
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={retry}>Reintentar</button>
        </div>
      )}
      {!state.loading && !state.error && (
        <>
          {state.courts.length > 0 && (
            <div className="mb-4">
              {!isAuthenticated && (
                <p><Link to="/login" state={{ returnToCatalog: true }}>Inicia sesión para reservar</Link></p>
              )}
              <label htmlFor="cancha-buscar" className="form-label">Buscar cancha o recinto</label>
              <input id="cancha-buscar" type="search" className="form-control" value={query}
                onChange={(event) => setQuery(event.target.value)} />
            </div>
          )}
          {matches.length === 0 && (
            <p className="text-muted">
              {state.courts.length === 0 ? "No hay canchas activas en el catálogo." : "No hay canchas que coincidan con la búsqueda."}
            </p>
          )}
          <div className="row g-4">
            {matches.map((court) => (
              <div className="col-md-6 col-lg-4" key={court.idCancha}>
                <article className="card h-100 shadow-sm border-0">
                  <div className="card-body">
                    {court.tipoDeCancha && <p className="badge bg-primary-subtle text-primary">{court.tipoDeCancha}</p>}
                    <h2 className="h5 card-title">{court.nombre}</h2>
                    <dl className="mb-0">
                      {court.recinto && <><dt>Recinto</dt><dd>{court.recinto}</dd></>}
                      {court.direccion && <><dt>Dirección</dt><dd>{court.direccion}</dd></>}
                      {Number.isInteger(court.capacidad) && <><dt>Capacidad</dt><dd>{court.capacidad} personas</dd></>}
                    </dl>
                  </div>
                </article>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
