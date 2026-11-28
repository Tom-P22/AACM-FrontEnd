import { useEffect, useState } from "react";
import { useContent } from "../../context/catalogContext.js";
import ContentEditor from "./ContentEditor";
import { formatCLP } from "../../utils/format.js";
import { matchesQuery } from "../../utils/filters.js";
import ConfirmDialog from "../ConfirmDialog";
import Dialog from "../Dialog";
import { useAuth } from "../../context/AuthContext";
import { listManagedEquipment, publishEquipment } from "../../utils/gatewayInventario";
import { listManagedCourts, publishCourt } from "../../utils/gatewayCanchas";
import { courtProduct, equipmentProduct } from "../../hooks/useGatewayCatalog";

export default function ContentManager({ type, readOnly = false }) {
  const content = useContent();
  const isProduct = type === "products";
  const title = isProduct ? "Productos y canchas" : "Noticias";
  const { token, usesBackend, user } = useAuth();
  const managedInventory = isProduct && usesBackend && (user?.role === "admin" || user?.role === "encargado");
  const [source, setSource] = useState("municipal");
  const localNews = !isProduct && usesBackend && source === "local";
  const [municipal, setMunicipal] = useState([]);
  const [courts, setCourts] = useState([]);
  const [courtError, setCourtError] = useState("");
  const [revision, setRevision] = useState(0);
  const [inventoryError, setInventoryError] = useState("");
  useEffect(() => {
    if (!managedInventory) return;
    let active = true;
    listManagedEquipment(token).then((items) => { if (active) { setMunicipal(items); setInventoryError(""); } })
      .catch((error) => { if (active) setInventoryError(error.message); });
    return () => { active = false; };
  }, [managedInventory, revision, token]);
  useEffect(() => {
    if (!managedInventory) return;
    let active = true;
    listManagedCourts(token).then((items) => { if (active) { setCourts(items); setCourtError(""); } })
      .catch((error) => { if (active) setCourtError(error.message); });
    return () => { active = false; };
  }, [managedInventory, revision, token]);
  const records = !isProduct ? (localNews ? content.localNews : content.news) : [
    ...content.products.filter((product) => (!managedInventory || (!product.equipmentId && !product.courtId)) &&
      !courts.some((item) => product.categoria === "Canchas" && item.nombre.toLowerCase() === product.nombre.toLowerCase()) && !municipal.some((item) => item.categoria === product.categoria &&
      item.nombre.toLowerCase() === product.nombre.toLowerCase())),
    ...courts.map((court) => courtProduct(court, content.webpayAmount, content.products)),
    ...municipal.map((item) => ({ ...equipmentProduct(item, content.products), stock: item.stockTotal ?? item.stockDisponible })),
  ];
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState(null);
  const [query, setQuery] = useState(""); const [status, setStatus] = useState("");
  const [pending, setPending] = useState(null);
  const isLocal = (record) => !record.courtId && !record.equipmentId;
  const visible = records.filter((record) => (!managedInventory || (source === "local") === isLocal(record)) && (!status || (status === "published" ? record.active !== false : record.active === false)) && matchesQuery(query, [record.nombre, record.titulo, record.categoria]));
  const toggle = async (record) => {
    if (managedInventory && (record.equipmentId || record.courtId)) {
      try {
        if (record.courtId) await publishCourt(token, record.courtId, record.active === false);
        else await publishEquipment(token, record.equipmentId, record.active === false);
        setRevision((n) => n + 1); content.refreshCatalog();
        setMessage({ success: true, text: "Estado actualizado." });
      } catch (error) { setMessage({ success: false, text: error.message }); }
      return;
    }
    const id = record.id;
    const result = await (isProduct ? content.toggleProduct(id) : content.toggleNews(id, record.active === false));
    setMessage({ success: result.success, text: result.success ? "Estado actualizado." : result.message });
  };

  return <>
    <div className="d-flex align-items-center justify-content-between gap-3 flex-wrap mb-4">
      <div><h2 className="h4 fw-bold mb-1">{title}</h2><p className="text-muted mb-0">Agrega, edita y organiza el contenido del sitio.</p></div>
      {!readOnly && <button className="btn btn-primary fw-semibold" onClick={() => { setForm({}); setMessage(null); }}><i className="fa-solid fa-plus me-2"></i>{isProduct ? "Agregar producto" : "Publicar noticia"}</button>}
    </div>
    {!isProduct && !localNews && content.newsLoading && <p role="status">Cargando noticias.</p>}
    {!isProduct && !localNews && content.newsError && <p className="alert alert-warning" role="alert">{content.newsError} <button type="button" className="btn btn-link" onClick={content.refreshNews}>Reintentar</button></p>}
    {courtError && <p className="alert alert-warning" role="alert">{courtError}</p>}
    {inventoryError && <p className="alert alert-warning" role="alert">{inventoryError}</p>}
    {message && <p className={`alert ${message.success ? "alert-success" : "alert-danger"}`} role="alert">{message.text}</p>}
    {form && <ContentEditor key={form.id || "new"} type={type} initialRecord={form.id || form.titulo ? form : null} onClose={() => setForm(null)} onSaved={() => { setForm(null); setRevision((n) => n + 1); setMessage({ success: true, text: "Cambios guardados correctamente." }); }} />}
    {(managedInventory || (!isProduct && usesBackend)) && !readOnly && <div className="mb-3">
      <label htmlFor="catalog-source" className="form-label">Origen</label>
      <select id="catalog-source" className="form-select w-auto" value={source} onChange={(event) => { setSource(event.target.value); setStatus(event.target.value === "local" ? "published" : ""); }}>
        <option value="municipal">{isProduct ? "Catálogo municipal" : "Noticias municipales"}</option>
        <option value="local">{isProduct ? "Registros locales" : "Noticias de este navegador"}</option>
      </select>
      {source === "local" && <p className="form-text mb-0">{isProduct ? "Estos registros se guardan en este navegador. El sitio público usa el catálogo municipal." : "Puedes publicar una copia de una noticia local para que aparezca en otros equipos."}</p>}
    </div>}
    <div className="row g-3 mb-3"><div className="col-md-8"><label htmlFor="contenido-buscar" className="form-label">Buscar {isProduct ? "productos" : "noticias"}</label><input id="contenido-buscar" type="search" className="form-control" value={query} onChange={(event) => setQuery(event.target.value)} /></div><div className="col-md-4"><label htmlFor="contenido-filtrar" className="form-label">Estado</label><select id="contenido-filtrar" className="form-select" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos</option><option value="published">{(managedInventory || localNews) && source === "local" ? "Activos" : "Publicados"}</option><option value="archived">Archivados</option></select></div></div>
    {visible.length === 0 && (isProduct || localNews || (!content.newsLoading && !content.newsError)) && <p className="text-muted">No hay registros que coincidan con la búsqueda.</p>}
    <div className="card shadow-sm border-0 overflow-hidden"><div className="table-responsive">
      <table className="table align-middle mb-0 admin-table">
        <thead className="table-light"><tr><th scope="col">{isProduct ? "Producto" : "Noticia"}</th><th scope="col">Categoría</th><th scope="col">{isProduct ? "Precio" : "Fecha"}</th>{isProduct && <th scope="col">Stock</th>}<th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
        <tbody>{visible.map((record) => <tr key={record.id}>
          <td><div className="d-flex align-items-center gap-3"><img src={record.imagen} alt="" className="admin-thumbnail rounded" /><span className="fw-semibold">{isProduct ? record.nombre : record.titulo}</span></div></td>
          <td>{record.categoria}</td><td className="text-nowrap">{isProduct ? (Number.isFinite(record.precio) ? formatCLP(record.precio) : "—") : record.fecha}</td>
          {isProduct && <td>{record.stock}</td>}
          <td><span className={`badge ${record.active === false || (localNews || (managedInventory && isLocal(record))) ? "bg-secondary-subtle text-secondary" : "bg-success-subtle text-success"}`}>{record.active === false ? "Archivado" : localNews || (managedInventory && isLocal(record)) ? "Local" : "Publicado"}</span></td>
          <td>{readOnly ? <button className="btn btn-sm btn-outline-primary" onClick={() => setDetail(record)}>Ver detalle</button> : localNews ? <button type="button" className="btn btn-sm btn-outline-primary"
              onClick={() => { setForm({ titulo: record.titulo, categoria: record.categoria, texto: record.texto, imagen: record.imagen }); setMessage(null); }}>Publicar copia</button> : <div className="d-flex gap-2"><button className="btn btn-sm btn-outline-primary" onClick={() => { setForm({ ...record }); setMessage(null); }}>Editar</button>
            <button className="btn btn-sm btn-outline-secondary" onClick={() => record.active === false ? toggle(record) : setPending(record)}>{record.active === false ? "Restaurar" : "Archivar"}</button></div>}</td>
        </tr>)}</tbody>
      </table>
    </div></div>
    {detail && <Dialog title={detail.nombre} onClose={() => setDetail(null)}>
      <dl className="mb-0">
        <dt>Categoría</dt><dd>{detail.categoria}</dd>
        <dt>Descripción</dt><dd>{detail.descripcion || "Sin descripción"}</dd>
        <dt>Precio</dt><dd>{Number.isFinite(detail.precio) ? formatCLP(detail.precio) : "Sin tarifa"}</dd>
        <dt>Stock</dt><dd>{detail.stock}</dd>
        {detail.capacidad && <><dt>Capacidad</dt><dd>{detail.capacidad} personas</dd></>}
      </dl>
    </Dialog>}
    {pending && <ConfirmDialog title={isProduct ? "Archivar producto" : "Archivar noticia"} confirmLabel="Sí, archivar" onClose={() => setPending(null)} onConfirm={() => { toggle(pending); setPending(null); }}>
      <p>¿Quieres archivar <strong>{pending.nombre || pending.titulo}</strong>?</p><p className="text-muted mb-0">Se ocultará del sitio. Puedes restaurarlo desde administración.{isProduct ? " Las reservas anteriores conservarán su detalle." : ""}</p>
    </ConfirmDialog>}
  </>;
}
