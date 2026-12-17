# Caja de Ahorro Innovación del Agro

**Ahorra y fortalece tu futuro.** Interfaz web conectada a la API real de la Caja de Ahorro: autenticación, socios, cuentas de ahorro, movimientos, crédito, notificaciones, reportes y configuración.

> **Nota:** el módulo **Metas de Ahorro** fue retirado del sistema (menú, rutas, dashboard y código asociado).

## Requisitos

1. Backend ASOCIA corriendo en `http://127.0.0.1:4100` con la base de datos `app_dev`.
2. El origen del frontend debe estar permitido en `CORS_ORIGIN` del backend (`http://localhost:5173` y `http://127.0.0.1:5173` ya están configurados).
3. Node.js 20 o superior.

```bash
npm install
npm run dev      # http://localhost:5173
npm run typecheck
npm run build
```

El cliente HTTP resuelve la API como `${protocolo}//${hostname}:4100/api/v1` (o `VITE_API_URL` si se define). Los tokens de acceso y refresh se manejan en memoria; **al recargar la página se debe iniciar sesión nuevamente**.

## Acceso de demostración

| Rol | Correo | Contraseña | Qué puede hacer |
|---|---|---|---|
| Administrador general | `admin@innovacionagro.ec` | `AdminAgro2026!` | Seleccionar cualquier socio y gestionar depósitos, retiros, pagos de crédito, perfil y parámetros de la Caja. |
| Socio AS-005 | `luis.vera@innovacionagro.ec` | `SocioAgro2026!` | Consultar sus cuentas, movimientos, crédito, notificaciones y reportes; simular y guardar solicitudes de crédito en borrador. |

El login acepta **correo, usuario o cédula** (el backend resuelve el identificador). La pantalla también incluye dos botones de acceso rápido de demostración y recuperación de contraseña real contra `/auth/forgot-password`.

> El backend limita los intentos de autenticación por IP (10 solicitudes por ventana de 15 minutos). Si se supera, la API responde `429` y el login muestra el mensaje correspondiente.

## Módulos

| Sección | Funcionalidad conectada a la API |
|---|---|
| **Inicio** | Saldo total, intereses/rendimientos generados y aporte mensual reales del socio; evolución del saldo construida con el extracto real; barras por cuenta; últimos movimientos; acciones rápidas según permisos. |
| **Mis Cuentas** | Ahorro Ordinario, Fondo Voluntario y Certificados de Aportación con saldos, disponible para retiro y bloqueo por garantías; filtros por cuenta; descarga de extracto CSV; depósito/retiro real para roles con `savings.collect`. |
| **Depósitos / Ahorros** | Historial real con búsqueda, filtros por tipo y cuenta, paginación, comprobantes y exportación CSV; estadísticas calculadas con los movimientos del mes. |
| **Préstamos / Crédito** | Crédito vigente real (saldo, cuota, tasa, plazo, cronograma y cuotas vencidas); registro de pagos con comprobante para `loans.collect`; cupo elegible calculado por `/credit/eligibility/evaluate`; simulador según la política activa; solicitudes reales guardadas como borrador. |
| **Reportes** | Flujo mensual, distribución del saldo, cumplimiento de aportes, detalle mes a mes, exportación CSV e impresión/PDF con datos reales. |
| **Configuración** | Perfil del socio (editable con `members.manage`), cambio de contraseña real, plan de ahorro y parámetros de la Caja (editables con `members.manage`/`savings.collect`). |
| **Notificaciones** | Bandeja real del socio seleccionado, contador de no leídas y marcado individual/todas como leídas. |

### Roles y permisos

- **Administrador / Tesorería:** ven el selector **Socio gestionado** en la barra lateral y operan sobre el socio elegido. Los botones de depósito, retiro y pago solo aparecen si el rol tiene el permiso correspondiente (`savings.collect`, `loans.collect`).
- **Socio:** ve su propia información. Depósitos, retiros y pagos de cuotas quedan en modo solo lectura con un aviso, porque el backend reserva esas operaciones a Tesorería/Administración. Puede guardar solicitudes de crédito en estado borrador.
- **Envío de solicitudes:** una solicitud creada desde la interfaz queda en estado `borrador` en la base real; para presentarla al Comité se requiere completar el checklist documental (solicitud, cédula y planilla de servicios) en el flujo administrativo.

## Identidad visual

- **Neutros (60%)**: fondo `#F7F8F5`, tarjetas `#FFFFFF`, texto `#111827` y secundario `#6B7280`.
- **Primario (30%)**: Verde Agro `#4E6E1E` en login, menú activo, encabezados y botones de confirmación.
- **Acentos (10%)**: Naranja Terracota `#DC651A` en acciones secundarias, pestañas activas e indicadores; Dorado Moneda `#F4C414` en intereses y cupo (siempre con texto `#111827`); Verde Hoja `#2E8B3C` en saldos positivos; Marrón Tierra `#5A3E2B` en detalles gráficos.
- **Tipografías**: Fraunces (títulos) y Manrope (interfaz), con `@fontsource-variable`.
- **Logo**: solo en la parte superior de la tarjeta de login (`/assets/logo-agro.jpeg`) sobre fondo blanco.

## Estructura relevante

```text
public/assets/logo-agro.jpeg       Logo de la marca (solo login)
src/App.tsx                        Rutas, QueryClient y protección de sesión
src/pages/LoginPage.tsx            Inicio de sesión real y recuperación
src/app/AppShell.tsx               Menú, selector de socio, topbar y notificaciones
src/context/MemberContext.tsx      Consultas reales del socio y permisos por rol
src/context/FinanceUi.tsx          Modales de depósito, retiro y simulador
src/api/agroAuth.ts                Login, forgot-password y cambio de contraseña
src/pages/agro/                    Dashboard, cuentas, ahorros, crédito, reportes y configuración
src/lib/agroMappers.ts             Adaptación de respuestas reales a vistas y gráficos
src/lib/agroFormat.ts              Formato monetario, fechas y cálculos
src/styles/connected.css           Ajustes visuales de la interfaz conectada
```

## Alcance y limitaciones conocidas

- El selector de socio guarda únicamente el ID seleccionado en `sessionStorage`; no se almacenan datos financieros ni credenciales en el navegador.
- Los números de cuenta mostrados son una máscara de los últimos 4 caracteres del UUID de la cuenta real, no un número bancario.
- El simulador de rendimiento es referencial y no modifica el plan ni crea movimientos.
- La recuperación de contraseña envía la solicitud real; el envío de correo depende de la configuración del backend.
- Los módulos antiguos de ASOCIA que no forman parte de esta interfaz permanecen en `src/features` y `src/components/ui`, pero no están montados en `App.tsx`.
