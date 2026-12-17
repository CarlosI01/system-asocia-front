# 05 — Cuentas SEPS y Fondo Voluntario

**Estado:** implementado en el Panel Administrativo.  
**Fecha:** 04/12/2026.  
**Alcance:** Certificados de Aportación, Ahorro Ordinario, Fondo Voluntario para Crédito, movimientos unificados, comprobantes `COM-YYYY-NNNNNN`, registro directo de aportes y retiros desde la sección de Fondo Voluntario, distribución de rendimientos y acceso de solo lectura para `auditor_contador`.

> El Portal de Socios no fue modificado. Todos los cambios descritos aquí pertenecen al Panel Administrativo y a la API interna.

---

## 1. Resumen funcional

La ficha del socio presenta ahora **tres tarjetas independientes**, una por cada cuenta SEPS:

| Cuenta | `accountType` | Regla principal |
|---|---|---|
| Certificados de Aportación | `contribution_certificate` | Capital social obligatorio. Solo admite depósitos. Se imputan a la obligación del período. |
| Ahorro Ordinario | `ordinary_savings` | Admite depósitos y retiros. El retiro solo se permite en el mes de cierre anual y sobre saldo no bloqueado. |
| Fondo Voluntario para Crédito | `voluntary_credit_fund` | Admite depósitos y retiros. Valida mínimo, liquidez de caja y bloqueo por créditos vigentes. |

Cada tarjeta muestra saldo, disponible y, cuando aplica, monto bloqueado como garantía. Los botones de acción solo aparecen para usuarios con permiso `savings.collect`.

También se incorporó una sección propia en el menú: **“Fondo Voluntario y Rendimientos”**, con resumen de la Caja, detalle por socio, distribución de rendimientos e historial de lotes.

---

## 2. Endpoint unificado de movimientos

### 2.1 Contrato

```http
POST /api/v1/savings/account-movements
Authorization: Bearer <token>
Idempotency-Key: <uuid>
Content-Type: application/json
```

