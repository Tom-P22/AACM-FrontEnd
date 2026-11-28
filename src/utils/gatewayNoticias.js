import { NEWS_CATEGORIES } from "../data/news";

const base = "/api/v1/usuarios/noticias";

async function request(path, { token, signal, method = "GET", body } = {}) {
  const response = await fetch(base + path, {
    method, signal, cache: "no-store",
    headers: { ...(token && { Authorization: "Bearer " + token }), ...(body && { "Content-Type": "application/json" }) },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.detail || error?.message || "No se pudo completar la operación de noticias.");
  }
  return response.json();
}

const withBadge = (record) => ({ ...record, badge: NEWS_CATEGORIES[record.categoria] });

export async function listNews(token, signal) {
  const result = await request(token ? "/administracion" : "", { token, signal });
  return result.map(withBadge);
}

export async function saveNews({ id, titulo, categoria, texto, imagen }, token) {
  const path = id ? "/" + encodeURIComponent(id) : "";
  return withBadge(await request(path, { token, method: id ? "PUT" : "POST", body: { titulo, categoria, texto, imagen } }));
}

export async function publishNews(id, active, token) {
  return withBadge(await request("/" + encodeURIComponent(id) + "/estado", { token, method: "PUT", body: { active } }));
}
