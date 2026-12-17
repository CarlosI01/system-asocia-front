# 04 — Migración y verificación SEPS

**Fecha:** 04 de diciembre de 2026  
**Alcance:** Panel Administrativo y endpoints del backend.  
**Exclusión expresa:** el Portal de Socios no fue modificado ni se tocará en esta fase.

---

## 1. Resumen ejecutivo

Se aplicaron las migraciones de separación de cuentas, fondo voluntario para crédito, distribución de rendimientos y trazabilidad SEPS. La base `app_dev` quedó operativa, con el catálogo contable y los permisos nuevos, y se ejecutaron pruebas HTTP/E2E reales contra la API.

Resultado principal:

```text
Migraciones aplicadas: 1764200000000-MemberAccountsProfitDistribution
                       1764300000000-RepairActiveMemberSavingsAccounts

Seed: ejecutado correctamente
E2E: 64/64 comprobaciones correctas
Backend: typecheck y build correctos
Frontend: typecheck y build correctos
```

---

## 2. Migraciones aplicadas

### 2.1 `1764200000000-MemberAccountsProfitDistribution`

Se aplicó correctamente sobre `app_dev`. Incluye:

- `savings.member_savings_accounts.account_type`.
- `savings.savings_entries.value_date`.
- `core.configuration.monto_minimo_fondo_voluntario`.
- Cuentas contables:
  - `SAV-CERTIFICATE`
  - `LOAN-VOLUNTARY`
  - `LOAN-PROFIT-DIST`
- Campos de trazabilidad en comprobantes:
  - `medio_pago`
  - `capital_amount`
  - `interest_amount`
  - `penalty_amount`
- Tablas:
  - `finance.profit_distribution_batches`
  - `finance.profit_distribution_allocations`
- Permisos:
  - `members.read`
  - `fines.read`
  - `credit.profit_distribute`
- Rol:
  - `auditor_contador` — Auditor contador / Junta de Vigilancia.
- Backfill de comprobantes históricos y consolidación de cuentas demo por plan.

### 2.2 Consolidación de cuentas demo

La base contenía cuentas demo duplicadas por plan (`DEMO-LEGACY` y `STANDARD`). La migración las consolidó sin borrar datos:

- Reasignó `savings.savings_entries` a una cuenta canónica.
- Reasignó `savings.contribution_dues` a la misma cuenta.
- Cerró las cuentas duplicadas conservando su historial.

Resultado:

- 8 cuentas de ahorro activas.
- 6 cuentas históricas cerradas, sin saldo.
- Una cuenta activa por socio.
- Sin pérdida de movimientos ni obligaciones.

### 2.3 `1764300000000-RepairActiveMemberSavingsAccounts`

Se agregó y aplicó una migración idempotente de reparación para garantizar que, tras la consolidación, cada socio tuviera exactamente una cuenta activa.

Estado final:

```text
account_type = ordinary_savings, status = active : 8
account_type = ordinary_savings, status = closed : 6
duplicados activos por socio/tipo                   : 0
```

### 2.4 Historial de migraciones

```text
[X] 1 BusinessImprovements1764100000000
[X] 2 MemberAccountsProfitDistribution1764200000000
[X] 3 RepairActiveMemberSavingsAccounts1764300000000
[X] 4 PendingMemberStatus1764400000000
```

La migración `PendingMemberStatus1764400000000` agrega el estado `pending` para prospectos en revisión y se documenta con el escenario de 30 socios en `asocia/docs/07_DATOS_REALES_Y_FLUJO_DE_ROLES.md`.

---

## 3. Seed y catálogo

Se ejecutó:

```bash
npm run seed
```

Resultado:

- 10 roles.
- 28 permisos.
- Rol `auditor_contador`.
- Cuentas contables `SAV-CERTIFICATE`, `LOAN-VOLUNTARY` y `LOAN-PROFIT-DIST`.
- Catálogo financiero idempotente sin duplicados.

Permisos del auditor:

- `members.read`
- `savings.read`
- `loans.read`
- `insurance.read`
- `treasury.read`
- `governance.read`
- `fines.read`
- `reports.view`

Sin permisos de creación, edición, cobro, distribución o aprobación.

---

## 4. Pruebas HTTP/E2E

Comando:

```bash
npm run test:accounts-profit
```

Resultado:

```text
RESUMEN: 64/64 comprobaciones correctas
```

Cobertura verificada:

