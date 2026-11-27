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
            </Routes>
          </MemoryRouter>
        </ReservationProvider>
      </CartProvider>
    </ContentProvider>
  );
}

it("mantiene el catálogo original y abre un detalle de solo lectura para visitantes", async () => {
  const user = userEvent.setup();
  const fetchCatalog = vi.fn(async () => Response.json([
    { idCancha: 7, nombre: "Cancha Central", activo: true, tipoDeCancha: "SINTETICA", recinto: "Gimnasio Municipal" },
  ]));
  vi.stubGlobal("fetch", fetchCatalog);
  auth.login.mockImplementation(async () => {
    auth.isAuthenticated = true;
    return { success: true, user: { role: "user" } };
  });

  renderCatalog();

  expect(screen.getByRole("heading", { name: /Catálogo de Canchas y Artículos Deportivos/ })).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Filtrar por categoría" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Set de Petos Deportivos (10 unid.)" })).toBeInTheDocument();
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
  expect(screen.getByRole("dialog", { name: "Cancha Central" })).toBeInTheDocument();
});

it("mantiene los controles originales del carrito para usuarios con sesión en demo", async () => {
  auth.usesBackend = false;
  auth.isAuthenticated = true;
  const user = userEvent.setup();
  renderCatalog();

  const court = screen.getByRole("heading", { name: /Cancha de Fútbol 7/ }).closest(".card");
  await user.click(within(court).getByRole("button", { name: "Agregar a Reservas" }));
  await user.click(within(court).getByRole("button", { name: "En el carrito (1)" }));
  const details = screen.getByRole("dialog", { name: /Cancha de Fútbol 7/ });
  expect(within(details).getByRole("button", { name: "Actualizar Reserva" })).toBeInTheDocument();
  expect(within(details).getByRole("button", { name: "Quitar de Reservas" })).toBeInTheDocument();
});
