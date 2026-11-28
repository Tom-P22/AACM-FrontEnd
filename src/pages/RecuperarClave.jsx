import { useState } from "react";
import { Link, useLocation } from "react-router-dom";

export default function RecuperarClave() {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (token && password !== confirmation) {
      setNotice({ ok: false, text: "Las contraseñas deben coincidir." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const action = token ? "restablecer" : "solicitar";
      const response = await fetch(`/api/v1/usuarios/credenciales/${action}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(token ? { token, password } : { correo: email }),
      });
      if (!response.ok) {
        throw new Error(response.status === 503 ? "El envío de correos de recuperación aún no está habilitado."
          : token ? "El enlace venció, es inválido o la contraseña no cumple los requisitos." : "No se pudo procesar la solicitud.");
      }
      setNotice({ ok: true, text: token ? "Contraseña actualizada. Ya puedes iniciar sesión."
        : "Si el correo corresponde a una cuenta activa, recibirás un enlace de recuperación." });
    } catch (error) { setNotice({ ok: false, text: error.message }); }
    finally { setBusy(false); }
  }
  return <main className="container py-5">
    <div className="card shadow-sm p-4 mx-auto" style={{ maxWidth: 460 }}>
      <h1 className="h4 fw-bold">{token ? "Crear nueva contraseña" : "Recuperar contraseña"}</h1>
      {notice && <p className={`alert ${notice.ok ? "alert-success" : "alert-warning"}`} role="status">{notice.text}</p>}
      {!notice?.ok && <form onSubmit={submit}>
        {token ? <>
          <label className="form-label" htmlFor="clave-nueva">Nueva contraseña</label>
          <input id="clave-nueva" type="password" autoComplete="new-password" className="form-control mb-3" required minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} />
          <label className="form-label" htmlFor="clave-confirmacion">Repite la contraseña</label>
          <input id="clave-confirmacion" type="password" autoComplete="new-password" className="form-control mb-3" required minLength={8} maxLength={72} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
        </> : <>
          <label className="form-label" htmlFor="recuperar-email">Correo electrónico</label>
          <input id="recuperar-email" type="email" autoComplete="email" className="form-control mb-3" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </>}
        <button type="submit" className="btn btn-primary w-100" disabled={busy}>{token ? "Guardar contraseña" : "Enviar enlace"}</button>
      </form>}
      <Link to="/login" className="mt-3">Volver al inicio de sesión</Link>
    </div>
  </main>;
}