1. Login administrador y permisos nuevos.
2. `GET /auth/me` con `credit.profit_distribute`, `savings.collect` y `treasury.read`.
3. Consulta y actualización del mínimo del fondo voluntario.
4. Rechazo de depósito bajo el mínimo con `422 VOLUNTARY_DEPOSIT_BELOW_MINIMUM`.
5. Depósito voluntario válido con comprobante.
6. `medio_pago = EFECTIVO` y `TRANSFERENCIA` normalizados.
7. Separación de capital e interés.
8. Replay idempotente de depósito.
9. Depósitos para varios socios.
10. Saldos separados por cuenta.
11. Bloqueo de fondos por crédito activo.
12. Retiro voluntario bloqueado con `422 INSUFFICIENT_VOLUNTARY_FUND_AVAILABLE`.
13. Retiro voluntario válido con comprobante.
14. Extracto filtrado por `accountType`.
15. Fecha valor (`value_date`) en movimientos.
16. Preview de distribución de rendimientos.
17. Reparto exacto de `100.00` en centavos.
18. Distribución de rendimientos con asignaciones.
19. Comprobante por socio con interés separado.
20. Replay idempotente de distribución.
21. Listado e historial de lotes.
22. Reporte `savings-accounts`.
23. Reporte `profit-distributions`.
24. Reporte `receipts`.
25. Exportación CSV con `text/csv`.
26. Asignación temporal del rol `auditor_contador`.
27. Auditor con lecturas `200`.
28. Auditor sin `savings.collect` ni `credit.profit_distribute`.
29. Auditor sin acceso a depósitos (`403`).
30. Auditor sin acceso a distribución (`403`).
31. Restauración de configuración.
32. Restauración de roles.

---

## 5. Estado final de la base

Después de la limpieza de datos de prueba:

```text
Lotes de distribución            : 0
Asignaciones de rendimiento      : 0
Movimientos voluntarios          : 0
Cuentas voluntarias vacías       : 0
Comprobantes base                : 41
Configuración mínimo voluntario  : 0.00
Rol del socio de prueba          : member
Idempotencia de prueba           : 0
```

Los eventos de auditoría generados por las pruebas se conservan.

---

## 6. Verificación técnica

Backend:

```bash
npm run typecheck   # correcto
npm run build       # correcto
```

Frontend:

```bash
npm run typecheck   # correcto
npm run build       # correcto
```

El build del frontend se completó sin advertencia de bundle superior a 500 kB.

---

## 7. Comportamiento funcional ya operativo

### 7.1 Tres cuentas por socio

- `contribution_certificate`: certificados de aportación / capital social.
- `ordinary_savings`: ahorro ordinario, retirable en el cierre anual.
- `voluntary_credit_fund`: fondo voluntario para crédito, con bloqueo por garantías.

### 7.2 Fondo voluntario

- Depósitos con fecha exacta.
- Retiros con control de liquidez.
- Validación de saldo no bloqueado.
- Monto mínimo configurable.
- Comprobante secuencial.
- Bloqueo dinámico por capital pendiente de créditos activos, con prelación:

```text
fondo voluntario → ahorro ordinario → certificados
```

### 7.3 Distribución de rendimientos

- Saldo promedio diario ponderado (`capital × días`).
- Reparto exacto en centavos.
- Una distribución por período cerrado.
- Asiento contable por socio.
- Comprobante por socio.
- Idempotencia.
- Auditoría y notificaciones.

### 7.4 Trazabilidad SEPS

Cada comprobante nuevo incluye:

- Número secuencial.
- `medio_pago`: `EFECTIVO` o `TRANSFERENCIA`.
- Capital.
- Interés.
- Penalidad.
- Fecha valor.
- Referencia al asiento contable.

---

## 8. Estado actual del Panel Administrativo y plan de integración visual

Esta sección resume el diagnóstico y el plan propuesto. **No implica que estos cambios visuales ya estén aplicados.**

### 8.1 Estado encontrado

- Las 3 cuentas ya existen en backend y en la ficha del socio hay indicadores, pero no están presentadas como secciones independientes con acciones.
- El Fondo Voluntario está dentro de la pestaña de Aportaciones, no como sección propia del menú.
- La distribución de rendimientos existe en `/profit-distributions`, con vista previa, historial y detalle.
- El resumen del fondo voluntario no muestra días/tiempo de permanencia ni total aportado/rendimientos.
- Los comprobantes nuevos aún se generan como `RC-...`, no como `COM-...`.
- El desglose capital/interés existe en backend, pero no siempre se muestra en pantalla.
- El rol `auditor_contador` ya tiene permisos de lectura, pero las acciones deben ocultarse explícitamente en la nueva sección.

### 8.2 Decisiones propuestas

