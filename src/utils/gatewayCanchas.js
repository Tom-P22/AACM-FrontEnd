export async function listActiveCourts(signal, request = fetch) {
  let response;
  try {
    response = await request("/api/v1/canchas/catalogo", { signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error("No se pudo conectar con el Gateway.");
  }

  if (!response.ok) throw new Error("No se pudieron cargar las canchas.");

  let courts;
  try {
    courts = await response.json();
  } catch {
    throw new Error("El Gateway devolvió una respuesta de canchas inválida.");
  }
  if (!Array.isArray(courts)) throw new Error("El Gateway devolvió una respuesta de canchas inválida.");
  return courts.filter((court) => court?.activo === true);
}

async function adminCourts(token, path = "", method = "GET", data) {
  const response = await fetch("/api/v1/canchas" + path, {
    method,
    headers: { Authorization: "Bearer " + token, ...(data && { "Content-Type": "application/json" }) },
    ...(data && { body: JSON.stringify(data) }),
  });
  if (response.status === 204) return;
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.detail || error?.message || "No se pudo completar la operación de canchas.");
  }
  return response.json();
}

export const listManagedCourts = (token) => adminCourts(token);
export const listManagedVenues = (token) => adminCourts(token, "/recintos");
export const saveManagedCourt = (token, id, data) =>
  adminCourts(token, id ? "/" + id : "", id ? "PUT" : "POST", data);
export const publishCourt = (token, id, active) =>
  adminCourts(token, "/" + id + (active ? "/restaurar" : ""), active ? "PUT" : "DELETE");
