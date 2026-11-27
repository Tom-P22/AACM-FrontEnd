import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listActiveCourts } from "../../utils/gatewayCanchas.js";
import { matchesQuery } from "../../utils/filters.js";
import Dialog from "../Dialog.jsx";
import ProductCard from "./ProductCard.jsx";

const courtImages = {
  PASTO_NATURAL: "/img/TallerFutbol.jpg",
  SINTETICA: "/img/CanchaSintetica.jpg",
  ARCILLA: "/img/CanchaTenisArcilla.jpg",
  PARQUET: "/img/Basketball.jpg",
};

export default function CatalogoCanchas({ isAuthenticated }) {
  const [requestId, setRequestId] = useState(0);
  const [state, setState] = useState({ loading: true, courts: [], error: null });
  const [query, setQuery] = useState("");
  const [selectedCourt, setSelectedCourt] = useState(null);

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
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <h1 className="h3 fw-bold m-0">Catálogo de Canchas Deportivas</h1>
      </div>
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
                <ProductCard product={{
                  nombre: court.nombre,
                  categoria: "Canchas",
                  imagen: courtImages[court.tipoDeCancha] ?? "/img/CanchaSintetica.jpg",
                  precio: court.precio,
                }}
                  actionLabel="Reservar"
                  onAdd={isAuthenticated ? () => setSelectedCourt(court) : undefined}
                >
                  <dl className="mb-0">
                    {court.recinto && <><dt>Recinto</dt><dd>{court.recinto}</dd></>}
                    {court.direccion && <><dt>Dirección</dt><dd>{court.direccion}</dd></>}
                    {Number.isInteger(court.capacidad) && <><dt>Capacidad</dt><dd>{court.capacidad} personas</dd></>}
                  </dl>
                </ProductCard>
              </div>
            ))}
          </div>
        </>
      )}
      {isAuthenticated && selectedCourt && (
        <Dialog title={`Reservar ${selectedCourt.nombre}`} onClose={() => setSelectedCourt(null)}>
          <p className="mb-0">La reserva en línea de esta cancha estará disponible cuando se conecten sus horarios y tarifas.</p>
        </Dialog>
      )}
    </div>
  );
}
