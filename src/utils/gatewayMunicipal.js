export async function municipalRequest(token, resource, { method = "GET", body, signal } = {}) {
  const response = await fetch("/api/v1/" + resource, {
    method, signal,
    headers: { Authorization: "Bearer " + token, ...(body && { "Content-Type": "application/json" }) },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const hint = response.status === 401 || response.status === 403 ? "Tu sesión no tiene acceso a esta operación." : null;
    const message = response.status < 500 && (problem?.detail || problem?.message);
    throw new Error(hint || message || "El servicio municipal no pudo completar la operación.");
  }
  return response.status === 204 ? undefined : response.json();
}
