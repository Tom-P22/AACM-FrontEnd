import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { REGIONES_COMUNAS } from "../data/products";
import { ProfileInfractions } from "../components/Infractions";
import Avatar from "../components/Avatar";
import { DEFAULT_AVATAR, MAX_AVATAR_BYTES } from "../utils/avatar.js";
import { roleLabel } from "../utils/permissions.js";
import { fechaMaxima18Anos } from "../utils/validations";
import { solicitar, tipos } from "../utils/gatewaySolicitudes";

const benefitColors = {
  COLEGIO: "bg-primary-subtle text-primary-emphasis",
  EMPRESA_PRIVADA: "bg-info-subtle text-info-emphasis",
  FUNDACION_BENEFICA: "bg-warning-subtle text-warning-emphasis",
  TERCERA_EDAD: "bg-success-subtle text-success-emphasis",
};

function ProfileBenefit({ token }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!token) return;
    let active = true;
    solicitar(token, "/descuento")
      .then((value) => { if (active) setResult({ token, value }); })
      .catch(() => { if (active) setResult({ token, error: true }); });
    return () => { active = false; };
  }, [token]);
  const current = result?.token === token ? result : null;
  const benefit = current?.value;
  const name = !token ? "Ninguno" : !current ? "Consultando…" : current.error ? "Sin conexión" :
    benefit.tipo ? tipos[benefit.tipo] : benefit.porcentaje ? "Aprobado" : "Ninguno";
  return <div className={("rounded-pill px-3 py-2 mb-3 small fw-semibold " + (benefitColors[benefit?.tipo] || "bg-secondary-subtle text-secondary-emphasis"))}>
    Beneficio activo: {name}{benefit?.porcentaje ? " · " + benefit.porcentaje + "%" : ""}
  </div>;
}