```json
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

- `period` solo es relevante para Certificados de Aportación. Si se omite, se toma el mes de `valueDate`.
- `method` se normaliza a `EFECTIVO` o `TRANSFERENCIA` en el comprobante.
- La respuesta `201` devuelve el comprobante normalizado y metadatos del movimiento:

```json
{
  "data": {
    "id": "uuid",
    "receiptNumber": "COM-2026-000042",
    "amount": "100.00",
    "medioPago": "EFECTIVO",
    "capital": "100.00",
    "interest": "0.00",
    "penalty": "0.00",
    "receivedOn": "2026-12-04",
    "status": "confirmed"
  },
  "accountType": "ordinary_savings",
  "direction": "deposit",
  "valueDate": "2026-12-04",
  "traceId": "..."
}
```

Un reintento con la misma `Idempotency-Key` devuelve `200` y el mismo comprobante.

### 2.2 Permisos

- Requiere `savings.collect`.
- El rol `auditor_contador` no tiene `savings.collect`: recibe `403 FORBIDDEN`.
- La lectura del fondo voluntario y de los lotes de rendimientos sigue disponible para `savings.read`, `treasury.read`, `loans.read` y `reports.view`, según corresponda.

### 2.3 Errores de negocio relevantes

| Código | HTTP | Cuándo ocurre |
|---|---:|---|
| `CERTIFICATE_WITHDRAWAL_NOT_ALLOWED` | 422 | Se intenta retirar de Certificados de Aportación. |
| `SAVINGS_WITHDRAWAL_OUTSIDE_ANNUAL_CLOSE` | 422 | Retiro de Ahorro Ordinario fuera del mes de cierre anual. |
| `INSUFFICIENT_MEMBER_BALANCE` | 422 | El saldo no bloqueado no cubre el retiro. |
| `INSUFFICIENT_VOLUNTARY_FUND_AVAILABLE` | 422 | El retiro del fondo voluntario afecta fondos bloqueados por crédito. |
| `VOLUNTARY_DEPOSIT_BELOW_MINIMUM` | 422 | Depósito inferior al mínimo configurado. |
| `INSUFFICIENT_FUNDS` | 422 | La caja del fondo no tiene liquidez. |
| `PERIOD_CLOSED` | 409 | El período contable está cerrado. |
| `IDEMPOTENCY_KEY_REUSED` | 409 | La clave idempotente se usó con otro cuerpo. |

### 2.4 Trazabilidad

Cada movimiento:

- crea o reutiliza la cuenta del socio;
- genera asiento contable en el fondo correspondiente;
- registra el movimiento en `savings.savings_entries` con `value_date`;
- crea un comprobante en `finance.payment_receipts`;
- guarda `medio_pago`, `capital_amount`, `interest_amount` y `penalty_amount`;
- registra auditoría y notificación al socio cuando corresponde.

---

## 3. Comprobantes secuenciales `COM-YYYY-NNNNNN`

Los comprobantes nuevos usan la secuencia:

```text
COM-<año>-<6 dígitos>
Ejemplo: COM-2026-000042
```

Reglas:

- La secuencia se calcula por asociación dentro de `nextReceiptNumber`.
- Los comprobantes históricos con prefijo `RC-` se conservan sin reescribir.
- La numeración sigue siendo única por asociación.
- Aplica a aportaciones, movimientos de ahorro, fondo voluntario, pagos de crédito, rendimientos y demás recibos nuevos.

El detalle del comprobante se puede abrir desde:

- el extracto de ahorro;
- los movimientos del fondo voluntario;
- el historial de pagos de crédito;
- las asignaciones de rendimientos;
- el resultado de un movimiento recién registrado.

El modal muestra número, estado, monto, socio, fondo, medio de pago, capital, interés, penalidad, asiento contable, obligación imputada y movimiento de ahorro.

---

## 4. Ficha del socio

Archivo principal: `asocia/src/features/members/MemberDetailPage.tsx`.

Se agregaron tres tarjetas independientes con acciones:

1. **Certificados de Aportación**
   - Muestra saldo y disponible.
   - Solo permite depositar.
   - El modal reutiliza el formulario unificado y fija el período de la obligación.

2. **Ahorro Ordinario**
   - Muestra saldo y disponible.
   - Permite depositar y retirar.
   - El backend aplica la regla de cierre anual y saldo no bloqueado.

3. **Fondo Voluntario para Crédito**
   - Muestra saldo, disponible y bloqueado.
   - Permite depositar y retirar.
   - El backend valida mínimo, liquidez y garantías de créditos activos.

Las tarjetas se alimentan de `GET /savings/members/{memberId}` y caen al resumen de la ficha mientras termina la carga.

### Modal unificado

Archivo: `asocia/src/features/savings/AdminAccountMovementDialog.tsx`.

Incluye:

- selector de cuenta;
- dirección depósito/retiro;
- selector buscable de socio cuando el modal se abre fuera de una ficha (por código o nombre);
- saldo actual y disponible del Fondo Voluntario del socio seleccionado;
- monto con el mínimo configurado por la Caja visible debajo del campo;
- medio de pago **EFECTIVO / TRANSFERENCIA**;
- campo **Número de referencia / comprobante bancario** visible y obligatorio cuando el medio de pago es **TRANSFERENCIA**;
- fecha valor con nota informativa sobre el cálculo de días de permanencia para rendimientos;
- compromiso de permanencia sugerido: *Libre / Según liquidez*, *90 días*, *180 días* o *360 días*, guardado en la nota del movimiento;
- observación / motivo del movimiento;
- período de obligación para certificados;
- validación Zod y mensajes de error del backend;
- generación de `Idempotency-Key` automática.

El retiro queda deshabilitado cuando la cuenta seleccionada es Certificados de Aportación.

Al confirmar, se abre de inmediato el comprobante `COM-...` generado. El modal del comprobante permite **descargarlo como imagen PNG**, **imprimirlo o guardarlo como PDF**, **copiar la imagen** y **enviarlo por WhatsApp** con un resumen ejecutivo. Ver la sección 11 y el documento `06_INTEGRACION_WHATSAPP_ADMIN.md`.

---

## 5. Sección “Fondo Voluntario y Rendimientos”

Ruta: `/voluntary-fund`  
Archivo: `asocia/src/features/voluntary-fund/VoluntaryFundPage.tsx`.

### 5.1 Resumen del fondo

Incluye:

- total en caja;
- total aportado;
- total retirado;
- rendimientos acreditados;
- saldo bloqueado;
- saldo disponible;
- número de socios.

### 5.2 Detalle por socio

La tabla muestra por socio:

- aportado;
- retirado;
- rendimientos;
- saldo;
- bloqueado;
- disponible;
- primer depósito;
- días en el fondo;
- último movimiento.

El detalle ampliado permite consultar los movimientos del fondo voluntario y abrir cada comprobante.

### 5.3 Distribución de rendimientos

La pestaña de rendimientos reutiliza el panel de distribución existente y conserva:

- previsualización por período cerrado;
- cálculo por saldo promedio diario;
- botón **“Acreditar rendimientos”**;
- historial de lotes;
- detalle de asignaciones por socio;
- comprobantes `COM-...` por asignación.

El botón de acreditación solo aparece con permiso `credit.profit_distribute`.

### 5.4 Rol `auditor_contador`

El auditor contable puede:

- entrar a la sección;
- consultar resumen, detalle por socio y movimientos;
- consultar el historial de lotes y el detalle de asignaciones;
- abrir comprobantes.

No puede:

- registrar depósitos ni retiros;
- acreditar rendimientos;
- ejecutar reversos;
- ver botones de acción.

La interfaz oculta las acciones y la API responde `403` si se intenta invocar una mutación.

### 5.5 Registro directo desde la sección

La cabecera de `/voluntary-fund` incorpora dos acciones principales para usuarios con permiso `savings.collect`:

- **+ Registrar aporte al Fondo Voluntario**;
- **Registrar retiro**.

Ambas abren el modal unificado sin exigir entrar primero a la ficha de un socio. El modal:

1. fija la cuenta **Fondo Voluntario para Crédito**;
2. muestra un **selector buscable de socios** por código o nombre, con saldo actual y disponible del fondo;
3. solicita monto, medio de pago, referencia bancaria cuando corresponde, fecha valor, compromiso de permanencia y observación;
4. guarda el compromiso de permanencia dentro de la nota del movimiento;
5. al confirmar, abre el comprobante `COM-...` generado con opciones de descarga y compartición.

El formulario conserva las validaciones del backend: monto mínimo del fondo, liquidez de caja, saldo disponible no bloqueado y período contable abierto. Para transferencias, la referencia es obligatoria en el formulario para evitar movimientos sin respaldo bancario.

---

## 6. Backend implementado

### 6.1 Archivos nuevos

- `backend/src/modules/savings/account-movement.service.ts`

### 6.2 Archivos modificados

- `backend/src/modules/savings/savings.schema.ts`
  - esquema `accountMovementSchema`;
  - tipo `AccountMovementInput`.
- `backend/src/modules/savings/savings.service.ts`
  - enriquecimiento de `listVoluntaryFund` con aportado, retirado, rendimientos, primer depósito, días en el fondo y último movimiento.
- `backend/src/modules/savings/savings.controller.ts`
  - acción `createAccountMovement`.
- `backend/src/modules/savings/savings.routes.ts`
  - `POST /savings/account-movements` con `savings.collect`.
- `backend/src/modules/treasury/treasury.service.ts`
  - devuelve `receiptId` en el resultado de movimientos para que la fachada unificada recupere el comprobante.
- `backend/src/modules/finance/ledger.service.ts`
  - nueva secuencia de comprobantes `COM-YYYY-NNNNNN`.
- `backend/scripts/e2e-accounts-profit.cjs`
  - cobertura del endpoint unificado, secuencia COM, detalle enriquecido y bloqueo del auditor.

No se agregó una migración de base de datos: la implementación reutiliza las tablas y columnas ya existentes (`member_savings_accounts`, `savings_entries`, `payment_receipts`, `payment_allocations`, `journal_entries`, `profit_distribution_*`).

### 6.3 Flujo interno

```text
POST /savings/account-movements
        │
        ├─ contribution_certificate ──► savingsService.recordContribution
        ├─ ordinary_savings ──────────► treasuryService.recordMovement
        └─ voluntary_credit_fund ─────► savingsService.recordVoluntaryDeposit
                                        savingsService.withdrawVoluntaryFund
        │
        └─ comprobante COM + asiento + movimiento de ahorro + auditoría
