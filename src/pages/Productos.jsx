import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useContent } from "../context/ContentContext";
import { formatCLP } from "../utils/format";
import { useCart } from "../context/CartContext";
import { capacity } from "../utils/cart.js";
import { useReservations } from "../context/ReservationContext";
import { BOOKING_HOURS, availableQuantity, localDate } from "../utils/reservations.js";
import { useNow } from "../hooks/useNow";
import QuickCreate from "../components/QuickCreate";
import { matchesQuery } from "../utils/filters.js";
import { listActiveCourts } from "../utils/gatewayCanchas.js";
import GatewayBookingForm from "../components/GatewayBookingForm";
import { listEquipment } from "../utils/gatewayInventario";

const courtImages = {
  PASTO_NATURAL: "/img/TallerFutbol.jpg",
  SINTETICA: "/img/CanchaSintetica.jpg",
  ARCILLA: "/img/CanchaTenisArcilla.jpg",
  PARQUET: "/img/Basketball.jpg",
};

function equipmentProduct(item, localProducts) {
  const name = item.nombre.toLowerCase();
  const reference = localProducts.find((product) => product.nombre.toLowerCase() === name);
  const clothing = /peto|camiseta|indumentaria/.test(name);
  return {
    id: `implemento-${item.id}`,
    nombre: item.nombre,
    categoria: reference?.categoria ?? (clothing ? "Indumentaria" : "Implementos"),
    precio: item.precio,
    imagen: reference?.imagen ?? (clothing ? "/img/PetosDeportivos.jpg" : /tenis|raqueta/.test(name) ? "/img/RaquetasPelotasTenis.jpg" : "/img/BalonFutbolN5.jpg"),
    descripcion: item.idRecinto ? `Recinto municipal N.º ${item.idRecinto}` : "",
    stock: item.stockDisponible,
  };
}

