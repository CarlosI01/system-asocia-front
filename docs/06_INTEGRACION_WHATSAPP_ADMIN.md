# 06 — Integración de WhatsApp en el Panel Administrativo

**Estado:** implementado.  
**Fecha:** 04/12/2026.  
**Alcance:** Panel Administrativo y endpoints internos necesarios.  
**Exclusión expresa:** el Portal de Socios no fue modificado. Toda la funcionalidad descrita vive en `asocia/` (Panel Administrativo) y `backend/`.

---

## 1. Resumen

Se incorporó una utilidad centralizada de WhatsApp y botones de envío en los flujos operativos del Panel Administrativo:

1. Comprobantes de pago y aportes.
2. Credenciales de acceso al crear o restablecer un socio.
3. Recordatorio de cuotas y mora en créditos.
4. Convocatorias de asambleas y reuniones.

Los enlaces usan el formato `https://wa.me/...`. Los teléfonos ecuatorianos se normalizan automáticamente:

```text
09XXXXXXXX   → 5939XXXXXXXX
5939XXXXXXXX → 5939XXXXXXXX
9XXXXXXXX    → 5939XXXXXXXX
0XXXXXXXX    → 593XXXXXXXX  (teléfono fijo)
```

Si el socio no tiene teléfono registrado o el número no es válido, se muestra una alerta clara y no se abre WhatsApp.

Todos los mensajes están firmados por:

```text
Caja de Ahorro Innovación Agro
Sistema ASOCIA
```

La integración **no ejecuta mutaciones contables ni financieras**. Solo compone y abre un mensaje externo, por lo que el rol de solo lectura puede seguir utilizándola sin romper su restricción.

---

## 2. Utilidad centralizada

**Archivo nuevo:** `asocia/src/lib/whatsapp.ts`.

### 2.1 Normalización de teléfonos

Funciones principales:

- `normalizeEcuadorPhone(value)` → devuelve el número en formato internacional sin `+` o `null`.
- `isValidWhatsAppPhone(value)` → valida el formato.
- `formatPhoneForDisplay(value)` → presenta el número como `+593 9 9999 9999`.
- `whatsAppUrl(phone, message)` → construye `https://wa.me/<phone>?text=...`.
- `whatsAppShareUrl(message)` → construye `https://wa.me/?text=...` para grupos.
- `portalAccessUrl()` → enlace de acceso al Portal de Socios (`/login`).

Reglas aplicadas:

| Entrada | Resultado |
|---|---|
| `0999999999` | `593999999999` |
| `+593 99 999 9999` | `593999999999` |
| `593999999999` | `593999999999` |
| `999999999` | `593999999999` |
| `022345678` | `59322345678` |
| Vacío / inválido | `null` |

### 2.2 Envío y alertas

- `sendWhatsAppMessage({ phone, message, memberName })` normaliza el número y abre WhatsApp Web / App.
- Si falta el teléfono, muestra:
  > El socio **[nombre]** no tiene un número de teléfono registrado. Actualiza su contacto en la ficha del socio antes de enviar el mensaje por WhatsApp.
- Si el formato es inválido, muestra una alerta indicando el ejemplo correcto (`09 9999 9999`).
- La apertura se hace mediante un ancla real con `target="_blank"` y `rel="noopener noreferrer"` para evitar bloqueos de popup.

### 2.3 Constructores de mensajes

- `buildReceiptWhatsAppMessage(...)`
- `buildCredentialsWhatsAppMessage(...)`
- `buildLoanReminderWhatsAppMessage(...)`
- `buildMeetingAnnouncementWhatsAppMessage(...)`
- `formatAgendaItems(value)` → convierte el arreglo de agenda del backend en líneas legibles.

---

## 3. Botones implementados

### A. Comprobantes de pago y aportes

**Archivos:**

- `asocia/src/features/receipts/ReceiptDetailModal.tsx`
- `asocia/src/features/savings/AdminAccountMovementDialog.tsx`

#### A.1 Modal de comprobante

El modal ahora incluye el botón:

> **Enviar comprobante por WhatsApp**

El mensaje contiene:

- nombre y código del socio;
- número de comprobante (`COM-2026-...`);
- cuenta;
- monto;
- medio de pago (`EFECTIVO` o `TRANSFERENCIA`);
- fecha valor;
- saldo actualizado.

La cuenta se deduce del tipo de pago del comprobante:

| `paymentKind` | Cuenta mostrada |
|---|---|
| `savings_contribution` / `contribution` | Certificados de Aportación |
| `savings_deposit` / `savings_withdrawal` | Ahorro Ordinario |
| `voluntary_deposit` / `voluntary_withdrawal` / `profit_distribution` | Fondo Voluntario para Crédito |
| `loan_payment` | Pago de crédito |
| `fine_payment` | Multas |

