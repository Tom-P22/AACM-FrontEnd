import { afterEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Login from "../../src/pages/Login.jsx";
import Productos from "../../src/pages/Productos.jsx";

const auth = vi.hoisted(() => ({ usesBackend: true, isAuthenticated: false, login: vi.fn() }));
vi.mock("../../src/context/AuthContext.jsx", () => ({ useAuth: () => auth }));

afterEach(() => vi.unstubAllGlobals());

it("muestra el catálogo a visitantes y vuelve a él después de iniciar sesión", async () => {
  const user = userEvent.setup();
  const fetchCatalog = vi.fn(async () => Response.json([
    { idCancha: 7, nombre: "Cancha Central", activo: true, tipoDeCancha: "SINTETICA", recinto: "Gimnasio Municipal" },
  ]));
  vi.stubGlobal("fetch", fetchCatalog);
  auth.login.mockImplementation(async () => {
    auth.isAuthenticated = true;
    return { success: true, user: { role: "user" } };
  });

  render(<MemoryRouter initialEntries={["/productos"]}>
    <Routes>
      <Route path="/productos" element={<Productos />} />
      <Route path="/login" element={<Login />} />
    </Routes>
  </MemoryRouter>);

  expect(await screen.findByRole("heading", { name: "Cancha Central" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Cancha Central" })).toHaveAttribute("src", "/img/CanchaSintetica.jpg");
  expect(screen.queryByRole("button", { name: "Reservar" })).not.toBeInTheDocument();
  expect(fetchCatalog).toHaveBeenCalledWith("/api/v1/canchas/catalogo", { signal: expect.any(AbortSignal) });
  await user.click(screen.getByRole("link", { name: "Inicia sesión para reservar" }));
  await user.type(screen.getByLabelText(/Correo Electrónico/), "vecino@example.com");
  await user.type(screen.getByLabelText(/Contraseña/), "clave de prueba");
  await user.click(screen.getByRole("button", { name: "Ingresar" }));

  expect(auth.login).toHaveBeenCalledWith("vecino@example.com", "clave de prueba");
  expect(await screen.findByRole("heading", { name: "Cancha Central" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Reservar" }));
  expect(screen.getByRole("dialog", { name: "Reservar Cancha Central" })).toBeInTheDocument();
});
