const base = "/api/v1/pagos/webpay";
const checkoutUrl = "https://webpay3gint.transbank.cl/webpayserver/initTransaction";

export function isWebpayOrder(order) {
  return /^A[0-9a-f]{25}$/.test(order);
}

async function request(path, token, signal) {
  const response = await fetch(base + path, {
    ...(token && { method: "POST", headers: { Authorization: `Bearer ${token}` } }),
    cache: "no-store",
    signal,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const message = response.status === 401 ? "Tu sesión venció. Vuelve a iniciar sesión."
      : [403, 409, 502, 503].includes(response.status) && error?.mensaje
        ? error.mensaje
        : "No se pudo completar la operación de Webpay de prueba. Reintenta.";
    throw new Error(message, { cause: response.status });
  }
  return response.json();
}

export async function getWebpayTariff(signal) {
  const { monto, pagoHabilitado } = await request("/tarifa", null, signal);
  if (!Number.isSafeInteger(monto) || monto <= 0) throw new Error("Tarifa de prueba inválida.");
  return { monto, pagoHabilitado: pagoHabilitado !== false };
}

export async function getWebpayAmount(signal) {
  return (await getWebpayTariff(signal)).monto;
}

export async function openWebpay(reservationId, token) {
  const key = `aacm:webpay:${reservationId}`;
  const restart = sessionStorage.getItem(key) === "iniciado";
  const checkout = await request(`/reservas/${encodeURIComponent(reservationId)}${restart ? "?reiniciar=true" : ""}`, token);
  if (isWebpayOrder(checkout.ordenConfirmada)) return checkout.ordenConfirmada;
  if (checkout.url !== checkoutUrl || typeof checkout.token !== "string" || !checkout.token) {
    throw new Error("Webpay devolvió un formulario de pago inválido.");
  }

  const form = document.createElement("form");
  form.method = "POST";
  form.action = checkoutUrl;
  form.hidden = true;
  const input = document.createElement("input");
  input.type = "hidden";
  input.name = "token_ws";
  input.value = checkout.token;
  form.append(input);
  document.body.append(form);
  sessionStorage.setItem(key, "iniciado");
  form.submit();
  return null;
}

export function confirmWebpay(order, token, signal) {
  return request(`/confirmar/${encodeURIComponent(order)}`, token, signal);
}
