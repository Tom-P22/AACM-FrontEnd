import { municipalRequest } from "./gatewayMunicipal.js";

export async function listActiveCourts(signal, request = fetch) {
  let response;
  try {
    response = await request("/api/v1/canchas/catalogo", { signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error("No se pudo conectar con el Gateway.");
  }

  if (response.status === 502 || response.status === 504) {
    throw new Error("El Gateway de AACM no pudo responder. Revisa el backend o el túnel SSH.", { cause: response.status });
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

function adminCourts(token, path = "", method = "GET", body) {
  return municipalRequest(token, "canchas" + path, { method, body });
}

export const listManagedCourts = (token) => adminCourts(token);
export const listManagedVenues = (token) => adminCourts(token, "/recintos");
export const saveManagedCourt = (token, id, data) =>
  adminCourts(token, id ? "/" + id : "", id ? "PUT" : "POST", data);
export const publishCourt = (token, id, active) =>
  adminCourts(token, "/" + id + (active ? "/restaurar" : ""), active ? "PUT" : "DELETE");
