# 08 — Reglas administrativas de la directiva

**Alcance:** Panel Administrativo y API interna. El Portal de Socios no fue modificado.

## 1. Migraciones aplicadas en `app_dev`

| Migración | Contenido |
|---|---|
| `1764500000000-AdminBusinessRulesSchema` | Columnas nuevas en `core.configuration`; valores nuevos en `credit.application_status` y `core.member_status`; checklist documental; `credit.payment_extension_requests`; columnas de asistencia en `governance.attendance_records`; `core.member_liquidations`; `finance.payment_receipts.admin_fee_amount`; permisos `loans.committee_approve` y `loans.presidency_approve`. |
| `1764510000000-AdminBusinessRulesBackfill` | Migra estados históricos de solicitudes al flujo de dos niveles y crea los productos **Crédito Productivo** (USD 400, 4 meses) y **Crédito Emergente** (USD 20–200, 1–12 meses). |

> `migrationsTransactionMode: 'each'` en `backend/src/config/database.ts` permite agregar valores de enum en una migración y usarlos en la siguiente.

## 2. Parámetros configurables

Pantalla: **Parámetros de la Caja** (`/settings`, sidebar administrativo).
API: `GET/PUT /api/v1/configuration`.

- `montoGastoAdministrativo` (default `1.00`)
- `plazoMinimoRetiroAhorroDias` (default `365`)
- `montoMultaInasistenciaReunion` (default `5.00`, sincronizado con la política de multas vigente)
- `periodoVigenciaTasasAnio` (default año actual)

## 3. Certificados de Aportación y Ahorro Anual

- En el Panel Administrativo, `voluntary_credit_fund` se presenta como **Ahorro Anual**; se eliminó la etiqueta “Fondo Voluntario”.
- Los retiros parciales de Ahorro Anual se bloquean con `422 ANNUAL_SAVINGS_LOCK_PERIOD` hasta que transcurran los días configurados desde el primer depósito del ciclo. La respuesta incluye primer depósito y fecha habilitada.
- En cada retiro de Ahorro Anual se descuenta automáticamente el Gasto Administrativo. El asiento debita el pasivo del socio por el bruto, acredita caja por el neto y acredita la cuenta de ingresos del fondo por el gasto. El comprobante expone `adminFee` y el neto entregado.

## 4. Crédito

- Catálogo editable: crear tipo de crédito, editar generando nueva versión y activar/desactivar producto.
- Checklist obligatorio antes de presentar: `solicitud_credito`, `cedula`, `planilla_luz` (archivo hasta 700 KB o registro con referencia/nota).
- Flujo: `draft → pendiente_comite → aprobado_comite → aprobado_presidencia → desembolsado` (o `rejected`).
- La aprobación de Comité solo se permite de **lunes a jueves** (hora `America/Guayaquil`) y requiere `loans.committee_approve`. Presidencia requiere `loans.presidency_approve` y no puede superar el monto aprobado por Comité.
- Prórrogas: `POST /api/v1/loans/{loanId}/installments/{installmentId}/extension-requests`; revisión en `POST /api/v1/credit/extension-requests/{id}/review`. Las cuotas pagadas o préstamos no operativos se rechazan.

## 5. Secretaría

Pantalla: **Secretaría** (`/secretariat`). API: `/api/v1/secretariat/*`.

- Certificado de Socio Activo imprimible/PDF con datos, fecha de ingreso y estado “AL DÍA” o “CON PENDIENTES”.
- Hoja de asistencia imprimible con todos los socios activos y espacio de firma por reunión/asamblea.
- Registro posterior con 4 estados: `present`, `present_substitute` (sustituto activo obligatorio), `justified` (justificativo obligatorio) y `unjustified_absent` (genera automáticamente multa pendiente por el monto configurado; si se corrige, la multa impaga se exonera).

## 6. Baja y liquidación de haberes

Pantalla: **Baja y liquidación** (`/liquidations`). API: `/api/v1/liquidations/*`.

- Bloqueo si el socio tiene créditos vigentes con saldo > 0 o figura como garante de otro crédito activo.
- Cálculo: `(+) Certificados de Aportación + (+) Ahorros Anuales + (+) Rendimientos − (−) Multas pendientes − (−) Gasto Administrativo`.
- Al ejecutar: asientos contables por fondo, descuento/aplicación de multas, cierre de cuentas de ahorro, acta `LIQ-YYYY-NNNNNN`, evento de estado y cambio a `inactivo_liquidado` (visible como **Inactivo liquidado**).

## 7. Verificación

- `npm run typecheck` y `npm run build` correctos en backend y frontend.
- Migraciones `1764500000000` y `1764510000000` aplicadas en `app_dev`.
- Pruebas HTTP reales: 17/17 comprobaciones (configuración, catálogo de crédito, estados migrados, secretaría, certificado, parámetros de ahorro, bloqueo de permanencia mínima, vista previa de liquidación, bloqueo por crédito vigente, prórrogas y validaciones de flujo).
