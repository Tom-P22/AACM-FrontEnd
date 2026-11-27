import { formatCLP } from "../../utils/format";

function ProductCard({ product, inCart, onAdd, actionLabel, children }) {
  return (
    <div className="card h-100 shadow-sm border-0">
      <img
        src={product.imagen}
        className="card-img-top"
        alt={product.nombre}
        style={{ height: "200px", objectFit: "cover" }}
      />
      <div className="card-body d-flex flex-column">
        <div className="d-flex justify-content-between align-items-start mb-2">
          <span className="badge bg-primary-subtle text-primary fw-bold px-2 py-1">
            {product.categoria}
          </span>
          {Number.isFinite(product.precio) && (
            <span className="fw-bold text-success fs-5">
              {formatCLP(product.precio)}
            </span>
          )}
        </div>
        <h2 className="card-title fw-bold fs-6">{product.nombre}</h2>
        <div className="card-text text-muted small flex-grow-1">
          {product.descripcion && <p>{product.descripcion}</p>}
          {children}
        </div>
        {onAdd && <button
          type="button"
          className={`btn fw-bold mt-2 ${
            inCart ? "btn-success" : "btn-primary"
          }`}
          onClick={() => onAdd(product)}
          disabled={inCart}
        >
          <i
            className={`fa-solid ${
              inCart ? "fa-check" : "fa-cart-plus"
            } me-1`}
          ></i>
          {inCart ? "En el carrito" : actionLabel ?? "Agregar a Reservas"}
        </button>}
      </div>
    </div>
  );
}

export default ProductCard;
