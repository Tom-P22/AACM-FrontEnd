import assert from "node:assert/strict";
import { test, vi } from "vitest";
import { createBooking } from "../src/utils/gatewayReservas.js";

test("envía la fecha y las horas en el formato del servicio de reservas", async () => {
  const request = vi.fn(async () => Response.json({ estadoReserva: "PENDIENTE" }, { status: 201 }));
  vi.stubGlobal("fetch", request);
  try {
    await createBooking({ courtId: 1, userId: 12, date: "2026-12-05", hour: "09:00" }, "test");
    const [path, options] = request.mock.calls[0];
    assert.equal(path, "/api/v1/reservas");
    assert.deepEqual(JSON.parse(options.body), {
      idCancha: 1,
      idUsuario: 12,
      fechaReserva: "05-12-2026",
      horaInicio: "09:00:00",
      horaFin: "10:00:00",
    });
  } finally {
    vi.unstubAllGlobals();
  }
});
