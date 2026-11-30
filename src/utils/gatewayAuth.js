const SESSION_KEY = "aacm_gateway_session";
const emptySession = { user: null, users: [], token: null };
const profilePath = "/api/v1/usuarios/perfil";
const roles = { ADMIN: "admin", ENCARGADO: "encargado", USER: "user" };

export function createGatewayAuth(storage, request = fetch) {
  async function api(path, options) {
    let response;
    try {
      response = await request(path, options);
    } catch {
      throw new Error("No se pudo conectar con el Gateway. Intenta nuevamente.");
    }
    if (response.status === 502 || response.status === 504) {
      throw new Error("El Gateway de AACM no pudo responder. Revisa el backend o el túnel SSH.", { cause: response.status });
    }
    if (!response.ok) {
      let status = response.status;
      if (path === profilePath && status === 500) {
        const error = await response.json().catch(() => null);
        if (/request method 'GET' is not supported|no static resource api\/v1\/usuarios\/perfil|failed to convert.*perfil/i.test(error?.message || "")) status = 404;
      }
      if (path === "/api/v1/usuarios") {
        const messages = {
          400: "Revisa el RUT, el correo y los demás datos del registro.",
          409: "El RUT o el correo ya está registrado.",
        };
        throw new Error(messages[response.status] || "No se pudo crear la cuenta. Intenta nuevamente.");
      }
      const message = response.status === 401 && path === "/api/v1/auth/login"
        ? "Correo o contraseña incorrectos."
        : path === profilePath && options.method === "PUT"
          ? status === 404 ? "Actualiza el servicio de usuarios para guardar el perfil." : "No se pudo guardar el perfil. Revisa los datos o vuelve a iniciar sesión."
          : "No se pudo completar el inicio de sesión. Intenta nuevamente.";
      throw new Error(message, { cause: status });
    }
    return response.json();
  }

  function snapshot({ cuenta: account, perfil }, token) {
    return {
      user: {
        ...perfil,
        id: account.id,
        nombre: perfil?.nombre || account.nombre,
        correo: account.email,
        run: account.rut,
        role: roles[account.rolUsuario] ?? "user",
      },
      users: [],
      token,
    };
  }

  async function profile({ email, token }) {
    const options = { headers: { Authorization: `Bearer ${token}` } };
    try {
      return snapshot(await api(profilePath, options), token);
    } catch (error) {
      if (error.cause !== 404) throw error;
      const cuenta = await api(`/api/v1/usuarios/buscar/email/${encodeURIComponent(email)}`, options);
      return snapshot({ cuenta }, token);
    }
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
    async register({ run, nombre, apellidos, correo, password, fechaNac, region, comuna, direccion, telefono }) {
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
          ...(region && { perfil: { nombre, apellidos, fechaNac: fechaNac || null, region, comuna, direccion, telefono } }),
        }),
      });
      return emptySession;
    },
    async updateProfile(_id, data) {
      const { token } = JSON.parse(storage.getItem(SESSION_KEY) || "{}");
      if (!token) throw new Error("Tu sesión venció. Vuelve a iniciar sesión.");
      const { correo, ...perfil } = data;
      const next = snapshot(await api(profilePath, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ correo, perfil: { ...perfil, fechaNac: perfil.fechaNac || null } }),
      }), token);
      storage.setItem(SESSION_KEY, JSON.stringify({ email: next.user.correo, token }));
      return next;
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

export async function listGatewayUsers(token, signal) {
  const response = await fetch("/api/v1/usuarios", { headers: { Authorization: "Bearer " + token }, signal });
  if (!response.ok) throw new Error("No se pudieron cargar los usuarios registrados.");
  const accounts = await response.json();
  return accounts.map((account) => ({
    id: account.id, nombre: account.nombre, correo: account.email, run: account.rut,
    comuna: account.comuna, role: roles[account.rolUsuario] ?? "user",
  }));
}

export async function changeGatewayRole(id, role, token) {
  const response = await fetch("/api/v1/usuarios/" + encodeURIComponent(id) + "/rol", {
    method: "PUT",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ rol: role === "encargado" ? "ENCARGADO" : "USER" }),
  });
  if (!response.ok) throw new Error("No se pudo cambiar el rol de la cuenta.");
}