```

La fachada conserva las validaciones de cada dominio y evita duplicar reglas contables en el frontend.

---

## 7. Frontend implementado

### 7.1 Archivos nuevos

- `asocia/src/features/voluntary-fund/VoluntaryFundPage.tsx`
  - acciones directas de aporte y retiro en la cabecera.
- `asocia/src/features/savings/AdminAccountMovementDialog.tsx`
  - selector buscable de socios, saldos del fondo, respaldo financiero y compromiso de permanencia.
- `asocia/src/features/receipts/ReceiptDetailModal.tsx`
  - acciones de descarga y compartición del comprobante `COM-...`.

### 7.2 Archivos modificados

- `asocia/src/app/AppShell.tsx`
  - nueva entrada “Fondo Voluntario y Rendimientos”.
- `asocia/src/App.tsx`
  - nueva ruta `/voluntary-fund`;
  - `/profit-distributions` redirige a la nueva sección.
- `asocia/src/features/members/MemberDetailPage.tsx`
  - tres tarjetas independientes con acciones.
- `asocia/src/features/savings/SavingsPage.tsx`
  - comprobantes del extracto abren el modal de detalle.
- `asocia/src/features/savings/api.ts`
  - tipos de cuentas, movimiento y detalle enriquecido;
  - método `createAccountMovement`.
- `asocia/src/features/savings/hooks.ts`
  - hook `useCreateAccountMovement` e invalidación de cachés.
- `asocia/src/features/savings/schemas.ts`
  - esquema del movimiento unificado y etiquetas de cuentas;
  - compromiso de permanencia y validación de referencia obligatoria para transferencias.
- `asocia/src/features/credit/CreditPage.tsx`
  - comprobantes de pago de crédito abren el modal de detalle.
- `asocia/src/features/profit-distributions/ProfitDistributionPage.tsx`
  - panel reutilizable, botón “Acreditar rendimientos” y comprobantes COM.
- `asocia/src/features/savings/VoluntaryFundPanel.tsx`
  - columnas enriquecidas y comprobantes abribles.

---

## 8. Pruebas ejecutadas

### 8.1 Frontend

```powershell
cd asocia
npm run typecheck
npm run build
```

Resultado: compilación TypeScript y build de Vite correctos (verificado nuevamente el 04/12/2026 tras incorporar el registro directo desde `/voluntary-fund`).

### 8.2 Backend

```powershell
cd backend
npm run typecheck
npm run build
npm run test:accounts-profit
npm run test:portal-e2e
```

Resultado: `82/82 comprobaciones correctas` en cuentas, fondo voluntario y rendimientos; el E2E del Portal de Socios también finalizó correctamente, sin cambios de código en el Portal.

Cobertura E2E relevante:

- login y permisos de administrador;
- rechazo de depósito bajo mínimo;
- depósito voluntario y replay idempotente;
- comprobante nuevo `COM-YYYY-NNNNNN`;
- rechazo de retiro de Certificados con `CERTIFICATE_WITHDRAWAL_NOT_ALLOWED`;
- depósito a Certificados que actualiza la obligación del período;
- depósito y retiro de Ahorro Ordinario;
- depósito voluntario por el endpoint unificado;
- detalle enriquecido del fondo voluntario;
- retiro bloqueado por garantía de crédito;
- extracto filtrado por cuenta con fecha valor;
- previsualización y acreditación de rendimientos;
- comprobantes COM en las asignaciones;
- reportes y CSV;
- rol `auditor_contador` con lectura y sin mutaciones (`403`).

---

## 9. Ejemplo de uso

### Depósito a Ahorro Ordinario

```bash
curl -X POST http://127.0.0.1:4100/api/v1/savings/account-movements \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: 4a4e4f2e-ordinary-001" \
  -H "Content-Type: application/json" \
  -d '{
    "memberId": "00000000-0000-0000-0000-000000000000",
    "accountType": "ordinary_savings",
    "direction": "deposit",
    "amount": "25.00",
    "method": "bank_transfer",
    "valueDate": "2026-12-04",
    "note": "Depósito de prueba"
  }'
