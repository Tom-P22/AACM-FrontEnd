import { useState } from "react";
import Dialog from "../Dialog";

function BlogCard({ noticia }) {
  const [open, setOpen] = useState(false);
  const excerpt = noticia.texto.length > 180 ? noticia.texto.slice(0, 177).trimEnd() + "…" : noticia.texto;
  return (
    <>
    <div className="card h-100 shadow-sm border-0">
      <img
        src={noticia.imagen}
        className="card-img-top"
        alt={noticia.titulo}
        style={{ height: "180px", objectFit: "cover" }}
      />
      <div className="card-body">
        <span className={`badge ${noticia.badge} mb-2`}>
          {noticia.categoria}
        </span>
        <h5 className="card-title fw-bold"><button type="button" className="btn btn-link p-0 text-start fw-bold text-decoration-none" onClick={() => setOpen(true)}>{noticia.titulo}</button></h5>
        <p className="card-text text-muted small">{excerpt}</p>
      </div>
      <div className="card-footer bg-white border-top-0 pb-3">
        <small className="text-muted">
          <i className="fa-regular fa-calendar me-1"></i> {new Date(`${noticia.fecha}T12:00:00`).toLocaleDateString("es-CL", { day: "2-digit", month: "long", year: "numeric" })}
        </small>
      </div>
    </div>
    {open && <Dialog title={noticia.titulo} onClose={() => setOpen(false)}>
      <img src={noticia.imagen} alt="" className="img-fluid rounded mb-3" />
      <p className="mb-0" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{noticia.texto}</p>
    </Dialog>}
    </>
  );
}

export default BlogCard;
