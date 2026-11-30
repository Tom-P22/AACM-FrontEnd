import { useEffect, useState } from "react";
import { useContent } from "../../context/catalogContext.js";
import { IMAGE_OPTIONS, NEWS_CATEGORIES } from "../../data/news.js";
import { PRODUCT_CATEGORIES } from "../../utils/content.js";
import { localDate } from "../../utils/reservations.js";
import ImageUpload from "../ImageUpload";
import { useAuth } from "../../context/AuthContext";
import { listManagedVenues, saveManagedCourt } from "../../utils/gatewayCanchas";
import { saveManagedEquipment } from "../../utils/gatewayInventario";

export default function ContentEditor({ type, initialRecord, onClose, onSaved }) {
  const content = useContent();
  const isProduct = type === "products";
  const { token, usesBackend, user } = useAuth();
  const [form, setForm] = useState(() => initialRecord || (isProduct
    ? { nombre: "", categoria: "Implementos", precio: "", stock: 10, descripcion: "", imagen: IMAGE_OPTIONS[0][0] }
    : { titulo: "", categoria: "Comunidad", texto: "", imagen: "/img/ConcursoTenis.jpg", fecha: localDate() }));
  const [message, setMessage] = useState(null);
  const [readingImage, setReadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const municipalCourt = isProduct && usesBackend && user?.role === "admin" && form.categoria === "Canchas";
  const [venues, setVenues] = useState(null);
  const [venueError, setVenueError] = useState("");
  useEffect(() => {
    if (!municipalCourt || form.courtId || !token) return;
    let active = true;
    listManagedVenues(token).then((items) => { if (active) setVenues(items); })
      .catch((error) => { if (active) setVenueError(error.message); });
    return () => { active = false; };
  }, [municipalCourt, form.courtId, token]);

  const inventory = isProduct && usesBackend && user?.role === "admin" && form.categoria !== "Canchas";
  const change = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value, ...(name === "categoria" && isProduct && !prev.id ? { stock: value === "Canchas" ? 1 : 10 } : {}) }));
    setMessage(null);
  };
  const submit = async (event) => {
    event.preventDefault();
    if (readingImage || saving) return;
    if (municipalCourt) {
      setSaving(true);
      try {
        const fechaRegistro = (form.fechaRegistro || localDate()).split("-").reverse().join("-");
        const saved = await saveManagedCourt(token, form.courtId, {
          nombre: form.nombre.trim(), tipoDeCancha: form.tipoDeCancha || "SINTETICA", fechaRegistro,
          direccion: form.direccion.trim(), capacidad: Number(form.capacidad), precio: Number(form.precio),
          ...(!form.courtId && { recintoId: Number(form.recintoId) }),
        });
        if (Number.isInteger(form.id)) {
          const linked = content.linkCourt(form.id, saved.idCancha);
          if (!linked.success) throw new Error(linked.message);
        }
        content.refreshCatalog();
        onSaved();
      } catch (error) { setMessage(error.message); }
      finally { setSaving(false); }
      return;
    }
    if (inventory) {
      setSaving(true);
      try {
        const saved = await saveManagedEquipment(token, form.equipmentId, {
          nombre: form.nombre.trim(), categoria: form.categoria, precio: Number(form.precio),
          stock: Number(form.stock), descripcion: form.descripcion.trim(), imagen: form.imagen,
          idRecinto: Number(form.idRecinto),
        });
        if (Number.isInteger(form.id) && !form.equipmentId) {
          const linked = content.linkEquipment(form.id, saved.id);
          if (!linked.success) throw new Error(linked.message);
        }
        content.refreshCatalog();
        onSaved();
      } catch (error) { setMessage(error.message); }
      finally { setSaving(false); }
      return;
    }
    setSaving(true);
    try {
      const result = await (isProduct ? content.saveProduct({ ...form, precio: Number(form.precio), stock: Number(form.stock) }) : content.saveNews(form));
      if (result.success) onSaved();
      else setMessage(result.message);
    } finally { setSaving(false); }
  };
  return <>
    {message && <p className="alert alert-danger" role="alert">{message}</p>}
    <form className="card shadow-sm border-0 p-4 mb-4 admin-editor" onSubmit={submit}>
      <h3 className="h5 fw-bold mb-3">{form.id ? "Editar" : "Nuevo registro"}</h3>
      <div className="row g-3">
        <div className="col-md-8"><label htmlFor="contenido-nombre" className="form-label">{isProduct ? "Nombre" : "Título"} *</label>
          <input id="contenido-nombre" className="form-control" name={isProduct ? "nombre" : "titulo"} value={isProduct ? form.nombre : form.titulo} onChange={change} minLength={isProduct ? 3 : 5} maxLength={isProduct ? 100 : 150} required />
        </div>
        <div className="col-md-4"><label htmlFor="contenido-categoria" className="form-label">Categoría *</label>
          <select id="contenido-categoria" name="categoria" className="form-select" value={form.categoria} onChange={change} disabled={isProduct && !!form.id}>
            {(isProduct ? PRODUCT_CATEGORIES : Object.keys(NEWS_CATEGORIES)).map((category) => <option key={category}>{category}</option>)}
          </select>
        </div>
        {municipalCourt ? <>
          <div className="col-md-4">
            <label htmlFor="cancha-tipo" className="form-label">Superficie *</label>
            <select id="cancha-tipo" className="form-select" name="tipoDeCancha" value={form.tipoDeCancha || "SINTETICA"} onChange={change}>
              <option value="SINTETICA">Sintética</option><option value="PASTO_NATURAL">Pasto natural</option>
              <option value="ARCILLA">Arcilla</option><option value="PARQUET">Parquet</option>
            </select>
          </div>
          <div className="col-md-4">
            <label htmlFor="cancha-capacidad" className="form-label">Capacidad *</label>
            <input id="cancha-capacidad" name="capacidad" type="number" min="1" max="100000" step="1" className="form-control" value={form.capacidad || ""} onChange={change} required />
          </div>
          <div className="col-md-4">
            <label htmlFor="cancha-precio" className="form-label">Precio por bloque (CLP) *</label>
            <input id="cancha-precio" name="precio" type="number" min="1" max="10000000" step="1" className="form-control" value={form.precio ?? ""} onChange={change} required />
          </div>
          {!form.courtId && <div className="col-md-4">
            <label htmlFor="cancha-recinto" className="form-label">Recinto municipal *</label>
            <select id="cancha-recinto" className="form-select" name="recintoId" value={form.recintoId || ""} onChange={change} required>
              <option value="">Selecciona un recinto</option>
              {venues?.map((venue) => <option key={venue.id} value={venue.id}>{venue.nombre}</option>)}
            </select>
            {venueError && <p className="small text-danger" role="alert">{venueError}</p>}
            {venues?.length === 0 && <p className="small text-muted">Primero debe existir un recinto municipal.</p>}
          </div>}
          <div className="col-12">
            <label htmlFor="cancha-direccion" className="form-label">Dirección *</label>
            <input id="cancha-direccion" name="direccion" className="form-control" maxLength={150} value={form.direccion || ""} onChange={change} required />
          </div>
        </> : <>
        <div className="col-md-4"><label htmlFor="contenido-valor" className="form-label">{isProduct ? "Precio en CLP" : "Fecha de publicación"} *</label>
          <input id="contenido-valor" className="form-control" name={isProduct ? "precio" : "fecha"} type={isProduct ? "number" : "date"}
            min={isProduct ? 1 : undefined} max={isProduct ? 10000000 : localDate()} step={isProduct ? 1 : undefined}
            value={isProduct ? form.precio : (form.id ? form.fecha : localDate())} onChange={change} readOnly={!isProduct} required />
        </div>
        {isProduct && <div className="col-md-4"><label htmlFor="contenido-stock" className="form-label">Stock por horario *</label><input id="contenido-stock" name="stock" type="number" min="1" max={form.categoria === "Canchas" ? 1 : 999} step="1" className="form-control" value={form.stock} onChange={change} required /></div>}
        {inventory && <div className="col-md-4"><label htmlFor="contenido-recinto" className="form-label">Cancha o recinto *</label>
          <select id="contenido-recinto" className="form-select" name="idRecinto" value={form.idRecinto || ""} onChange={change} required>
            <option value="">Selecciona un recinto</option>
            {form.idRecinto && !content.catalog.courts.some((court) => court.idCancha === Number(form.idRecinto)) &&
              <option value={form.idRecinto}>Recinto {form.idRecinto}</option>}
            {content.catalog.courts.map((court) => <option key={court.idCancha} value={court.idCancha}>{court.nombre}</option>)}
          </select>
        </div>}
        <div className={isProduct ? "col-md-4" : "col-md-8"}><label htmlFor="contenido-imagen" className="form-label">Imagen *</label>
          <select id="contenido-imagen" name="imagen" className="form-select" value={form.imagen} onChange={change}>
            {!IMAGE_OPTIONS.some(([path]) => path === form.imagen) && <option value={form.imagen}>Foto subida</option>}
            {IMAGE_OPTIONS.map(([path, label]) => <option key={path} value={path}>{label}</option>)}
          </select>
        </div>
        <div className="col-12"><ImageUpload value={form.imagen} onChange={(imagen) => setForm((prev) => ({ ...prev, imagen }))} onBusyChange={setReadingImage} removeValue={IMAGE_OPTIONS[0][0]} /></div>
        <div className="col-md-9"><label htmlFor="contenido-texto" className="form-label">{isProduct ? "Descripción" : "Contenido de la noticia"} *</label>
          <textarea id="contenido-texto" name={isProduct ? "descripcion" : "texto"} rows={4} className="form-control" minLength={10} maxLength={isProduct ? 1000 : 3000}
            value={isProduct ? form.descripcion : form.texto} onChange={change} required />
        </div>
        <div className="col-md-3 d-flex align-items-end"><img src={form.imagen} alt="Vista previa de la imagen seleccionada" className="content-image-preview rounded" /></div>
        </>}
      </div>
      <div className="d-flex gap-2 mt-4"><button className="btn btn-primary" type="submit" disabled={readingImage || saving}>{saving ? "Guardando…" : municipalCourt && !form.courtId ? "Publicar cancha" : inventory && !form.equipmentId ? "Publicar en inventario" : "Guardar cambios"}</button><button className="btn btn-outline-secondary" type="button" onClick={onClose} disabled={readingImage || saving}>Cancelar edición</button></div>
    </form>
  </>;
}
