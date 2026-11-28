import { municipalRequest } from "./gatewayMunicipal.js";

export async function listEquipment(signal) {
  const response = await fetch("/api/v1/inventario/catalogo", { signal });
  if (!response.ok) throw new Error("No se pudo cargar el inventario municipal.");
  const equipment = await response.json();
  if (!Array.isArray(equipment) || !equipment.every((item) => Number.isInteger(item?.id) && typeof item.nombre === "string")) {
    throw new Error("El Gateway devolvió un inventario inválido.");
  }
  return equipment;
}

function adminRequest(token, path, method = "GET", body) {
  return municipalRequest(token, "inventario/catalogo" + path, { method, body });
}

export const listManagedEquipment = (token) => adminRequest(token, "/administracion");
export const saveManagedEquipment = (token, id, data) =>
  adminRequest(token, id ? "/articulos/" + id : "/articulos", id ? "PUT" : "POST", data);
export const publishEquipment = (token, id, active) =>
  adminRequest(token, "/articulos/" + id + "/estado?activo=" + active, "PUT");
