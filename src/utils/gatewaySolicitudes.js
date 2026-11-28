const base = "/api/v1/usuarios/solicitudes";

export async function solicitar(token, path = "", method = "GET", body) {
  const response = await fetch(base + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body && { "Content-Type": "application/json" }) },
    ...(body && { body: JSON.stringify(body) }),
    cache: "no-store",
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(response.status === 401 || response.status === 403
      ? "Inicia sesión con una cuenta autorizada."
      : response.status < 500 && (error?.detail || error?.message) || "No se pudo completar la solicitud.");
  }
  return response.json();
}

export const tipos = {
  INCIDENTE: "Incidente de cancha",
  CONTACTO: "Consulta de contacto",
  CAMBIO_DATOS: "Cambio de información personal",
  PERSONALIZADA: "Solicitud personalizada",
  COLEGIO: "Colegio",
  EMPRESA_PRIVADA: "Empresa privada",
  FUNDACION_BENEFICA: "Fundación",
  TERCERA_EDAD: "Tercera edad",
};

export const benefitTypes = ["COLEGIO", "EMPRESA_PRIVADA", "FUNDACION_BENEFICA", "TERCERA_EDAD"];

export const estados = {
  PENDIENTE: "Pendiente", EN_REVISION: "En revisión", RESPONDIDA: "Resuelta", APROBADA: "Aprobada", RECHAZADA: "Rechazada", REVOCADA: "Revocada",
};
