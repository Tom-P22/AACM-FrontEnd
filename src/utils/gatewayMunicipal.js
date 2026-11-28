export async function municipalRequest(token, resource, { method = "GET", body, signal } = {}) {
  const response = await fetch("/api/v1/" + resource, {
    method, signal,
    headers: { Authorization: "Bearer " + token, ...(body && { "Content-Type": "application/json" }) },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const hints = {
      401: "Tu sesión no es válida o venció. Inicia sesión de nuevo.",
      403: "El servicio rechazó los permisos de tu sesión.",
      404: method === "GET" ? "La ruta solicitada no está disponible en el servicio." : undefined,
      405: "La versión activa del servicio no admite esta operación.",
      502: "El Gateway no pudo completar la consulta al servicio municipal.",
      503: "El servicio municipal no está disponible.",
      504: "El servicio municipal tardó demasiado en responder.",
    };
    const message = response.status < 500 && (problem?.detail || problem?.message);
    throw new Error(hints[response.status] || message || "El servicio municipal no pudo completar la operación.", { cause: response.status });
  }
  return response.status === 204 ? undefined : response.json();
}