function ProfileForm({ user, updateProfile, token }) {
  const [form, setForm] = useState(() => ({
    nombre: user.nombre || "", apellidos: user.apellidos || "", correo: user.correo || "", fechaNac: user.fechaNac || "",
    region: user.region || "", comuna: user.comuna || "", direccion: user.direccion || "",
    telefono: user.telefono || "", deporteFavorito: user.deporteFavorito || "",
    avatar: user.avatar || DEFAULT_AVATAR,
  }));
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [editing, setEditing] = useState(false);
  const reset = () => {
    setForm(Object.fromEntries(Object.keys(form).map((key) => [key, user[key] || (key === "avatar" ? DEFAULT_AVATAR : "")])));
    setMessage(null);
  };

  const selectPhoto = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > MAX_AVATAR_BYTES) {
      setMessage({ success: false, text: "Selecciona una foto PNG, JPG o WebP de hasta 300 KB." });
      return;
    }
    setReadingPhoto(true);
    const reader = new FileReader();
    reader.onload = () => { setForm((prev) => ({ ...prev, avatar: reader.result })); setMessage(null); setReadingPhoto(false); };
    reader.onerror = () => { setMessage({ success: false, text: "No se pudo leer la foto." }); setReadingPhoto(false); };
    reader.readAsDataURL(file);
  };

  const change = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value, ...(name === "region" ? { comuna: "" } : {}) }));
    setMessage(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage(null);
    const result = await updateProfile(form);
    setSaving(false);
    setMessage({ success: result.success, text: result.success ? "Perfil actualizado correctamente." : result.message });
    if (result.success) {
      setForm((prev) => Object.fromEntries(Object.keys(prev).map((key) => [key, result.user[key] || ""])));
      setEditing(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row g-4">
      <aside className="col-lg-4">
        <div className="card border-0 shadow-sm p-4 text-center">
          <div className="mx-auto mb-3"><Avatar src={form.avatar} name={user.nombre} size={112} /></div>
          <h1 className="h4 fw-bold mb-1">{user.nombre} {user.apellidos}</h1>
          <p className="text-muted mb-2" style={{ overflowWrap: "anywhere" }}>{user.correo}</p>
          <span className="badge bg-primary-subtle text-primary align-self-center">{roleLabel(user.role)}</span>
          <hr />
          <ProfileBenefit token={token} />
          {token && <ProfileInfractions token={token} />}
          <Link to="/mis-reservas" className="btn btn-outline-primary">Ver mis reservas</Link>
          {token && <Link to="/solicitudes?nueva=beneficio" className="btn btn-outline-primary mt-2">Solicitar beneficio</Link>}
        </div>
      </aside>
      <div className="col-lg-8">
      <div className="card border-0 shadow-sm p-4">
        <h2 className="h4 fw-bold">Información personal</h2>
        <p className="text-muted">Tu información personal y tus datos de contacto.</p>
        <div className="bg-light rounded p-3 mb-4">
          <div><strong>RUT:</strong> {user.run}</div>
          <div><strong>Fecha de nacimiento:</strong> {user.fechaNac || "Sin registrar"}</div>
        </div>

        {message && <div className={`alert ${message.success ? "alert-success" : "alert-danger"}`} role="alert">{message.text}</div>}

        {!editing && <>
          <dl className="row g-3 mb-0">
            {[["Correo", user.correo], ["Región", user.region], ["Comuna", user.comuna], ["Dirección", user.direccion], ["Teléfono", user.telefono], ["Deporte favorito", user.deporteFavorito]].map(([label, value]) =>
              <div key={label} className="col-md-6"><dt className="small text-muted fw-normal">{label}</dt><dd className="fw-semibold mb-1" style={{ overflowWrap: "anywhere" }}>{value || "Sin registrar"}</dd></div>)}
          </dl>
          {updateProfile && <button className="btn btn-primary align-self-start mt-4" onClick={() => { reset(); setEditing(true); }}>Editar perfil</button>}
        </>}
        {editing && <form onSubmit={submit}>
          <fieldset disabled={saving || readingPhoto}>
            <div className="d-flex align-items-center gap-4 flex-wrap border-bottom pb-4 mb-4">
              <Avatar src={form.avatar} name={user.nombre} size={104} />
              <div className="flex-grow-1">
                <label htmlFor="perfil-foto" className="form-label d-block small">Foto de perfil</label>
                <input id="perfil-foto" type="file" accept="image/png,image/jpeg,image/webp" className="form-control form-control-sm" onChange={selectPhoto} />
                <div className="d-flex align-items-center gap-3 mt-2"><small className="text-muted">PNG, JPG o WebP · Máximo 300 KB</small>
                  <button type="button" className="btn btn-link btn-sm p-0" onClick={() => { setForm((prev) => ({ ...prev, avatar: DEFAULT_AVATAR })); setMessage(null); }}>Restablecer foto</button>
                </div>
              </div>
            </div>
            <div className="row g-3">
              {[
                ["nombre", "Nombre", "text", "given-name"],
                ["apellidos", "Apellidos", "text", "family-name"],
                ["correo", "Correo electrónico", "email", "email"],
              ].map(([name, label, type, autoComplete]) => (
                <div className="col-md-6" key={name}>
                  <label htmlFor={`perfil-${name}`} className="form-label fw-semibold">{label} *</label>
                  <input id={`perfil-${name}`} name={name} type={type} autoComplete={autoComplete}
                    className="form-control" value={form[name]} onChange={change} required />
                </div>
              ))}
              <div className="col-md-6">
                <label htmlFor="perfil-fechaNac" className="form-label fw-semibold">Fecha de nacimiento</label>
                <input id="perfil-fechaNac" name="fechaNac" type="date" autoComplete="bday" max={fechaMaxima18Anos()} className="form-control" value={form.fechaNac} onChange={change} />
              </div>
              <div className="col-md-6">
                <label htmlFor="perfil-region" className="form-label fw-semibold">Región *</label>
                <select id="perfil-region" name="region" className="form-select" value={form.region} onChange={change} required>
                  <option value="">Selecciona una región</option>
                  {Object.keys(REGIONES_COMUNAS).map((region) => <option key={region}>{region}</option>)}
                </select>
              </div>
              <div className="col-md-6">
                <label htmlFor="perfil-comuna" className="form-label fw-semibold">Comuna *</label>
                <select id="perfil-comuna" name="comuna" className="form-select" value={form.comuna} onChange={change} required disabled={!form.region}>
                  <option value="">Selecciona una comuna</option>
                  {(REGIONES_COMUNAS[form.region] || []).map((comuna) => <option key={comuna}>{comuna}</option>)}
                </select>
              </div>
              <div className="col-md-6">
                <label htmlFor="perfil-direccion" className="form-label fw-semibold">Dirección *</label>
                <input id="perfil-direccion" name="direccion" autoComplete="street-address" className="form-control" value={form.direccion} onChange={change} required />
              </div>
              <div className="col-md-6">
                <label htmlFor="perfil-telefono" className="form-label fw-semibold">Teléfono</label>
                <input id="perfil-telefono" name="telefono" type="tel" autoComplete="tel" className="form-control" placeholder="+56 9 1234 5678" value={form.telefono} onChange={change} />
              </div>
              <div className="col-md-6">
                <label htmlFor="perfil-deporte" className="form-label fw-semibold">Deporte favorito</label>
                <input id="perfil-deporte" name="deporteFavorito" className="form-control" value={form.deporteFavorito} onChange={change} />
              </div>
            </div>
            <button className="btn btn-primary fw-bold mt-4" type="submit">{saving ? "Guardando…" : "Guardar cambios"}</button>
            <button className="btn btn-outline-secondary mt-4 ms-2" type="button" onClick={() => { reset(); setEditing(false); }}>Cancelar</button>
          </fieldset>
        </form>}
      </div>
      </div></div>
    </div>
  );
}

export default function Perfil() {
  const { user, updateProfile, token, usesBackend } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "encargado") return <Navigate to="/admin" replace />;
  return <ProfileForm key={user.id} user={user} updateProfile={updateProfile} token={usesBackend ? token : null} />;
}
