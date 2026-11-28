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
    throw new Error(messages[response.status] || "No se pudo completar la operación. Intenta nuevamente.", { cause: response.status });
  }
  return response.status === 204 ? undefined : response.json();
}

export async function listAvailableHours(courtId, date, token, signal) {
  const query = new URLSearchParams({ idCancha: courtId, fecha: date });
  const hours = await api(`${reservas}/disponibilidad?${query}`, token, { signal });
  return hours.map((hour) => hour.slice(0, 5));
}

export function createBooking({ courtId, userId, date, hour }, token) {
  const endHour = String(Number(hour.slice(0, 2)) + 1).padStart(2, "0");
  return api(reservas, token, {
    method: "POST",
    body: {
      idCancha: courtId,
      idUsuario: userId,
      fechaReserva: date,
      horaInicio: hour,
      horaFin: `${endHour}:00`,
    },
  });
}

export function listBookings(userId, token, signal) {
  return api(`${reservas}/usuario/${userId}`, token, { signal });
}

export function cancelBooking(id, token) {
  return api(`${reservas}/${id}/cancelar`, token, { method: "PUT" });
}
