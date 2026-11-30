import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useContent } from "../context/catalogContext.js";
import { useReservations } from "../context/ReservationContext";
import Header from "../components/layout/Header";
import Footer from "../components/layout/Footer";
import ReservationList from "../components/ReservationList";
import ContentManager from "../components/admin/ContentManager";
import StatCard from "../components/ui/StatCard";
import Avatar from "../components/Avatar";
import { roleLabel } from "../utils/permissions.js";
import ReportsPanel from "../components/admin/ReportsPanel";
import CourtRatings from "../components/admin/CourtRatings";
import { InfractionsPanel } from "../components/Infractions";
import ManageBenefit from "../components/admin/ManageBenefit";
import MessagesPanel from "../components/admin/MessagesPanel";
import { matchesQuery } from "../utils/filters.js";
import { RequestList } from "./Solicitudes";
import MunicipalBookings from "../components/admin/MunicipalBookings";
import { countConfirmedBookings } from "../utils/gatewayReservas";
import { changeGatewayRole, listGatewayUsers } from "../utils/gatewayAuth";

export default function Admin() {
  const { users, user, token, usesBackend, isAuthenticated, canAccessAdmin, can } = useAuth();
  const { products, news } = useContent();
  const { reservations, cancelReservation, messages } = useReservations();
  const [tab, setTab] = useState("dashboard");
  const [notice, setNotice] = useState(null);
  const [userQuery, setUserQuery] = useState("");
  const [confirmed, setConfirmed] = useState(null);
  const [changingRole, setChangingRole] = useState(null);
  const [benefitAccount, setBenefitAccount] = useState(null);
  const canManageBenefits = usesBackend && user?.role === "admin";
  const [directory, setDirectory] = useState(null);
  const [directoryError, setDirectoryError] = useState("");
  const [directoryRetry, setDirectoryRetry] = useState(0);
  const [consultationSource, setConsultationSource] = useState("municipal");
  const canLoadDirectory = usesBackend && isAuthenticated && canAccessAdmin && can("users:read");
  useEffect(() => {
    if (!canLoadDirectory || !token) return;
    const controller = new AbortController();
    listGatewayUsers(token, controller.signal)
      .then((result) => { if (!controller.signal.aborted) { setDirectory({ token, result }); setDirectoryError(""); } })
      .catch((error) => { if (!controller.signal.aborted) setDirectoryError(error.message); });
    return () => controller.abort();
  }, [canLoadDirectory, directoryRetry, token]);
  useEffect(() => {
    if (!usesBackend || !token || tab !== "dashboard" || user?.role !== "admin") return;
    const request = new AbortController();
    countConfirmedBookings(token, request.signal)
      .then((count) => { if (!request.signal.aborted) setConfirmed(count); })
      .catch(() => { if (!request.signal.aborted) setConfirmed(null); });
    return () => request.abort();
  }, [usesBackend, token, tab, user?.role]);
  const loaded = directory?.token === token && directory !== null;
  const allUsers = usesBackend ? (loaded ? directory.result : []) : users;
  const visibleUsers = allUsers.filter((account) => matchesQuery(userQuery, [account.nombre, account.apellidos, account.correo, account.run]));

  if (!isAuthenticated || !canAccessAdmin) return <div className="min-vh-100 bg-light"><Header /><main className="container py-5 text-center">
    <h1 className="h3">{isAuthenticated ? "Acceso restringido" : "Debes iniciar sesión para acceder al panel"}</h1>
    <p className="text-muted">{isAuthenticated ? "Tu cuenta no tiene permisos de administración." : "Ingresa con una cuenta autorizada para continuar."}</p>
    <Link to={isAuthenticated ? "/" : "/login"} className="btn btn-primary">{isAuthenticated ? "Volver al inicio" : "Ir a Login"}</Link>
  </main></div>;

  const tabs = [
    { id: "dashboard", label: "Resumen", icon: "fa-chart-line" },
    { id: "productos", label: "Productos y canchas", icon: "fa-boxes-stacked", permission: "products:read" },
    { id: "noticias", label: "Noticias", icon: "fa-newspaper", permission: "news:write" },
    { id: "usuarios", label: "Usuarios", icon: "fa-users", permission: "users:read" },
    { id: "ordenes", label: "Reservas", icon: "fa-calendar-check", permission: "reservations:read" },
    ...(usesBackend && user.role === "admin" ? [
      { id: "reportes", label: "Reportes", icon: "fa-chart-column" },
      { id: "puntajes", label: "Puntaje de canchas", icon: "fa-star" },
      { id: "infractores", label: "Usuarios infractores", icon: "fa-user-shield", permission: "users:read" },
    ] : []),
    { id: "consultas", label: "Consultas", icon: "fa-envelope", permission: "messages:read" },
  ].filter((item) => (!item.permission || can(item.permission)) && (item.id !== "dashboard" || user.role !== "encargado"));
  const activeTab = tabs.some((item) => item.id === tab) ? tab : tabs[0].id;
  const handleCancel = (id) => {
    const result = cancelReservation(id);
    setNotice({ success: result.success, message: result.success ? "Reserva cancelada." : result.message });
  };

  async function changeRole(account, role) {
    setChangingRole(account.id);
    try {
      await changeGatewayRole(account.id, role, token);
      setDirectory((prev) => prev && ({ ...prev, result: prev.result.map((entry) => entry.id === account.id ? { ...entry, role } : entry) }));
      setNotice({ success: true, message: "Rol actualizado. La cuenta debe volver a iniciar sesión." });
    } catch (error) { setNotice({ success: false, message: error.message }); }
    finally { setChangingRole(null); }
  }

  return <div className="min-vh-100 bg-light d-flex flex-column">
    <Header />
    <main className="container py-4 py-lg-5 flex-grow-1 admin-shell">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div><p className="text-primary small fw-bold text-uppercase mb-1">Deportes San Miguel</p><h1 className="h3 fw-bold mb-1">Panel de administración</h1><p className="text-muted mb-0">Gestiona los recintos, las noticias y la comunidad.</p></div>
        <div className="d-flex align-items-center gap-3"><Avatar src={user.avatar} name={user.nombre} /><div><div className="fw-semibold">{user.nombre} {user.apellidos}</div><span className="badge bg-primary-subtle text-primary">{roleLabel(user.role)}</span></div></div>
      </div>
      <nav className="admin-tabs card border-0 shadow-sm mb-4 p-2" aria-label="Secciones de administración">
        <div className="nav nav-pills gap-1 flex-nowrap overflow-auto">{tabs.map((item) => <button key={item.id} type="button"
          className={`nav-link text-nowrap ${activeTab === item.id ? "active" : "text-body-secondary"}`} aria-current={activeTab === item.id ? "page" : undefined}
          onClick={() => { setTab(item.id); setNotice(null); }}><i className={`fa-solid ${item.icon} me-2`}></i>{item.label}</button>)}</div>
      </nav>
      {notice && <p className={`alert ${notice.success ? "alert-success" : "alert-danger"}`} role="alert">{notice.message}</p>}
      {activeTab === "dashboard" && <>
        <h2 className="h4 fw-bold mb-4">Resumen general</h2>
        <div className="row g-3 mb-4">
          <div className="col-sm-6 col-xl-3"><StatCard icon="fa-volleyball" color="primary" number={products.filter((item) => item.active !== false).length} label="Productos publicados" /></div>
          <div className="col-sm-6 col-xl-3"><StatCard icon="fa-newspaper" color="info" number={news.filter((item) => item.active !== false).length} label="Noticias publicadas" /></div>
          {can("users:read") && <div className="col-sm-6 col-xl-3"><StatCard icon="fa-users" color="success" number={usesBackend && !loaded ? "—" : allUsers.length} label="Usuarios registrados" /></div>}
          {can("reservations:manage") && <div className="col-sm-6 col-xl-3"><StatCard icon="fa-calendar-check" color="warning" number={usesBackend ? (confirmed ?? "—") : reservations.filter((item) => item.status === "confirmada").length} label="Reservas confirmadas" /></div>}
        </div>
        <div className="card border-0 shadow-sm p-4"><h3 className="h5 fw-bold">Tu espacio de gestión</h3><p className="text-muted mb-3">Selecciona una sección para administrar el contenido al que tu cuenta tiene acceso.</p>
          <div className="d-flex flex-wrap gap-2">{tabs.filter((item) => item.id !== "dashboard").map((item) => <button key={item.id} className="btn btn-outline-primary" onClick={() => setTab(item.id)}>{item.label}</button>)}</div>
        </div>
      </>}
      {activeTab === "productos" && can("products:read") && <ContentManager key="products" type="products" readOnly={!can("products:write")} />}
      {activeTab === "noticias" && can("news:write") && <ContentManager key="news" type="news" />}
      {activeTab === "usuarios" && can("users:read") && <>
        <h2 className="h4 fw-bold mb-4">Usuarios registrados</h2>
        {usesBackend && !loaded && !directoryError && <p role="status">Cargando usuarios.</p>}
        {usesBackend && directoryError && <p className="alert alert-warning" role="alert">{directoryError} <button className="btn btn-link" onClick={() => { setDirectoryError(""); setDirectoryRetry((n) => n + 1); }}>Reintentar</button></p>}
        <div className="mb-3"><label htmlFor="usuario-buscar" className="form-label">Buscar nombre, correo o RUT</label><input id="usuario-buscar" type="search" className="form-control" value={userQuery} onChange={(event) => setUserQuery(event.target.value)} /></div>
        <div className="card border-0 shadow-sm overflow-hidden"><div className="table-responsive"><table className="table align-middle mb-0 admin-table">
          <thead className="table-light"><tr><th scope="col">Usuario</th><th scope="col">RUT</th><th scope="col">Correo</th><th scope="col">Comuna</th><th scope="col">Permisos</th>{canManageBenefits && <th scope="col">Beneficios</th>}</tr></thead>
          <tbody>{visibleUsers.map((account) => <tr key={account.id}><td><div className="d-flex gap-2 align-items-center"><Avatar src={account.avatar} name={account.nombre} size={36} /><span>{account.nombre} {account.apellidos}</span></div></td><td>{account.run}</td><td>{account.correo}</td><td>{account.comuna || (account.id === user.id && user.comuna) || "—"}</td><td>{canManageBenefits && account.role !== "admin" ?
              <select className="form-select form-select-sm" aria-label={"Rol de " + account.nombre} value={account.role}
                disabled={changingRole !== null} onChange={(event) => changeRole(account, event.target.value)}>
                <option value="user">Vecino</option><option value="encargado">Encargado de recinto</option>
              </select> : <span className="badge bg-primary-subtle text-primary">{roleLabel(account.role)}</span>}</td>
            {canManageBenefits && <td><button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setBenefitAccount(account)}>Gestionar beneficios</button></td>}</tr>)}</tbody>
        </table></div></div>
        {canManageBenefits && benefitAccount && <ManageBenefit key={benefitAccount.id} account={benefitAccount} token={token} onClose={() => setBenefitAccount(null)} />}
        {visibleUsers.length === 0 && (!usesBackend || loaded) && <p className="text-muted mt-3">No hay usuarios que coincidan con la búsqueda.</p>}
      </>}
      {activeTab === "ordenes" && can("reservations:read") && <>
        <h2 className="h4 fw-bold mb-4">Reservas</h2>
        {usesBackend ? <MunicipalBookings key={token} token={token} canCancel={can("reservations:manage")} users={allUsers} />
          : <ReservationList reservations={reservations} onCancel={handleCancel} showCustomer />}
      </>}
      {activeTab === "reportes" && <ReportsPanel token={token} user={user} />}
      {activeTab === "puntajes" && <CourtRatings token={token} />}
      {activeTab === "infractores" && <InfractionsPanel token={token} users={allUsers} />}
      {activeTab === "consultas" && can("messages:read") && <>
        <h2 className="h4 fw-bold mb-4">Consultas recibidas</h2>
        {usesBackend && user.role === "admin" ? <>
          {messages.length > 0 && <div className="mb-3">
            <label htmlFor="consultas-origen" className="form-label">Origen de las consultas</label>
            <select id="consultas-origen" className="form-select w-auto" value={consultationSource} onChange={(event) => setConsultationSource(event.target.value)}>
              <option value="municipal">Solicitudes de vecinos</option>
              <option value="local">Consultas de este navegador</option>
            </select>
          </div>}
          {consultationSource === "local" && messages.length > 0 ? <MessagesPanel /> : <RequestList token={token} users={allUsers} admin />}
        </> : <MessagesPanel />}
      </>}
    </main>
    <Footer />
  </div>;
}