export default function Productos() {
  const { usesBackend, isAuthenticated, user, token } = useAuth();
  const { products: localProducts } = useContent();
  const [catalog, setCatalog] = useState({ courts: [], loading: true, error: "" });
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [equipment, setEquipment] = useState({ items: [], loading: true, error: "" });
  const [filtro, setFiltro] = useState("ALL");
  const [query, setQuery] = useState("");
  const { updateQuantity, getItemQuantity, date, time, setSchedule } = useCart();
  const { reservations } = useReservations();
  const now = useNow();

  useEffect(() => {
    if (!usesBackend) return;
    const controller = new AbortController();
    listActiveCourts(controller.signal)
      .then((courts) => {
        if (!controller.signal.aborted) setCatalog({ courts, loading: false, error: "" });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setCatalog({ courts: [], loading: false, error: error.message });
      });
    return () => controller.abort();
  }, [usesBackend, catalogAttempt]);

  useEffect(() => {
    if (!usesBackend) return;
    const controller = new AbortController();
    listEquipment(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setEquipment({ items, loading: false, error: "" });
      })
      .catch(() => {
        if (!controller.signal.aborted) setEquipment({ items: [], loading: false, error: "El inventario municipal no está disponible. Los implementos que se muestran son de referencia." });
      });
    return () => controller.abort();
  }, [usesBackend, catalogAttempt]);

  const products = usesBackend ? [
    ...catalog.courts.map((court) => ({
      id: `cancha-${court.idCancha}`,
      courtId: court.idCancha,
      nombre: court.nombre,
      categoria: "Canchas",
      precio: court.precio,
      imagen: courtImages[court.tipoDeCancha] ?? "/img/CanchaSintetica.jpg",
      descripcion: [court.recinto, court.direccion].filter(Boolean).join(" · "),
      capacidad: court.capacidad,
      tipoDeCancha: court.tipoDeCancha,
    })),
    ...(equipment.loading || equipment.error
      ? localProducts.filter((product) => product.categoria !== "Canchas")
      : equipment.items.map((item) => equipmentProduct(item, localProducts))),
  ] : localProducts;
  const canEditReservation = isAuthenticated && !usesBackend;
  
  // Estado para controlar el modal y el producto seleccionado
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [modalQuantity, setModalQuantity] = useState(1);

  const modalRef = useRef(null);
  useEffect(() => {
    if (!selectedProduct) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalRef.current?.focus();
    const handleKey = (event) => {
      if (event.key === "Escape") setSelectedProduct(null);
      if (event.key !== "Tab") return;
      const controls = Array.from(modalRef.current?.querySelectorAll("button:not(:disabled), [href], input:not(:disabled), select:not(:disabled)") || []);
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === modalRef.current)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === modalRef.current)) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [selectedProduct]);

  const productosFiltrados = products.filter((p) => p.active !== false && (filtro === "ALL" || p.categoria === filtro) && matchesQuery(query, [p.nombre, p.descripcion, p.categoria, p.tipoDeCancha]));

  // Abrir Modal de detalle
  const handleOpenModal = (product) => {
    const currentQty = canEditReservation ? getItemQuantity(product.id) : 0;
    setSelectedProduct(product);
    setModalQuantity(currentQty > 0 ? currentQty : 1);
  };

  // Cerrar Modal
  const handleCloseModal = () => {
    setSelectedProduct(null);
  };

  // Guardar/Actualizar la cantidad desde el modal
  const handleSaveModal = () => {
    if (canEditReservation && selectedProduct) {
      const result = updateQuantity(selectedProduct, modalQuantity);
      if (result.success) handleCloseModal();
    }
  };

  // Eliminar producto de la reserva desde el modal
  const handleRemoveModal = () => {
    if (canEditReservation && selectedProduct) {
      const result = updateQuantity(selectedProduct, 0);
      if (result.success) handleCloseModal();
    }
  };

  return (
    <div className="container py-5">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <h2 className="h3 fw-bold m-0">
          Catálogo de Canchas y Artículos Deportivos
        </h2>
        {!usesBackend && <QuickCreate type="products" />}
        <select
          aria-label="Filtrar por categoría"
          className="form-select w-auto"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
        >
          <option value="ALL">Todas las Categorías</option>
          <option value="Canchas">Canchas Deportivas</option>
          <option value="Implementos">Implementos Deportivos</option>
          <option value="Indumentaria">Indumentaria y Petos</option>
        </select>
      </div>

      <div className="mb-3"><label htmlFor="producto-buscar" className="form-label">Buscar producto o cancha</label><input id="producto-buscar" type="search" className="form-control" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nombre, descripción o categoría" /></div>
      {usesBackend && !isAuthenticated && (
        <p className="small"><Link to="/login" state={{ returnToCatalog: true }}>Inicia sesión para reservar</Link></p>
      )}
      {!usesBackend && <div className="card border-0 shadow-sm p-3 mb-4">
        <div className="row g-3 align-items-end">
          <div className="col-md-4"><label htmlFor="catalogo-fecha" className="form-label">Consultar disponibilidad</label><input id="catalogo-fecha" type="date" min={localDate(now)} value={date} className="form-control" onChange={(event) => setSchedule(event.target.value, time)} /></div>
          <div className="col-md-4"><label htmlFor="catalogo-hora" className="form-label">Hora de inicio</label><select id="catalogo-hora" className="form-select" value={time} onChange={(event) => setSchedule(date, event.target.value)}><option value="">Selecciona una hora</option>{BOOKING_HOURS.map((hour) => <option key={hour} disabled={!date || new Date(`${date}T${hour}:00`) <= now}>{hour}</option>)}</select></div>
          <div className="col-md-4"><p className="small text-muted mb-1">{date && time ? `Disponibilidad para ${date} a las ${time}.` : "Selecciona fecha y hora para consultar las unidades disponibles."}</p></div>
        </div>
      </div>
      }
      {usesBackend && catalog.loading && <p role="status" className="text-muted">Cargando canchas.</p>}
      {usesBackend && filtro !== "Canchas" && equipment.error && (
        <p className="alert alert-warning py-2" role="status">{equipment.error} <button type="button" className="btn btn-link btn-sm" onClick={() => setCatalogAttempt((attempt) => attempt + 1)}>Reintentar</button></p>
      )}
      {usesBackend && catalog.error && (
        <div className="alert alert-warning" role="alert">
          <p className="mb-2">{catalog.error}</p>
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => {
            setCatalog({ courts: [], loading: true, error: "" });
            setCatalogAttempt((attempt) => attempt + 1);
          }}>Reintentar</button>
        </div>
      )}
      <div className="row g-4">
        {productosFiltrados.map((p) => {
          const qty = canEditReservation ? getItemQuantity(p.id) : 0;
          const inCart = qty > 0;
          const available = usesBackend ? null : date && time ? availableQuantity(p, date, time, reservations) : capacity(p);
          let actionLabel = "Mostrar más info";
          if (isAuthenticated) {
            if (usesBackend) actionLabel = p.courtId ? "Reservar" : "Mostrar más info";
            else if (inCart) actionLabel = `En el carrito (${qty})`;
            else actionLabel = available === 0 ? "Sin disponibilidad" : "Agregar a Reservas";
          }

          return (
            <div className="col-md-6 col-lg-4" key={p.id}>
              <div 
                className="card h-100 shadow-sm border-0" 
                style={{ cursor: "pointer" }}
                onClick={() => handleOpenModal(p)}
              >
                <img
                  src={p.imagen}
                  className="card-img-top"
                  alt={p.nombre}
                  style={{ height: "200px", objectFit: "cover" }}
                />
                <div className="card-body d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <span className="badge bg-primary-subtle text-primary fw-bold px-2 py-1">
                      {p.categoria}
                    </span>
                    {Number.isFinite(p.precio) && <span className="fw-bold text-success fs-5">
                      {formatCLP(p.precio)}
                    </span>}
                  </div>
                  <h5 className="card-title fw-bold fs-6">{p.nombre}</h5>
                  {Number.isInteger(p.stock) && <p className="small text-muted">Stock disponible: {p.stock}</p>}
                  {available !== null && <p className={`small fw-semibold ${available > 0 ? "text-success" : "text-danger"}`}>{available > 0 ? `${available} ${date && time ? (available === 1 ? "disponible en este horario" : "disponibles en este horario") : (available === 1 ? "unidad por horario" : "unidades por horario")}` : "Sin disponibilidad"}</p>}
                  <p className="card-text text-muted small flex-grow-1">
                    {p.descripcion}
                  </p>
                  <button
                    type="button"
                    disabled={canEditReservation && !inCart && available === 0}
                    className={`btn fw-bold mt-2 ${
                      inCart ? "btn-success" : "btn-primary"
                    }`}
                    onClick={(e) => {
                      e.stopPropagation(); // Evita reabrir el modal al pulsar directamente el botón
                      if (!canEditReservation || inCart) {
                        handleOpenModal(p);
                      } else {
                        updateQuantity(p, 1);
                      }
                    }}
                  >
                    <i
                      className={`fa-solid ${
                        !isAuthenticated ? "fa-circle-info" : inCart ? "fa-check" : "fa-cart-plus"
                      } me-1`}
                    ></i>
                    {actionLabel}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {productosFiltrados.length === 0 && (!usesBackend || (!catalog.loading && !catalog.error)) && (
        <div className="text-center text-muted py-5">
          No hay productos que coincidan con la búsqueda.
        </div>
      )}

      {/* Modal de Detalle de Producto */}
      {selectedProduct && (
        <div
          className="modal fade show d-block"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
          tabIndex="-1"
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="producto-modal-titulo"
          onClick={handleCloseModal}
        >
          <div
            className="modal-dialog modal-dialog-centered modal-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content">
              <div className="modal-header">
                <h5 id="producto-modal-titulo" className="modal-title fw-bold">{selectedProduct.nombre}</h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Cerrar detalle"
                  onClick={handleCloseModal}
                ></button>
              </div>
              <div className="modal-body">
                <div className="row g-3">
                  <div className="col-md-5">
                    <img
                      src={selectedProduct.imagen}
                      alt={selectedProduct.nombre}
                      className="img-fluid rounded shadow-sm w-100"
                      style={{ maxHeight: "250px", objectFit: "cover" }}
                    />
                  </div>
                  <div className="col-md-7 d-flex flex-column justify-content-between">
                    <div>
                      <span className="badge bg-primary-subtle text-primary fw-bold mb-2">
                        {selectedProduct.categoria}
                      </span>
                      {Number.isFinite(selectedProduct.precio) && <h4 className="fw-bold text-success">
                        {formatCLP(selectedProduct.precio)}
                      </h4>}
                      <p className="text-muted mt-2">{selectedProduct.descripcion}</p>
                      {Number.isInteger(selectedProduct.capacidad) && (
                        <p className="text-muted">Capacidad: {selectedProduct.capacidad} personas</p>
                      )}
                    </div>

                    {usesBackend && isAuthenticated && selectedProduct.courtId && (
                      <GatewayBookingForm key={selectedProduct.courtId} courtId={selectedProduct.courtId} userId={user.id} token={token} initialDate={date} initialHour={time} now={now} />
                    )}
                    {canEditReservation && <div className="my-3">
                      <label className="form-label fw-bold small">Cantidad:</label>
                      <div className="d-flex align-items-center gap-2">
                        <button
                          className="btn btn-outline-secondary btn-sm px-3"
                          disabled={modalQuantity <= 1}
                          aria-label="Reducir cantidad"
                          onClick={() =>
                            setModalQuantity((q) => Math.max(1, q - 1))
                          }
                        >
                          -
                        </button>
                        <span className="fw-bold px-2">{modalQuantity}</span>
                        <button
                          className="btn btn-outline-secondary btn-sm px-3"
                          disabled={modalQuantity >= capacity(selectedProduct)}
                          aria-label="Aumentar cantidad"
                          onClick={() => setModalQuantity((q) => Math.min(capacity(selectedProduct), q + 1))}
                        >
                          +
                        </button>
                      </div>
                    </div>}
                  </div>
                </div>
              </div>
              <div className="modal-footer justify-content-between">
                {canEditReservation && getItemQuantity(selectedProduct.id) > 0 ? (
                  <button
                    type="button"
                    className="btn btn-outline-danger"
                    onClick={handleRemoveModal}
                  >
                    Quitar de Reservas
                  </button>
                ) : <div />}
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleCloseModal}
                  >
                    {canEditReservation ? "Cancelar" : "Cerrar"}
                  </button>
                  {canEditReservation && <button
                    type="button"
                    className="btn btn-primary fw-bold"
                    onClick={handleSaveModal}
                    disabled={capacity(selectedProduct) === 0}
                  >
                    {getItemQuantity(selectedProduct.id) > 0
                      ? "Actualizar Reserva"
                      : "Agregar a Reservas"}
                  </button>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
