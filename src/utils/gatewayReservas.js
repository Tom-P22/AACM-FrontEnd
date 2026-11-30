const reservas = "/api/v1/reservas";

async function api(path, token, { method = "GET", body, signal } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      signal,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body && { "Content-Type": "application/json" }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error("No se pudo conectar con el Gateway.");
  }

  if (!response.ok) {
    const messages = {
      400: "Revisa la fecha y la hora.",
      401: "Tu sesión venció. Vuelve a iniciar sesión.",
      403: "Tu cuenta no tiene acceso a esta operación.",
      404: "No se encontró la cancha, la reserva o el servicio solicitado.",
      409: "La disponibilidad o el estado cambió. Actualiza la consulta e intenta nuevamente.",
    };
    if (response.status === 422) {
      const problem = await response.json().catch(() => null);
      throw new Error(problem?.detail || problem?.message || "Tu cuenta tiene una restricción para reservar.", { cause: 422 });
    }
    if (response.status === 503) {
      throw new Error("No se pudo verificar si puedes reservar. Intenta nuevamente.", { cause: 503 });
    }
    throw new Error(messages[response.status] || "No se pudo completar la operación. Intenta nuevamente.", { cause: response.status });
  }
  return response.status === 204 ? undefined : response.json();
}

export async function listAvailableHours(courtId, date, token, signal) {
  const query = new URLSearchParams({ idCancha: courtId, fecha: date });
  const hours = await api(`${reservas}/disponibilidad?${query}`, token, { signal });
  return hours.map((hour) => hour.slice(0, 5));
}

function bookingDetails({ courtId, userId, date, hour, coupon, price }) {
  const [year, month, day] = date.split("-");
  const endHour = String(Number(hour.slice(0, 2)) + 1).padStart(2, "0");
  return {
      idCancha: courtId,
      idUsuario: userId,
      fechaReserva: `${day}-${month}-${year}`,
      horaInicio: `${hour}:00`,
      horaFin: `${endHour}:00:00`,
      ...(coupon && { cupon: coupon }),
      ...(Number.isInteger(price) && price > 0 && { precioEsperado: price }),
  };
}

export function createBooking(details, token) {
  return api(reservas, token, { method: "POST", body: bookingDetails(details) });
}

export function createCartBookings(details, token, equipment = []) {
  if (details.length === 1 && !details[0].coupon && !equipment.length) return createBooking(details[0], token);
  const implementos = equipment.map(({ equipmentId, quantity, date, hours }) => ({
    idImplemento: equipmentId, cantidad: quantity, fecha: date, hora: hours[0],
  }));
  return api(reservas + "/carrito", token, {
    method: "POST", body: { reservas: details.map(bookingDetails), ...(implementos.length && { implementos }) },
  });
}

export function listBookings(userId, token, signal) {
  return api(`${reservas}/usuario/${userId}`, token, { signal });
}

export function cancelBooking(id, token) {
  return api(`${reservas}/${id}/cancelar`, token, { method: "PUT" });
}

export function listMunicipalBookings(page, token, signal) {
  return api(reservas + "/administracion?pagina=" + page, token, { signal });
}

export function cancelMunicipalBooking(id, token) {
  return api(reservas + "/administracion/" + encodeURIComponent(id) + "/cancelar", token, { method: "PUT" });
}

export function countConfirmedBookings(token, signal) {
  return api(reservas + "/administracion/confirmadas", token, { signal });
}
