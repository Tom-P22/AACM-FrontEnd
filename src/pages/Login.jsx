import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { EXAMPLE_ACCOUNTS } from "../data/accounts.js";
import { hasPermission, roleLabel } from "../utils/permissions.js";
import { isWebpayOrder } from "../utils/gatewayWebpay";

function Login() {
  const { login, user, usesBackend } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const destination = (account) => {
    if (usesBackend && isWebpayOrder(state?.webpayOrder)) return `/carrito?webpay=${state.webpayOrder}`;
    if (state?.returnToCart) return "/carrito";
    if (state?.returnToCatalog === true) return "/productos";
    return hasPermission(account, "admin:access") ? "/admin" : "/perfil";
  };
  if (user) return <Navigate to={destination(user)} replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);
    const result = await login(correo, password);
    setSubmitting(false);
    if (result.success) {
      navigate(destination(result.user), { replace: true });
    } else {
      setError(result.message);
    }
  };

  return (
    <div className="container py-5">
      <div className="card shadow-sm p-4 mx-auto" style={{ maxWidth: "450px" }}>
        <div className="text-center mb-3">
          <i className="fa-solid fa-user-circle display-4 text-primary"></i>
          <h2 className="h4 fw-bold mt-2">Iniciar Sesión</h2>
          <p className="text-muted small">
            Ingresa a tu cuenta institucional o vecinal
          </p>
        </div>

        {state?.registered && <div className="alert alert-success" role="status">Cuenta creada. Ya puedes iniciar sesión.</div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {usesBackend && <Link to="/recuperar-clave" className="d-block mb-3">Olvidé mi contraseña</Link>}
        <form id="form-login" onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="login-correo" className="form-label fw-semibold">
              Correo Electrónico *
            </label>
            <input
              type="email"
              id="login-correo"
              className="form-control"
              placeholder="usuario@gmail.com"
              name="correo"
              autoComplete="username"
              value={correo}
              onChange={(event) => setCorreo(event.target.value)}
              required
              disabled={submitting}
            />
            <div className="text-danger small mt-1" id="err-login-correo"></div>
          </div>

          <div className="mb-3">
            <label htmlFor="login-password" className="form-label fw-semibold">
              Contraseña *
            </label>
            <input
              type="password"
              id="login-password"
              className="form-control"
              placeholder="••••••••"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              disabled={submitting}
            />
            <div
              className="text-danger small mt-1"
              id="err-login-password"
            ></div>
          </div>

          <button type="submit" className="btn btn-primary w-100 fw-bold" disabled={submitting}>
            {submitting ? "Ingresando…" : "Ingresar"}
          </button>
        </form>
        {!usesBackend && <details className="border-top pt-3 mt-3 example-accounts">
          <summary className="fw-semibold text-primary">Accesos disponibles</summary>
          <div className="d-grid gap-2 mt-3">{EXAMPLE_ACCOUNTS.map((account) => <div key={account.correo} className="rounded border p-3">
            <span className="badge bg-primary-subtle text-primary mb-2">{roleLabel(account.role)}</span>
            <div className="small">{account.correo}</div><div className="small text-muted">Contraseña: {account.password}</div>
            <button type="button" className="btn btn-outline-primary btn-sm mt-2" disabled={submitting} onClick={() => { setCorreo(account.correo); setPassword(account.password); setError(""); }}>Usar cuenta de {roleLabel(account.role).toLowerCase()}</button>
          </div>)}</div>
        </details>}

        <div className="text-center mt-3 small">
          ¿No tienes cuenta?{" "}
          <Link to="/registro" className="text-primary fw-bold">
            Regístrate aquí
          </Link>
        </div>
      </div>
    </div>
  );
}

export default Login;