1. **Certificados de Aportación:** permitir depósitos y bloquear retiros por ser capital social obligatorio. El selector mostrará las 3 cuentas; un retiro de certificados responderá `422 CERTIFICATE_WITHDRAWAL_NOT_ALLOWED`.
2. **Comprobantes:** los nuevos comprobantes usarán `COM-YYYY-NNNNNN`. Los históricos `RC-...` se conservan.
3. **Documentación nueva:** crear `asocia/docs/05_CUENTAS_SEPS_Y_FONDO_VOLUNTARIO.md`.
4. **Portal de Socios:** no se tocará.

### 8.3 Endpoint propuesto

```http
POST /api/v1/savings/account-movements
Authorization: Bearer <token>
Idempotency-Key: <uuid>
Content-Type: application/json

{
  "memberId": "uuid",
  "accountType": "contribution_certificate | ordinary_savings | voluntary_credit_fund",
  "direction": "deposit | withdrawal",
  "amount": "100.00",
  "method": "cash | bank_transfer",
  "valueDate": "2026-12-04",
  "period": "2026-12",
  "externalReference": "opcional",
  "note": "opcional"
}
```

Reglas:

- **Certificados:** solo depósito; se traduce a aportación y actualiza la obligación del período.
- **Ahorro ordinario:** depósito/retiro; retiro solo en diciembre y sobre saldo no bloqueado.
- **Fondo voluntario:** depósito/retiro; valida mínimo, liquidez y bloqueo por crédito vigente.
- Todos devuelven comprobante normalizado `COM-...`.
- Permiso: `savings.collect`.
- Auditor: `403` en creación.

### 8.4 Pantallas propuestas

**Ficha del socio:**

- Certificados de Aportación.
- Ahorro Ordinario.
- Fondo Voluntario para Crédito.
- Acciones de depósito/retiro según permisos.
- Modal con selector de cuenta, dirección, EFECTIVO/TRANSFERENCIA y fecha valor.

**Nueva sección “Fondo Voluntario y Rendimientos”:**

- Resumen total de la Caja.
- Detalle por socio: aportado, retirado, rendimientos, saldo, bloqueado, disponible, primer depósito, días en el fondo y último movimiento.
- Distribución de rendimientos con vista previa y botón “Acreditar rendimientos”.
- Historial de lotes con detalle de asignaciones y comprobantes.
- Auditor con lectura completa y sin botones de acción.

### 8.5 Archivos previstos para la siguiente fase

**Backend nuevos:**

- `backend/src/modules/savings/account-movement.service.ts`

**Backend modificados:**

- `backend/src/modules/savings/savings.schema.ts`
- `backend/src/modules/savings/savings.service.ts`
- `backend/src/modules/savings/savings.controller.ts`
- `backend/src/modules/savings/savings.routes.ts`
- `backend/src/modules/treasury/treasury.service.ts`
- `backend/src/modules/finance/ledger.service.ts`
- `backend/scripts/e2e-accounts-profit.cjs`

**Frontend nuevos:**

- `asocia/src/features/voluntary-fund/VoluntaryFundPage.tsx`
- `asocia/src/features/savings/AdminAccountMovementDialog.tsx`
- `asocia/src/features/receipts/ReceiptDetailModal.tsx`
- `asocia/docs/05_CUENTAS_SEPS_Y_FONDO_VOLUNTARIO.md`

**Frontend modificados:**

- `asocia/src/app/AppShell.tsx`
- `asocia/src/App.tsx`
- `asocia/src/features/members/MemberDetailPage.tsx`
- `asocia/src/features/savings/SavingsPage.tsx`
- `asocia/src/features/savings/api.ts`
- `asocia/src/features/savings/hooks.ts`
- `asocia/src/features/savings/schemas.ts`
- `asocia/src/features/credit/CreditPage.tsx`
- `asocia/src/features/profit-distributions/ProfitDistributionPage.tsx`
- `asocia/src/features/savings/VoluntaryFundPanel.tsx`

---

## 9. Documentos relacionados

- `backend/PROGRESO_BACKEND.md` — memoria técnica del backend.
- `backend/docs/api.md` — contrato HTTP.
- `backend/README.md` — instalación, migraciones y pruebas.
- `asocia/IMPLEMENTATION_STATUS.md` — estado del frontend.

Este archivo documenta la fase de migración y verificación SEPS. La integración visual del Panel Administrativo descrita en la sección 8 fue aprobada e implementada; su detalle operativo, técnico y de pruebas está en `docs/05_CUENTAS_SEPS_Y_FONDO_VOLUNTARIO.md`.
