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
      id: 1, email: "vecino@example.com", nombre: "Usuario de prueba", rut: "12345678-5", rolUsuario: "USER",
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
    url: "/api/v1/usuarios/buscar/email/vecino%40example.com",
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
