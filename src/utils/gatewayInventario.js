export async function listEquipment(signal) {
  const response = await fetch("/api/v1/inventario/catalogo", { signal });
  if (!response.ok) throw new Error("No se pudo cargar el inventario municipal.");
  const equipment = await response.json();
  if (!Array.isArray(equipment) || !equipment.every((item) => Number.isInteger(item?.id) && typeof item.nombre === "string")) {
    throw new Error("El Gateway devolvió un inventario inválido.");
  }
  return equipment;
}

const catalogPath = "/api/v1/inventario/catalogo";

async function adminRequest(token, path, method = "GET", data) {
  const response = await fetch(catalogPath + path, {
    method,
    headers: { Authorization: "Bearer " + token, ...(data && { "Content-Type": "application/json" }) },
    ...(data && { body: JSON.stringify(data) }),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.detail || detail?.message || "No se pudo guardar o consultar el inventario municipal.");
  }
  return response.json();
}

export const listManagedEquipment = (token) => adminRequest(token, "/administracion");
export const saveManagedEquipment = (token, id, data) =>
  adminRequest(token, id ? "/articulos/" + id : "/articulos", id ? "PUT" : "POST", data);
export const publishEquipment = (token, id, active) =>
  adminRequest(token, "/articulos/" + id + "/estado?activo=" + active, "PUT");
