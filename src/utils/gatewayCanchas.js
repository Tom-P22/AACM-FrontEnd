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
