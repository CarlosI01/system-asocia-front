# Innovación del Agro — estado de implementación del frontend

**Fecha:** 16 de diciembre de 2026

**Alcance:** interfaz React 19 + TypeScript + Vite conectada a la API real ASOCIA (`http://127.0.0.1:4100/api/v1`, base `app_dev`). El módulo **Metas de Ahorro** y el store local de demostración fueron eliminados del sistema.

## Implementado

- **Autenticación real:** login por correo/usuario/cédula, refresh de tokens, logout con revocación, recuperación de contraseña y cambio de contraseña.
- **Portal por rol:**
  - Administración/Tesorería: selector de **socio gestionado** con carga de datos reales por `memberId`.
  - Socio: carga de su propio portal mediante `/members/me`.
- **Inicio:** 3 KPIs reales (saldo total, rendimientos acumulados, aporte mensual del plan), evolución del saldo y distribución por cuentas construidas desde el extracto real, últimos movimientos y acciones rápidas condicionadas por permisos.
- **Mis Cuentas:** 3 cuentas reales (Ahorro Ordinario, Fondo Voluntario, Certificados de Aportación), disponibilidad, bloqueo por garantías, filtros, extracto CSV y acciones de depósito/retiro.
- **Depósitos / Ahorros:** historial real con búsqueda, filtros, paginación, comprobantes y exportación CSV.
- **Préstamos / Crédito:** detalle real del crédito, cronograma, cuotas vencidas, registro de pagos con comprobante, cupo elegible evaluado por la API, simulador con la política vigente y solicitudes guardadas como borrador real.
- **Reportes:** flujo mensual, distribución, cumplimiento de aportes, detalle mensual, CSV e impresión/PDF.
- **Configuración:** perfil socio (editable con permisos), seguridad (cambio de contraseña real), plan de ahorro y parámetros de la Caja (edición con permisos).
- **Notificaciones reales:** bandeja del socio, no leídas, marcado individual y masivo.
- **Diseño:** paleta 60/30/10, tipografías locales Fraunces/Manrope, responsive 390–1440 px, modales con foco atrapado/Escape y estados de carga/error/vacío.

## Archivos retirados

- `src/pages/agro/GoalsPage.tsx`
- `src/store/useAgroStore.ts` (estado local de demostración)
- Reglas CSS principales de metas y tarjeta de meta en barra lateral

## Verificación realizada

- `npm run typecheck` — correcto.
- `npm run build` — correcto.
- Pruebas en navegador real contra la API:
  - Login administrador y socio, recuperación de contraseña real.
  - Notificaciones: marcar como leída actualiza API y contador.
  - Cambio de socio gestionado (AS-005 ↔ AS-009) con recarga de datos.
  - Depósito real con comprobante (AS-009) y retiro real con comprobante; validación de saldo disponible.
  - Pago real de cuota vencida de AS-005: el crédito pasa a “Al día”, próxima cuota 6 ene 2027.
  - Solicitud de crédito: validación de formulario y cancelación sin crear borradores.
  - Reportes: rango, CSV y tarjeta de cumplimiento de aportes.
  - Configuración: PATCH de perfil, rechazo de contraseña actual incorrecta y PUT de parámetros.
  - Portal del socio: acciones restringidas, solo lectura y solicitud de crédito disponible.
  - Responsive: 390 px y 1024 px sin desbordamiento horizontal en todos los módulos.

## Datos de prueba generados en `app_dev`

Durante la verificación de integración se registraron operaciones reales de prueba:

- Depósito de **$10.00** en Ahorro Ordinario de **AS-005** (comprobante `COM-2026-000233`, queda como saldo de prueba).
- Depósito y retiro de **$10.00** en **AS-009** (neto cero).
- Pago de la **cuota 2** del crédito `CR-001` de **AS-005** (`COM-2026-000236`); el crédito queda al día.
- Algunas notificaciones de AS-005 marcadas como leídas.
- Perfil y parámetros de la Caja guardados con los mismos valores existentes.

## Pendientes / recomendaciones

- Definir si se requiere un flujo de recuperación de contraseña con pantalla de restablecimiento (la API ya emite token; falta envío de correo y vista).
- Si se desea que el socio presente solicitudes directamente, completar en la interfaz el checklist documental o integrar el flujo administrativo existente.
- Antes de producción: restringir CORS al dominio final y evaluar persistencia segura de sesión (cookie HttpOnly).
