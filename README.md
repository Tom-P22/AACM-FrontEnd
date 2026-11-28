# Deportes San Miguel

Frontend de Administración y Arriendo de Canchas Municipales, desarrollado con React, React Router y Bootstrap. Permite consultar canchas e implementos, realizar reservas y gestionar productos, noticias y consultas según el rol del usuario.

## Requisitos

- Node.js 22.22.2+ (rama 22), 24.15+ (rama 24) o 26+; probado con Node.js 24.22.
- npm.

## Instalar y ejecutar

```sh
npm ci
npm run demo
```

Abrir http://127.0.0.1:5174. Para desarrollo también está disponible `npm run dev`.

Los datos se conservan en el navegador. Utilizar siempre la misma dirección y puerto para acceder a los mismos registros.

## Probar el login con el backend

Desde `AACM-Backend`, inicia Docker Desktop y ejecuta:

```sh
docker compose up -d --build mysql eureka-server ms-usuarios ms-auth ms-canchas gateway
```

Desde `AACM-FrontEnd-main`, ejecuta `npm ci` y `npm run dev:api`. Abre la URL que muestra Vite y entra con una cuenta activa de la base de datos, como la que usaste en Postman. Vite reenvía `/api` al Gateway local en el puerto 8080.

El modo API usa el backend para el registro, el login, la consulta de perfil y las reservas. El catálogo de canchas activas en `/productos` es público. Con `npm run demo` se puede probar la edición de perfil con datos locales.

## Webpay de integración

En el `.env` del backend, configura `WEBPAY_TEST_COMMERCE_CODE` y `WEBPAY_TEST_API_KEY` con las credenciales de integración de Webpay Plus. Define `WEBPAY_TEST_ORIGIN` con la URL que abrirás en el navegador, por ejemplo `http://127.0.0.1:5173`, sin barra final. `WEBPAY_TEST_AMOUNT` fija la tarifa de prueba en pesos chilenos y por defecto es `15000`.

Reconstruye `gateway`, `ms-reservas` y `ms-pagos`. Abre el catálogo en modo API, inicia sesión, reserva un bloque y elige **Pagar con Webpay de prueba** en «Mis reservas». El navegador vuelve a AACM por la ruta `/api/v1/pagos/webpay/retorno`. Esa ruta debe llegar al Gateway desde el mismo origen que sirve React. Si usas el túnel a EC2, inicia Vite con `AACM_GATEWAY_URL=http://127.0.0.1:18080` y usa como origen el puerto que muestra Vite.

Para servir los archivos compilados en modo API, ejecuta `npm run build:api` y configura el servidor web para reenviar `/api` al Gateway y servir `index.html` en las rutas de React.

## Recuperación de contraseña

Para habilitar el envío de enlaces, configura en el `.env` del backend:

- `AACM_RESET_RESEND_KEY` con la clave del proveedor de correo.
- `AACM_RESET_FROM` con el remitente verificado.
- `AACM_RESET_ORIGIN` con el origen del frontend al que podrá acceder quien reciba el enlace.

Reconstruye `ms-usuarios` y `gateway`. Los enlaces duran 20 minutos y se pueden usar una sola vez.

## Cuentas disponibles

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administrador | admin@admin.com | Admin123 |
| Editor de noticias | editor@duoc.cl | Editor123 |
| Vecino | vecino@gmail.com | Vecino123 |

## Verificar y compilar

```sh
npm run verify
```

Ejecuta el análisis de código, las pruebas con Vitest y la compilación de producción:

- Pruebas de servicios y reglas en entorno Node: usuarios, autenticación, catálogo, validaciones, permisos, contenido, carrito, stock, reservas, consultas y comprobantes.
- Pruebas de componentes con React Testing Library y jsdom: renderizado, propiedades, estado, eventos y permisos.

Ambos grupos se configuran en `vitest.config.js`. Las pruebas de servicios conservan sus aserciones originales de `node:assert/strict`, pero se registran y ejecutan con Vitest. No requieren navegador instalado ni conectarse al backend; los datos de prueba se guardan en memoria.

```sh
npm test
npm run test:unit
npm run test:services
npm run test:components
npm run test:watch
npm run test:coverage
npm run build
npm run preview
```

`npm test` y `npm run test:unit` ejecutan los dos grupos. `npm run test:services` ejecuta el grupo de servicios y `npm run test:components` el de componentes.

`npm run test:coverage` mide ambos grupos con V8 y genera informes HTML, LCOV y JSON en `coverage/`. La cobertura es parcial y no certifica toda la aplicación. `npm run test:watch` vuelve a ejecutar las pruebas al editar archivos.