El saldo actualizado se toma de `GET /savings/members/{memberId}` y se refresca después del movimiento. El teléfono se obtiene de la ficha del socio.

#### A.2 Confirmación de movimiento

`AdminAccountMovementDialog` ahora muestra una pantalla de confirmación después de registrar el movimiento:

- comprobante emitido;
- socio, cuenta, monto, medio de pago, fecha valor y saldo actualizado;
- botón **Enviar comprobante por WhatsApp**;
- botón **Ver comprobante**, que abre el modal completo;
- botón **Cerrar**.

El envío directo usa el teléfono del socio seleccionado. Si el modal se abrió desde una ficha sin teléfono, se consulta la ficha del socio para obtenerlo.

El saldo mostrado se actualiza cuando la caché de saldos se invalida tras el movimiento.

---

### B. Credenciales de acceso al crear o restablecer un socio

**Archivos nuevos:**

- `asocia/src/features/members/MemberCredentialsDialog.tsx`

**Archivos modificados:**

- `asocia/src/features/members/MemberFormDialog.tsx`
- `asocia/src/features/members/MemberDetailPage.tsx`
- `asocia/src/features/members/MembersPage.tsx` (flujo de alta, sin cambios de estructura)
- `asocia/src/features/members/api.ts`
- `asocia/src/features/members/hooks.ts`

#### B.1 Alta de socio

Después de registrar un socio, se abre el diálogo de credenciales con:

- usuario / cédula;
- contraseña temporal;
- enlace de acceso;
- botón **Copiar datos**;
- botón **Enviar credenciales por WhatsApp**.

El mensaje incluye el nombre del socio, código, usuario, contraseña temporal, enlace de acceso y la indicación de cambiar la contraseña al primer ingreso.

#### B.2 Restablecimiento de acceso

En la ficha del socio, para usuarios con `members.manage`, se agregó el botón:

> **Restablecer acceso**

El flujo:

1. Abre un modal de confirmación.
2. Advierte que se invalidarán las sesiones activas.
3. Llama al nuevo endpoint `POST /members/{memberId}/reset-access`.
4. Muestra las credenciales nuevas una sola vez.
5. Permite enviarlas por WhatsApp o copiarlas.

**Endpoint nuevo:**

```http
POST /api/v1/members/{memberId}/reset-access
Authorization: Bearer <token>
```

Respuesta `200`:

```json
{
  "data": {
    "username": "0923456789",
    "temporaryPassword": "Temp-XXXXXX",
    "mustChangePassword": true,
    "loginKind": "identity"
  },
  "traceId": "..."
}
```

Reglas:

- Requiere `members.manage`.
- Genera una nueva contraseña temporal con `bcrypt`.
- Marca `must_reset = true`.
- Actualiza `credentials_changed_at` y `tokens_valid_after`, invalidando sesiones activas.
- No permite restablecer el acceso de un socio fallecido (`409 MEMBER_ACCESS_NOT_AVAILABLE`).
- Registra auditoría `member.portal_access_reset`.

---

### C. Recordatorio de cuotas y mora en Créditos

**Archivo modificado:** `asocia/src/features/credit/CreditPage.tsx`.

En el cronograma del detalle del crédito, cada cuota pendiente o vencida tiene el botón:

> **Recordar cuota** (con `title="Recordar cuota por WhatsApp"`)

El mensaje detalla:

- nombre y código del socio;
- número de crédito;
- número de cuota;
- fecha de vencimiento;
- capital;
- interés;
- mora;
- total a pagar;
- estado de la cuota.

Sobre la mora:

- Si la cuota está vencida, el mensaje indica que la mora es aplicable según la política vigente y que no está registrada en el cronograma.
- Si la cuota no está vencida, indica que no aplica.

El teléfono se obtiene de la ficha del socio mediante `GET /members/{memberId}`.

---

### D. Convocatorias de asambleas y reuniones

**Archivo modificado:** `asocia/src/features/governance/GovernancePage.tsx`.

Se agregó el botón:

> **Compartir** (con `title="Compartir convocatoria por WhatsApp"`) en cada reunión programada.

También se agregó:

> **Compartir convocatoria por WhatsApp**

en el detalle de la reunión.

El mensaje incluye:

- título de la convocatoria;
- tipo de reunión;
- fecha y hora;
- modalidad;
- lugar;
- descripción;
- fecha límite de confirmación;
- orden del día numerado;
- indicación de confirmar asistencia.

El envío se hace al enlace general `https://wa.me/?text=...`, pensado para reenviar al grupo de socios.

**Backend modificado:** `backend/src/modules/governance/governance.service.ts`.

El resumen de reuniones ahora devuelve también:

- `description`
- `agenda`
- `confirmationDeadline`