```

### Retiro de Certificados (rechazado)

```bash
curl -X POST http://127.0.0.1:4100/api/v1/savings/account-movements \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: 4a4e4f2e-certificate-001" \
  -H "Content-Type: application/json" \
  -d '{
    "memberId": "00000000-0000-0000-0000-000000000000",
    "accountType": "contribution_certificate",
    "direction": "withdrawal",
    "amount": "10.00",
    "method": "cash",
    "valueDate": "2026-12-04"
  }'
```

Respuesta esperada:

```json
{
  "status": 422,
  "code": "CERTIFICATE_WITHDRAWAL_NOT_ALLOWED",
  "message": "Los Certificados de Aportación son capital social obligatorio y no admiten retiros."
}
```

---

## 10. Mantenimiento

- Para cambiar el mínimo del fondo voluntario: `core.configuration.monto_minimo_fondo_voluntario`.
- Para cambiar el mes de retiro de ahorro ordinario: `core.configuration.mes_cierre_anual`.
- La secuencia de comprobantes se calcula por asociación; no se debe editar manualmente.
- Los comprobantes históricos `RC-` no se migran ni se renumeran.
- Cualquier nueva cuenta SEPS debe agregarse en `SAVINGS_ACCOUNT_TYPES`, en las etiquetas del frontend y en las reglas de `account-movement.service.ts`.

---

## 11. Mejoras de claridad del Fondo Voluntario

**Fecha:** 05/12/2026.  
**Alcance:** Panel Administrativo. El Portal de Socios no fue modificado.

### 11.1 Desglose visible del fondo

Se unificó la lectura del Fondo Voluntario con cuatro conceptos explícitos:

| Concepto | Cálculo | Dónde se muestra |
|---|---|---|
| Capital aportado neto | Depósitos al fondo menos retiros | Resumen de `/voluntary-fund`, tabla por socio y tarjeta de la ficha |
| Rendimientos acreditados | Suma de `profit_distribution` | Resumen, tabla, detalle del socio y tarjeta de la ficha |
| Saldo bloqueado en garantías | Parte del saldo comprometida por créditos activos/vencidos | Resumen, tabla y tarjeta de la ficha |
| Disponible para retiro | Saldo total menos bloqueo | Resumen, tabla, detalle y modal de retiro |

Además, el **saldo total** se conserva como referencia y se explica su composición:

```text
Saldo total = capital aportado neto + rendimientos acreditados
Disponible para retiro = saldo total - saldo bloqueado en garantías
```

La página `/voluntary-fund` incorpora una nota explicativa y tarjetas separadas para:

- total en caja;
- capital aportado neto;
- rendimientos acreditados;
- disponible para retiro;
- bloqueado en garantías;
- aportes brutos;
- retiros;
- número de socios.

La tabla por socio reemplazó las columnas aisladas de “Aportado” y “Retirado” por **Capital aportado neto**, con una segunda línea que muestra los aportes y retiros que lo componen. También se mantienen rendimientos, saldo total, bloqueo y disponible.

### 11.2 Tarjeta de la ficha del socio

Archivo: `asocia/src/features/members/MemberDetailPage.tsx`.

La tarjeta **Fondo Voluntario para Crédito** ahora muestra:

- saldo total;
- capital aportado neto;
- rendimientos acreditados;
- saldo bloqueado en garantías;
- disponible para retiro.

Los datos se toman de `GET /savings/voluntary-fund` y se cruzan por `memberId`. Si la consulta aún no responde, la tarjeta cae al resumen de `GET /savings/members/{memberId}` sin romper la ficha.

### 11.3 Retiro guiado en el modal unificado

Archivo: `asocia/src/features/savings/AdminAccountMovementDialog.tsx`.

Cuando la cuenta es **Fondo Voluntario para Crédito** y la dirección es **Retiro**, el modal muestra un cuadro resumen con:

- disponible para retiro;
- rendimientos acreditados;
- saldo total;
- saldo bloqueado en garantías.

Sobre el campo de monto se agregaron dos acciones rápidas:

1. **Retirar solo rendimientos ($X)**  
   Disponible solo cuando hay rendimientos mayores a cero. Autocompleta el monto con los rendimientos, limitado al disponible no bloqueado, y guarda el motivo `Retiro de rendimientos`.

2. **Retirar todo el disponible ($Y)**  
   Autocompleta todo el saldo no bloqueado. Guarda como motivo `Liquidación de fondo voluntario` o `Retiro parcial del disponible` cuando existe bloqueo por garantía.

El campo de observación cambió a **Motivo del retiro** y viaja en la nota del movimiento y en el comprobante. Para `TRANSFERENCIA` se mantiene la regla existente: el **Número de referencia / comprobante bancario** es obligatorio y se guarda en el comprobante y en el asiento contable.

### 11.4 Archivos modificados

- `asocia/src/features/voluntary-fund/VoluntaryFundPage.tsx`
  - tarjetas y tabla con capital neto, rendimientos, bloqueo y disponible;
  - nota explicativa del cálculo;
  - detalle del socio con el mismo desglose.
- `asocia/src/features/members/MemberDetailPage.tsx`
  - tarjeta del Fondo Voluntario con desglose completo;
  - consulta del resumen del fondo por socio.
- `asocia/src/features/savings/AdminAccountMovementDialog.tsx`
  - cuadro resumen de retiro;
  - botones rápidos de rendimientos y disponible total;
  - autocompletado del motivo;
  - mensaje de WhatsApp con operación, capital, interés, mora y referencia.

No se requirieron cambios de backend ni migraciones: los datos de capital, rendimientos, bloqueo y disponible ya provenían de `listVoluntaryFund` y de la ficha de ahorro.

### 11.5 Verificación

```powershell
cd asocia
npm run typecheck
npm run build
```

Resultado: `tsc --noEmit` y `vite build` correctos al 05/12/2026.
