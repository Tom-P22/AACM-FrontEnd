import assert from "node:assert/strict";
import { test, vi } from "vitest";
import { createBooking, createCartBookings } from "../src/utils/gatewayReservas.js";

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

test("envía una cancha y el equipamiento municipal en el mismo carrito", async () => {
  const request = vi.fn(async () => Response.json([{ idReserva: 42 }], { status: 201 }));
  vi.stubGlobal("fetch", request);
  try {
    await createCartBookings(
      [{ courtId: 1, userId: 12, date: "2026-12-05", hour: "10:00", coupon: "SANMIGUEL" }],
      "test", [{ id: 6, equipmentId: 81, quantity: 4, date: "2026-12-05", hours: ["10:00"], precio: 200000 }],
    );
    const [path, options] = request.mock.calls[0];
    assert.equal(path, "/api/v1/reservas/carrito");
    assert.deepEqual(JSON.parse(options.body), {
      reservas: [{ idCancha: 1, idUsuario: 12, fechaReserva: "05-12-2026", horaInicio: "10:00:00", horaFin: "11:00:00", cupon: "SANMIGUEL" }],
      implementos: [{ idImplemento: 81, cantidad: 4, fecha: "2026-12-05", hora: "10:00" }],
    });
  } finally {
    vi.unstubAllGlobals();
  }
});