Esto permite compartir la convocatoria completa desde el listado sin una llamada adicional por fila. El detalle de reunión conserva los mismos campos.

---

## 4. Permisos y rol `auditor_contador`

El rol `auditor_contador` mantiene su modo estricto de solo lectura.

### 4.1 Acciones ocultas o bloqueadas

- Registrar aportes, depósitos o retiros: requiere `savings.collect`; el auditor no lo tiene.
- Restablecer acceso de socios: requiere `members.manage`; el auditor no lo tiene.
- Acreditar rendimientos: requiere `credit.profit_distribute`; el auditor no lo tiene.
- Crear o modificar políticas, solicitudes, reuniones o multas: permisos de gestión que el auditor no tiene.

El backend sigue respondiendo `403 FORBIDDEN` ante cualquier intento de mutación.

### 4.2 WhatsApp y solo lectura

Los botones de WhatsApp:

- no escriben en la base de datos;
- no crean comprobantes, asientos, pagos ni notificaciones;
- no llaman a endpoints de mutación;
- solo abren un enlace externo `wa.me`.

Por eso son compatibles con el modo de solo lectura. Aun así, las acciones administrativas que originan credenciales o movimientos continúan ocultas para el auditor.

---

## 5. Backend implementado

### 5.1 Archivos nuevos

- No se agregaron módulos nuevos.

### 5.2 Archivos modificados

- `backend/src/modules/members/members.routes.ts`
  - nueva ruta `POST /members/{memberId}/reset-access`;
  - documentación OpenAPI.
- `backend/src/modules/members/members.controller.ts`
  - acción `resetAccess`.
- `backend/src/modules/members/members.service.ts`
  - método `resetPortalAccess`;
  - reutilización de `createPortalAccess`;
  - auditoría `member.portal_access_reset`.
- `backend/src/modules/governance/governance.service.ts`
  - `description`, `agenda` y `confirmationDeadline` en el resumen de reuniones.

No se agregaron migraciones de base de datos.

---

## 6. Frontend implementado

### 6.1 Archivos nuevos

- `asocia/src/lib/whatsapp.ts`
- `asocia/src/features/members/MemberCredentialsDialog.tsx`
- `asocia/docs/06_INTEGRACION_WHATSAPP_ADMIN.md`

### 6.2 Archivos modificados

- `asocia/src/features/receipts/ReceiptDetailModal.tsx`
- `asocia/src/features/savings/AdminAccountMovementDialog.tsx`
- `asocia/src/features/members/MemberFormDialog.tsx`
- `asocia/src/features/members/MemberDetailPage.tsx`
- `asocia/src/features/members/api.ts`
- `asocia/src/features/members/hooks.ts`
- `asocia/src/features/credit/CreditPage.tsx`
- `asocia/src/features/governance/GovernancePage.tsx`
- `asocia/src/features/governance/api.ts`

---

## 7. Verificación

### 7.1 Frontend

```powershell
cd asocia
npm run typecheck
npm run build
```

Resultado:

```text
tsc --noEmit                 correcto
vite build                   correcto
```

El build generó el chunk independiente `whatsapp-*.js` y no presentó errores de TypeScript ni de Vite.

### 7.2 Backend

```powershell
cd backend
npm run typecheck
npm run build
```

Resultado:

```text
tsc -p tsconfig.json --noEmit   correcto
tsc -p tsconfig.json            correcto
```

---

## 8. Mantenimiento

- Para cambiar la firma de los mensajes: `WHATSAPP_BRAND` en `asocia/src/lib/whatsapp.ts`.
- Para agregar una nueva regla de normalización telefónica: `normalizeEcuadorPhone`.
- Para agregar un nuevo tipo de comprobante: ampliar la tabla de `receiptAccountInfo` en `ReceiptDetailModal.tsx`.
- Para agregar una nueva cuenta SEPS: actualizar `savingsAccountLabels` y el mapeo de comprobantes.
- Para cambiar el enlace de acceso al Portal: `portalAccessUrl()`.
- No se debe enviar la contraseña temporal por canales distintos a WhatsApp o copia manual controlada por la administración.

---

## 9. Documentos relacionados

- `asocia/docs/04_MIGRACION_Y_VERIFICACION_SEPS.md`
- `asocia/docs/05_CUENTAS_SEPS_Y_FONDO_VOLUNTARIO.md`
- `backend/docs/api.md`
- `backend/PROGRESO_BACKEND.md`

---

## 10. Comprobante visual, imagen PNG/PDF y WhatsApp enriquecido

**Fecha:** 05/12/2026.  
**Alcance:** Panel Administrativo. El Portal de Socios no fue modificado.

### 10.1 Diseño de recibo oficial

Archivo: `asocia/src/features/receipts/ReceiptDetailModal.tsx`.

El detalle del comprobante se rediseñó como un documento institucional formal:

