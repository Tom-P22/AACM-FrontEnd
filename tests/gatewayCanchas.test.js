import assert from "node:assert/strict";
import { test } from "vitest";
import { listActiveCourts } from "../src/utils/gatewayCanchas.js";

test("consulta el catálogo público sin token y muestra las canchas activas", async () => {
  const active = { idCancha: 1, nombre: "Cancha municipal", activo: true };
  const controller = new AbortController();
  const request = async (path, options) => {
    assert.equal(path, "/api/v1/canchas/catalogo");
    assert.deepEqual(options, { signal: controller.signal });
    return Response.json([active, { idCancha: 2, activo: false }]);
  };
  assert.deepEqual(await listActiveCourts(controller.signal, request), [active]);
});

test("avisa cuando el catálogo no está disponible", async () => {
  await assert.rejects(
    listActiveCourts(undefined, async () => new Response(null, { status: 503 })),
    /No se pudieron cargar las canchas/,
  );
});

test("una respuesta inválida no se confunde con un catálogo vacío", async () => {
  await assert.rejects(
    listActiveCourts(undefined, async () => Response.json({ data: [] })),
    /respuesta de canchas inválida/,
  );
});
