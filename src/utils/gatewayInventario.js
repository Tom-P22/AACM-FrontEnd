export async function listEquipment(signal) {
  const response = await fetch("/api/v1/inventario/catalogo", { signal });
  if (!response.ok) throw new Error("No se pudo cargar el inventario municipal.");
  const equipment = await response.json();
  if (!Array.isArray(equipment) || !equipment.every((item) => Number.isInteger(item?.id) && typeof item.nombre === "string")) {
    throw new Error("El Gateway devolvió un inventario inválido.");
  }
  return equipment;
}