- encabezado con emblema de la Caja, nombre **“CAJA DE AHORRO Y CRÉDITO INNOVACIÓN AGRO”**, ubicación **Vinces, Los Ríos · Ecuador** y la leyenda de control interno SEPS;
- título **COMPROBANTE OFICIAL DE TRANSACCIÓN** y código destacado `COM-2026-...`;
- cuadro principal con el **monto total en grande**, tipo de operación y estado **VALIDADO**;
- tabla de información con socio, cédula/código, cuenta afectada, medio de pago, referencia bancaria externa cuando aplica, fecha valor y fondo contable;
- desglose de valores con capital, interés, mora/penalidad, total, saldo anterior y saldo actualizado;
- pie con líneas de firma **Tesorero / Recaudador** y **Recibí Conforme - Socio**, sello institucional y nota de control interno SEPS;
- trazabilidad del asiento contable y de la secuencia `COM-YYYY-NNNNNN`.

El saldo anterior se calcula con el saldo actual y el efecto del movimiento:

```text
Depósito / aporte / rendimiento: saldo anterior = saldo actual - monto
Retiro: saldo anterior = saldo actual + monto
Pago de crédito / multa: no aplica saldo de ahorro
```

### 10.2 Descarga PNG, copia y PDF

**Archivo nuevo:** `asocia/src/features/receipts/receiptImage.ts`.

Se implementó un render nativo sobre `<canvas>` de alta resolución (1240 × 1754 px) que replica el diseño institucional del comprobante. No se agregó `html2canvas` ni otra dependencia, por lo que el build de Vite no cambia.

Acciones del modal:

| Botón | Comportamiento |
|---|---|
| **Imprimir / Guardar PDF** | Abre el diálogo del sistema con estilos `@media print` limpios. El usuario puede elegir A4, A5 o tamaño térmico; el comprobante se ajusta al ancho imprimible. |
| **Descargar comprobante (PNG)** | Genera y descarga `comprobante-COM-2026-....png` en alta resolución. |
| **Copiar imagen para WhatsApp** | Usa `navigator.clipboard.write` con `ClipboardItem` PNG. Si el navegador lo bloquea, descarga el PNG como respaldo. |
| **Enviar por WhatsApp** | Abre `wa.me` con el mensaje ejecutivo y prepara automáticamente la imagen para pegarla con `Ctrl + V` o adjuntarla. |
| **Cerrar** | Cierra el modal sin modificar datos. |

Los estilos de impresión se agregaron al final de `asocia/src/index.css`:

- ocultan la interfaz del Panel Administrativo;
- dejan visible solo `#receipt-print-area`;
- eliminan bordes, sombras y radios del modal;
- conservan colores institucionales con `print-color-adjust: exact`;
- evitan cortes dentro de tablas y bloque de firmas.

### 10.3 Mensaje ejecutivo de WhatsApp

Archivo modificado: `asocia/src/lib/whatsapp.ts`.

`buildReceiptWhatsAppMessage` ahora arma un mensaje con:

- encabezado institucional y ubicación;
- número de comprobante;
- operación realizada;
- socio y código;
- cuenta afectada;
- monto total;
- capital, interés y mora/penalidad;
- medio de pago y referencia bancaria;
- fecha valor;
- saldo anterior y saldo actualizado;
- estado **VALIDADO**;
- firma de la Caja y del Sistema ASOCIA.

El formato usa viñetas (`•`) y negritas de WhatsApp (`*texto*`) para que el resumen se lea limpio incluso antes de abrir la imagen.

Después de abrir WhatsApp, el modal avisa al usuario que la imagen ya está copiada o descargada y que debe presionar `Ctrl + V`, usar “Pegar” o adjuntar el PNG en el chat.

### 10.4 Archivos modificados

- `asocia/src/features/receipts/ReceiptDetailModal.tsx`
  - rediseño completo del comprobante;
  - botones de PNG, PDF, copia y WhatsApp;
  - avisos de imagen lista para pegar o adjuntar.
- `asocia/src/features/receipts/receiptImage.ts`
  - render nativo del comprobante en canvas;
  - descarga PNG y copia con `ClipboardItem`.
- `asocia/src/lib/whatsapp.ts`
  - mensaje ejecutivo enriquecido con desglose y estado.
- `asocia/src/index.css`
  - reglas `@media print` para A4, A5 y térmica.
- `asocia/src/features/savings/AdminAccountMovementDialog.tsx`
  - envío del comprobante recién creado con operación, capital, interés, mora y referencia.

### 10.5 Verificación

```powershell
cd asocia
npm run typecheck
npm run build
```

Resultado: `tsc --noEmit` y `vite build` correctos al 05/12/2026. El render PNG no agrega dependencias externas ni afecta el Portal de Socios.
