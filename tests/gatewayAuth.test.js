import assert from "node:assert/strict";
import { test } from "vitest";
import { createGatewayAuth } from "../src/utils/gatewayAuth.js";

function createStorage() {
  const entries = new Map();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
}

test("el login usa el Gateway, consulta el perfil y restaura la sesión", async () => {
  const storage = createStorage();
  const requests = [];
  const request = async (url, options) => {
    requests.push({ url, ...options });
    return Response.json(options.method === "POST" ? { token: "test-token" } : {
      cuenta: { id: 1, email: "vecino@example.com", nombre: "Usuario de prueba", rut: "12345678-5", rolUsuario: "USER" },
      perfil: { region: "Región Metropolitana de Santiago", comuna: "San Miguel" },
    });
  };
  const auth = createGatewayAuth(storage, request);

  const session = await auth.login(" Vecino@example.com ", "test-password");
  assert.equal(session.user.id, 1);
  assert.equal(session.user.role, "user");
  assert.equal(session.token, "test-token");
  assert.deepEqual(requests[0], {
    url: "/api/v1/auth/login",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"email":"vecino@example.com","password":"test-password"}',
  });
  assert.deepEqual(requests[1], {
    url: "/api/v1/usuarios/perfil",
    headers: { Authorization: "Bearer test-token" },
  });
  assert.deepEqual(await createGatewayAuth(storage, request).load(), session);

  auth.logout();
  assert.equal((await auth.load()).user, null);
  assert.equal(requests.length, 3);
});

test("un 401 de login muestra el error y no crea sesión", async () => {
  const auth = createGatewayAuth(createStorage(), async () => new Response(null, { status: 401 }));
  await assert.rejects(auth.login("vecino@example.com", "incorrecta"), /Correo o contraseña incorrectos/);
  assert.equal((await auth.load()).user, null);
});

test("conserva el inicio de sesión mientras se despliega la ruta de perfil", async () => {
  const auth = createGatewayAuth(createStorage(), async (url) => {
    if (url.endsWith("/login")) return Response.json({ token: "test-token" });
    if (url.endsWith("/perfil")) return Response.json({ message: "Request method 'GET' is not supported" }, { status: 500 });
    return Response.json({ id: 1, nombre: "Ana Pérez", email: "vecino@example.com", rolUsuario: "USER" });
  });
  assert.equal((await auth.login("vecino@example.com", "test-password")).user.nombre, "Ana Pérez");
});

test("el registro envía el contrato de vecino y deja el inicio de sesión disponible", async () => {
  const storage = createStorage();
  const auth = createGatewayAuth(storage, async (path, options) => {
    assert.equal(path, "/api/v1/usuarios");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), {
      rut: "123456785",
      nombre: "Ana Pérez",
      email: "vecino@example.com",
      password: "ClaveDePrueba",
      tipoUsuario: "PERSONA_NATURAL",
      rolUsuario: "USER",
    });
    return Response.json({ id: 14 }, { status: 201 });
  });

  const session = await auth.register({
    run: "123456785",
    nombre: "Ana",
    apellidos: "Pérez",
    correo: " Vecino@example.com ",
    password: "ClaveDePrueba",
  });

  assert.equal(session.user, null);
  assert.equal((await auth.load()).token, null);
});
