const SESSION_KEY = "aacm_gateway_session";
const emptySession = { user: null, users: [], token: null };

export function createGatewayAuth(storage, request = fetch) {
  async function api(path, options) {
    let response;
    try {
      response = await request(path, options);
    } catch {
      throw new Error("No se pudo conectar con el Gateway. Intenta nuevamente.");
    }
    if (!response.ok) {
      if (path === "/api/v1/usuarios") {
        const messages = {
          400: "Revisa el RUT, el correo y los demás datos del registro.",
          409: "El RUT o el correo ya está registrado.",
        };
        throw new Error(messages[response.status] || "No se pudo crear la cuenta. Intenta nuevamente.");
      }
      const message = response.status === 401 && path === "/api/v1/auth/login"
        ? "Correo o contraseña incorrectos."
        : "No se pudo completar el inicio de sesión. Intenta nuevamente.";
      throw new Error(message, { cause: response.status });
    }
    return response.json();
  }

  async function profile({ email, token }) {
    const account = await api(`/api/v1/usuarios/buscar/email/${encodeURIComponent(email)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return {
      user: {
        id: account.id,
        nombre: account.nombre,
        correo: account.email,
        run: account.rut,
        role: account.rolUsuario === "ADMIN" ? "admin" : "user",
      },
      users: [],
      token,
    };
  }

  return {
    async load() {
      let session;
      try {
        session = JSON.parse(storage.getItem(SESSION_KEY));
      } catch {
        storage.removeItem(SESSION_KEY);
        return emptySession;
      }
      if (!session?.token || !session?.email) return emptySession;
      try {
        return await profile(session);
      } catch (error) {
        if (![401, 403, 404].includes(error.cause)) throw error;
        storage.removeItem(SESSION_KEY);
        return emptySession;
      }
    },
    async register({ run, nombre, apellidos, correo, password }) {
      const email = correo.trim().toLowerCase();
      await api("/api/v1/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rut: run,
          nombre: [nombre, apellidos].filter(Boolean).join(" "),
          email,
          password,
          tipoUsuario: "PERSONA_NATURAL",
          rolUsuario: "USER",
        }),
      });
      return emptySession;
    },
    async login(correo, password) {
      const email = correo.trim().toLowerCase();
      const { token } = await api("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (typeof token !== "string" || !token) throw new Error("El Gateway no devolvió un token de sesión.");
      const session = { email, token };
      const next = await profile(session);
      storage.setItem(SESSION_KEY, JSON.stringify(session));
      return next;
    },
    logout() {
      storage.removeItem(SESSION_KEY);
    },
  };
}
