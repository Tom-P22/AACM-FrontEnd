import { afterEach, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Login from "../../src/pages/Login.jsx";
import Productos from "../../src/pages/Productos.jsx";
import { ContentProvider } from "../../src/context/ContentContext.jsx";
import { CartProvider } from "../../src/context/CartContext.jsx";
import { ReservationProvider } from "../../src/context/ReservationContext.jsx";

const auth = vi.hoisted(() => ({ usesBackend: true, isAuthenticated: false, login: vi.fn(), can: () => false }));
vi.mock("../../src/context/AuthContext.jsx", () => ({ useAuth: () => auth }));

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
  auth.usesBackend = true;
  auth.isAuthenticated = false;
  auth.user = undefined;
  auth.token = undefined;
  auth.login.mockReset();
});

function renderCatalog() {
  return render(
    <ContentProvider>
      <CartProvider>
        <ReservationProvider>
          <MemoryRouter initialEntries={["/productos"]}>
            <Routes>
              <Route path="/productos" element={<Productos />} />
              <Route path="/login" element={<Login />} />
              <Route path="/mis-reservas" element={<h1>Mis reservas</h1>} />
            </Routes>
          </MemoryRouter>
        </ReservationProvider>
      </CartProvider>
    </ContentProvider>
  );
}

it("mantiene el catálogo original y abre un detalle de solo lectura para visitantes", async () => {
  const user = userEvent.setup();
  const fetchCatalog = vi.fn(async (path) => {
    if (path.endsWith("/tarifa")) return Response.json({ monto: 15000 });
    if (path === "/api/v1/inventario/catalogo") {
      return Response.json([{ id: 2, nombre: "Set de Petos Deportivos (10 unid.)", idRecinto: 1, stockDisponible: 4, precio: 18000 }]);
    }
    if (path.includes("/disponibilidad?")) return Response.json(["09:00:00", "10:00:00"]);
    if (path === "/api/v1/reservas") return Response.json({ idReserva: 1 }, { status: 201 });
    return Response.json([{ idCancha: 7, nombre: "Cancha Central", activo: true, tipoDeCancha: "SINTETICA", recinto: "Gimnasio Municipal" }]);
  });
  vi.stubGlobal("fetch", fetchCatalog);
  auth.login.mockImplementation(async () => {
    auth.isAuthenticated = true;
    auth.user = { id: 42, role: "user" };
    auth.token = "token-de-prueba";
    return { success: true, user: { role: "user" } };
  });

  renderCatalog();

  expect(screen.getByRole("heading", { name: /Catálogo de Canchas y Artículos Deportivos/ })).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Filtrar por categoría" })).toBeInTheDocument();
  expect(await screen.findByRole("img", { name: "Set de Petos Deportivos (10 unid.)" })).toBeInTheDocument();
  expect(await screen.findByText("Stock disponible: 4")).toBeInTheDocument();
  const court = (await screen.findByRole("heading", { name: "Cancha Central" })).closest(".card");
  expect(screen.getByRole("img", { name: "Cancha Central" })).toHaveAttribute("src", "/img/CanchaSintetica.jpg");
  expect(screen.queryByRole("button", { name: "Reservar" })).not.toBeInTheDocument();
  expect(fetchCatalog).toHaveBeenCalledWith("/api/v1/canchas/catalogo", { signal: expect.any(AbortSignal) });

  await user.click(within(court).getByRole("button", { name: "Mostrar más info" }));
  const details = screen.getByRole("dialog", { name: "Cancha Central" });
  expect(within(details).getByRole("img", { name: "Cancha Central" })).toBeInTheDocument();
  expect(within(details).getByText("Gimnasio Municipal")).toBeInTheDocument();
  expect(within(details).queryByRole("button", { name: /reserva|cantidad/i })).not.toBeInTheDocument();
  await user.click(within(details).getByRole("button", { name: "Cerrar", exact: true }));

  await user.click(screen.getByRole("link", { name: "Inicia sesión para reservar" }));
  await user.type(screen.getByLabelText(/Correo Electrónico/), "vecino@example.com");
  await user.type(screen.getByLabelText(/Contraseña/), "clave de prueba");
  await user.click(screen.getByRole("button", { name: "Ingresar" }));

  expect(auth.login).toHaveBeenCalledWith("vecino@example.com", "clave de prueba");
  const signedInCourt = (await screen.findByRole("heading", { name: "Cancha Central" })).closest(".card");
  await user.click(within(signedInCourt).getByRole("button", { name: "Reservar" }));
  const booking = screen.getByRole("dialog", { name: "Cancha Central" });
  expect(within(booking).getByRole("button", { name: "Agregar al carrito" })).toBeDisabled();
  await user.click(within(booking).getByRole("button", { name: "Consultar horario" }));
  await user.click(await within(booking).findByRole("button", { name: "09:00" }));
  await user.click(within(booking).getByRole("button", { name: "10:00" }));
  await user.click(within(booking).getByRole("button", { name: "Agregar al carrito" }));
  expect(within(signedInCourt).getByRole("button", { name: "En el carrito (2)" })).toBeInTheDocument();
  expect(fetchCatalog.mock.calls.some(([path, options]) => path === "/api/v1/reservas" && options?.method === "POST")).toBe(false);
});

it("permite elegir un bloque y editar el carrito en demo", async () => {
  auth.usesBackend = false;
  auth.isAuthenticated = true;
  const user = userEvent.setup();
  renderCatalog();

  const court = screen.getByRole("heading", { name: /Cancha de Fútbol 7/ }).closest(".card");
  await user.click(within(court).getByRole("button", { name: "Agregar a Reservas" }));
  const initial = screen.getByRole("dialog", { name: /Cancha de Fútbol 7/ });
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  await user.clear(within(initial).getByLabelText("Fecha de reserva"));
  await user.type(within(initial).getByLabelText("Fecha de reserva"), tomorrow);
  await user.click(within(initial).getByRole("button", { name: "Consultar horario" }));
  await user.click(within(initial).getByRole("button", { name: "09:00" }));
  await user.click(within(initial).getByRole("button", { name: "Agregar al carrito" }));
  await user.click(within(court).getByRole("button", { name: "En el carrito (1)" }));
  const details = screen.getByRole("dialog", { name: /Cancha de Fútbol 7/ });
  expect(within(details).getByRole("button", { name: "Actualizar carrito" })).toBeInTheDocument();
  expect(within(details).getByRole("button", { name: "Quitar de Reservas" })).toBeInTheDocument();
});
