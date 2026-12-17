# ASOCIA — Contexto del frontend para el backend

> **Nota de actualización (23/11/2026):** este documento se conserva como análisis
> histórico previo a la Fase 2. El frontend ya está migrado a la API real, sin JSON
> demo ni estado de dominio simulado. El estado vigente está en
> `IMPLEMENTATION_STATUS.md`.

**Fecha:** 20 de noviembre de 2026  
**Alcance:** análisis y documentación. No se creó backend, no se modificó lógica del frontend y no se alteraron datos ni estilos.  
**Repositorio analizado:** `C:\Users\user\Documents\Caja de Ahorro\asocia`

> **Nota sobre esquemas PostgreSQL:** en este workspace no existen migraciones, DDL, entidades TypeORM ni repositorio backend. Por tanto, los nombres `core`, `audit`, etc. no pudieron verificarse. El mapeo de esquemas de este documento es una **propuesta** que debe confirmarse contra la base existente antes de escribir entidades.

---

## 1. Resumen ejecutivo

ASOCIA es hoy un **prototipo frontend** de gestión para una asociación de ahorro y protección. La aplicación está construida con React 19, TypeScript, Vite, React Router y Tailwind/shadcn. La mayor parte del dominio vive en **estado React en memoria** y se inicializa desde archivos JSON de demostración (`src/lib/demo-*.json`).

La única integración HTTP existente es la autenticación (`src/lib/auth.ts`). No hay servicios ni llamadas API para socios, aportaciones, préstamos, seguro, gobernanza, notificaciones o reportes. Al recargar la página, todos los cambios se pierden y se restauran los datos ficticios.

El backend debe convertirse en la **fuente autoritativa** de:

- identidad, autenticación, roles y permisos;
- padrón de socios y estados de membresía;
- fondos, aportaciones, movimientos y comprobantes;
- solicitudes, aprobaciones, desembolsos, pagos e intereses de crédito;
- seguro inicial, beneficiarios y solicitudes de beneficio;
- reuniones, asistencia, justificaciones, multas y actividades;
- notificaciones, reportes y auditoría.

### Hallazgos críticos

1. **No existe autenticación conectada al dashboard.** El login guarda una sesión en `sessionStorage`, pero `AsociaApp` siempre inicia con el perfil demo `AS-001`; la ruta `/` no está protegida.
2. **Todo el dominio es estado local.** Las mutaciones se hacen con `useState`; no hay persistencia, concurrencia, historial ni auditoría real.
3. **Las reglas financieras están duplicadas en el cliente.** Elegibilidad, límites, amortización, intereses, asignación de pagos y saldos se calculan en TypeScript. El backend debe poseer esos cálculos y el frontend solo debe previsualizarlos.
4. **Existen dos flujos de crédito.** `CreditWorkflowCenter` es el flujo avanzado activo; `OperationsCenter` conserva un flujo legado de préstamos con estados y reglas distintas. Debe consolidarse en un solo contrato.
5. **Los roles son demostrativos y manipulables.** El usuario puede cambiar de perfil desde la interfaz; los permisos solo se comprueban en el cliente. El backend debe denegar por defecto y aplicar autorización por objeto.
6. **Hay fechas, IDs y comprobantes fijos o generados en cliente.** Ejemplos: `2026-11-14`, `Date.now()` y recibos simulados. Deben pasar a reloj, secuencias y comprobantes del servidor.
7. **El almacenamiento del token es débil.** `sessionStorage` es accesible por JavaScript y vulnerable a XSS. Se recomienda access token en memoria y refresh token en cookie `HttpOnly`.
8. **No hay contrato de errores común ni idempotencia.** El frontend solo lee `message`; operaciones sensibles requieren códigos estables, `traceId` e `Idempotency-Key`.

---

## 2. Inventario del frontend

### 2.1 Stack y herramientas

| Área | Tecnología / versión |
|---|---|
| UI | React `^19`, React DOM `^19` |
| Build | Vite `^8.3.8`, `@vitejs/plugin-react` `^6.3.0` |
| Lenguaje | TypeScript `5.7.3`, `strict: true` |
| Rutas | `react-router-dom` `^7.18.6` |
| Estilos | Tailwind CSS `^3.4.19`, CSS propio en `src/index.css` |
| Componentes base | shadcn/base-ui, `class-variance-authority`, `clsx`, `tailwind-merge` |
| Formularios | `react-hook-form` `^7.92.0`, `zod` `^4.6.7`, `@hookform/resolvers` |
| Gráficos | `recharts` `^3.8.0` |
| Iconos | `lucide-react` `^1.16.0` |
| Estado remoto | No existe; no hay TanStack Query, SWR ni store global |
| Tests | No hay framework ni script de pruebas configurado |

### 2.2 Estructura relevante

```text
src/
  App.tsx                         # Router
  main.tsx                        # Bootstrap React
  pages/
    HomePage.tsx                  # Renderiza AsociaApp
    LoginPage.tsx                 # Login / registro / recuperación
  components/
    asocia-app.tsx                # Shell, navegación y estado principal
    operations-center.tsx         # Aportaciones, seguro, tesorería, reportes
    credit-workflow-center.tsx    # Flujo avanzado de crédito
    governance-center.tsx         # Reuniones, asistencia, multas
    member-portal.tsx             # Portal del socio
    member-detail-panel.tsx       # Ficha del socio
    member-form-dialog.tsx        # Alta/edición con zod
    loan-details.tsx              # Cronograma y pagos del crédito
    insurance-initial-center.tsx  # Seguro inicial
    notification-center.tsx       # Notificaciones
    credit-eligibility-card.tsx   # Resumen de elegibilidad
    ui/                           # Button, Card, Chart
  features/auth/
    AuthField.tsx
    validation.ts
  lib/
    auth.ts                       # Única llamada HTTP real
    demo-data.ts                  # Tipos y datos iniciales
    demo-*.json                   # Semillas de demostración
    asocia-workflows.ts           # Roles, permisos y tipos de workflow
    credit-finance.ts             # Reglas financieras
    utils.ts
```

### 2.3 Rutas actuales

| Ruta | Componente | Protección | Observación |
|---|---|---|---|
| `/` | `HomePage` → `AsociaApp` | Ninguna | Carga el dashboard con el socio demo `AS-001` |
| `/login` | `LoginPage` | Pública | Login, registro y recuperación en una sola vista |
| `*` | `Navigate to="/"` | Ninguna | Redirección comodín |

**Recomendación:** el backend debe exponer identidad y permisos; el frontend debe añadir un `AuthProvider`, una ruta protegida y rutas internas por módulo (por ejemplo `/app/members`, `/app/loans`) para habilitar deep links y autorización coherente.

### 2.4 Estado actual

- `AsociaApp` concentra el estado de casi todo el dominio con `useState`: socios, actividades, fondos, préstamos, solicitudes, beneficiarios, reclamos, transacciones, reuniones, asistencia, multas, políticas, configuración, notificaciones, roles y perfil activo.
- Los datos iniciales se importan de `src/lib/demo-members.json` y `src/lib/demo-records.json`.
- Hay **40 socios**, **6 préstamos**, **3 solicitudes**, **10 transacciones**, **6 beneficiarios**, **3 reclamos**, **6 notificaciones** y **3 reuniones** de demostración.
- No hay caché, invalidación, reintentos, paginación ni carga diferida de datos.
- El estado se pasa por props a componentes grandes; no hay contextos de dominio ni servicios.
- Los formularios usan zod solo en el alta de socios; el resto usa validaciones manuales.

### 2.5 Autenticación actual

`src/lib/auth.ts` implementa:

```http
POST {VITE_API_URL}/auth/login
Content-Type: application/json

{ "email": "socio@ejemplo.com", "password": "..." }
```

```json
{
  "accessToken": "jwt-o-token",
  "user": {
    "id": "uuid",
    "name": "Nombre",
    "email": "socio@ejemplo.com"
  }
}
```

También admite:

- `POST /auth/register` con `{ name, email, password }`.
- `POST /auth/forgot-password` con `{ email }`, esperando `204`.

Si `VITE_API_URL` no está definida, el cliente funciona en **modo demostración**, espera unos milisegundos y devuelve un token `demo-*` sin enviar datos. El registro se elige implícitamente cuando existe `name`; es frágil y conviene separar `login` y `register` en el cliente.

`LoginPage` guarda `{ accessToken, user }` en:

```ts
sessionStorage.setItem('asocia.auth.session', JSON.stringify(session))
```

Luego navega a `/` o a `location.state.from`. Sin embargo:

- `AsociaApp` no lee esa sesión;
- no hay `GET /auth/me`;
- no hay refresh, logout ni revocación;
- no hay guard de ruta;
- el perfil activo sigue siendo el demo `AS-001`;
- el selector de perfiles permite asumir cualquier rol en el cliente.

### 2.6 Módulos funcionales visibles

| Sección | Componente principal | Datos que consume |
|---|---|---|
| Inicio | Dashboard dentro de `AsociaApp` | Socios, fondos, préstamos, actividad, notificaciones |
| Socios | `MemberDetailPanel`, `MemberFormDialog` | Padrón, saldos, incumplimientos, documentos |
| Aportaciones | `OperationsCenter` | Obligaciones, transacciones, fondos |
| Préstamos | `CreditWorkflowCenter` | Políticas, solicitudes, elegibilidad, préstamos, pagos |
| Seguro de vida | `OperationsCenter`, `InsuranceInitialCenter` | Póliza inicial, pagos, beneficiarios, reclamos |
| Tesorería | `OperationsCenter` | Movimientos y fondos |
| Directiva | `GovernanceCenter` | Actividades, reuniones, asistencia, multas |
| Reportes | `OperationsCenter` | Agregados y exportaciones CSV en cliente |
| Notificaciones | `NotificationCenter` | Bandeja local con lectura/no lectura |
| Mi portal | `MemberPortal` | Datos propios del socio |

### 2.7 Superficie HTTP actual

Solo existen las tres llamadas de autenticación. **No hay endpoints de dominio implementados ni consumidos.** Los reportes CSV se generan en el navegador, los comprobantes son texto simulado y los documentos son listas de verificación, no archivos reales.

## 3. Modelo de dominio actual

### 3.1 Entidades y campos relevantes

| Entidad actual | Campos principales | Observaciones para el backend |
|---|---|---|
| `Member` | `id`, `name`, `initials`, `role`, `joined`, `status`, `savingsDue`, `insuranceDue`, `savingsBalance`, `insurancePaid`, `loanBalance`, `misses`, `missedPeriods`, `beneficiaryCount`, `insuranceStatus`, `email`, `phone`, `color` | `role` mezcla cargos visibles con roles de sistema. `savingsDue` es un escalar del período actual, no una obligación por período. Saldos y contadores son derivados/proyecciones. `color` es solo UI. |
| `LoanRecord` | `id`, `memberId`, `principal`, `balance`, `term`, `paidInstallments`, `rate`, `status`, `nextDue`, `method`, `ratePeriod`, `frequency`, `startDate`, `pendingInterest`, `interestAccrued`, `interestPaid`, `principalPaid`, `accruedPeriodKeys`, `originatingApplicationId`, `policyId` | `status` mezcla ciclo de vida y mora. `balance`, `pendingInterest` y `paidInstallments` deben derivarse del cronograma/pagos o mantenerse como proyección transaccional. |
| `FinancialTransaction` | `id`, `date`, `memberId`, `fund`, `type`, `description`, `amount`, `receipt`, `period?`, `conceptId?`, `relatedLoanId?` | Debe ser un asiento del libro mayor, inmutable, con `organizationId`, actor, idempotencia y reverso. |
| `CreditPolicy` | `id`, `name`, `minimumAmount`, `maximumAmount`, `terms`, `termUnit`, `rate`, `ratePeriod`, `method`, `frequency`, `latePenalty*`, `minimumMembershipMonths`, `minimumContributionMonths`, `maximumPendingContributionPeriods`, `maximumMissedContributionPeriods`, `contributionLimitMultiplier`, `paymentCapacityRatio`, `limitBySavings`, `limitByPaymentCapacity`, `limitByHistory`, `firstCreditLimitRatio`, `lateHistoryLimitRatio`, `maximumActiveLoans`, `guarantorRequired`, `collateral`, `documents`, `approvers`, `active` | Debe versionarse. Una solicitud debe guardar una copia (snapshot) de la política usada. |
| `CreditSettings` | `cutoffDate`, `responsibleTitle`, `minimumMonthlyContribution`, `contributionLookbackMonths` | La fecha de corte no debe ser fija; debe venir de configuración/reloj del servidor. |
| `LoanRequest` | `id`, `memberId`, `policyId`, `amount`, `term`, `purpose`, `monthlyIncome`, `monthlyExpenses`, `monthlyDebts`, `guarantor`, `documents`, `status`, `createdAt`, `observations`, `decisions`, `recommendation`, `documentsRequested`, `recommendedAmount`, `eligibleMaximum`, `eligibilityReasons` | `status` incluye estados de solicitud y de préstamo (`Desembolso`, `Activo`, `Finalizado`). Debe separarse en `CreditApplication` y `Loan`. `decisions` debe ser una tabla append-only. |
| `LoanPaymentReceipt` | `id`, `loanId`, `memberId`, `installment`, `amount`, `principal`, `interest`, `method`, `date`, `receipt` | El comprobante y la asignación deben generarse en servidor dentro de una transacción. |
| `InterestAccrual` | `id`, `loanId`, `memberId`, `period`, `dueDate`, `openingBalance`, `interest`, `status` | Un devengo por préstamo/período/fecha de vencimiento. No capitalizar sin regla explícita. |
| `InitialInsurancePolicy` | `id`, `name`, `active`, `amountType`, `amount`, `percentageBase`, `collectionMoment`, `coverageMonths`, `coveredEvent`, `responsible`, `conditions`, `allowRepeatForNewCredit`, `autoChargeAtFormalization` | Los valores actuales son ficticios: póliza inactiva, monto `0` y cobertura “pendiente de validación”. |
| `InitialInsurancePayment` | `id`, `memberId`, `policyId`, `conceptId`, `relatedCreditId`, `amount`, `date`, `receipt`, `status` | `conceptId` evita duplicados. Debe tener restricción única por organización. |
| `Beneficiary` | `id`, `memberId`, `name`, `relationship`, `status` | Falta porcentaje/orden de prelación y documentos de respaldo. |
| `Claim` | `id`, `memberId`, `beneficiary`, `eventDate`, `amount`, `status`, `step` | El flujo tiene 5 pasos; falta historial de decisiones, documentos y responsable. |
| `Coverage` | `id`, `name`, `amount`, `status`, `condition` | Catálogo demostrativo, sin aseguradora ni validación legal. |
| `MeetingRecord` | `id`, `title`, `type`, `date`, `location`, `description`, `agenda`, `owner`, `invitees`, `confirmationDeadline`, `documents`, `status`, `minutes`, `agreements` | `invitees` debe ser tabla de invitados; `documents` debe referenciar archivos reales. |
| `MeetingResponse` | `meetingId`, `memberId`, `response`, `justification`, `respondedAt` | Solo el invitado puede responder; la confirmación no equivale a asistencia. |
| `AttendanceRecord` | `meetingId`, `memberId`, `status`, `note` | Debe registrarse después de la reunión y alimentar la generación de multas. |
| `JustificationRecord` | `id`, `meetingId`, `memberId`, `text`, `status` | Requiere revisión, aprobador, fecha y motivo. |
| `FineRecord` | `id`, `meetingId`, `memberId`, `amount`, `status`, `createdAt` | Una multa por socio/reunión. El pago usa el fondo `fine`, separado de aportaciones. |
| `FineRules` | `enabled`, `amount`, `mandatoryMeetingTypes`, `justificationDays`, `exonerationRules`, `approver` | Hoy está deshabilitado por defecto. |
| `ActivityRecord` | `id`, `title`, `description`, `owner`, `date`, `priority`, `status` | Usado en gobernanza y dashboard. |
| `Notification` | `id`, `title`, `detail`, `date`, `category`, `read` | Falta destinatario, organización, tipo, entidad relacionada y `readAt`. |
| `BoardRole` | `role`, `memberId` | Cargos institucionales, distintos de los roles de sistema. |
| `demoRoleAssignments` | `memberId` → `UserRole[]` | Los roles múltiples se unen. En producción deben venir del backend. |

### 3.2 Estados observados

| Dominio | Valores actuales | Recomendación |
|---|---|---|
| Socio | `Activo`, `En advertencia`, `Baja`, `Retirado` | Códigos estables (`ACTIVE`, `WARNING`, `INACTIVE`, `RETIRED`) + etiqueta en español. Definir transiciones y quién las autoriza. |
| Préstamo | `Activo`, `En mora`, `Finalizado` en datos; otros estados en solicitudes | Separar `loan_status` (`ACTIVE`, `DELINQUENT`, `PAID`, `CANCELLED`) de `application_status`. |
| Solicitud | `Borrador`, `Solicitado`, `Pendiente de documentación`, `En evaluación`, `Recomendación favorable`, `Recomendación no favorable`, `Aprobado`, `Rechazado`, `Desembolso`, `Activo`, `Finalizado` | Mantener solo hasta `Aprobado/Rechazado`; el desembolso crea un `Loan` y no debería ser un estado de la solicitud. |
| Reclamo | `En revisión`, pasos 1–5 | Códigos por etapa y eventos auditables; rechazo como estado terminal. |
| Reunión | `Borrador`, `Publicada`, `Cancelada`, `Finalizada` | Definir transiciones y bloqueo de respuestas después del cierre. |
| Respuesta | `Confirmo`, `No podré asistir` | Guardar también `respondedAt` y validar plazo. |
| Asistencia | `Presente`, `Ausente`, `Justificada` | La justificación debe estar aprobada antes de marcar `Justificada`. |
| Multa | `Pendiente de revisión`, `Aprobada`, `Exonerada`, `Pagada` | Agregar `CANCELLED` si se revierte; nunca borrar. |
| Notificación | leída / no leída | Añadir `readAt`, destinatario y ámbito. |

### 3.3 Roles y permisos actuales

El frontend define 9 roles y 26 permisos en `src/lib/asocia-workflows.ts`. Los roles de un socio se **unen**: si cualquiera concede el permiso, la UI lo habilita.

| Rol | Permisos actuales |
|---|---|
| Administrador | `members.manage`, `governance.read`, `reports.view`, `loans.read`, `loans.policy` |
| Presidente | `governance.read`, `governance.manage`, `meetings.create`, `fines.approve`, `reports.view`, `loans.read`, `loans.decide` |
| Vicepresidente | `governance.read`, `governance.manage`, `meetings.create` |
| Tesorero | `savings.read`, `savings.collect`, `loans.read`, `loans.collect`, `loans.disburse`, `insurance.read`, `insurance.collect`, `treasury.read`, `fines.collect`, `reports.view` |
| Secretario | `governance.read`, `governance.manage`, `meetings.create`, `attendance.record`, `fines.review` |
| Comité de crédito | `loans.read`, `loans.policy`, `loans.decide` |
| Responsable de Créditos | `loans.read`, `loans.evaluate`, `loans.recommend`, `loans.request-documents` |
| Fiscalizador | `governance.read`, `treasury.read`, `reports.view` |
| Socio | `member.own`, `savings.read`, `loans.apply`, `insurance.read`, `meetings.respond` |

Matriz de visibilidad usada por la UI:

| Sección | Condición |
|---|---|
| Inicio | Ningún rol con `member.own` (perfil administrativo) |
| Socios | `members.manage` |
| Aportaciones | `savings.collect` |
| Préstamos | `loans.read` o `loans.apply` o `loans.collect` |
| Seguro de vida | `insurance.collect` |
| Tesorería | `treasury.read` y `savings.collect` |
| Directiva | `governance.read` o `fines.collect` |
| Reportes | `reports.view` |
| Notificaciones | Ningún rol con `member.own` |
| Mi portal | `member.own` |

**Importante:** esta matriz es solo de experiencia de usuario. El backend debe aplicar autorización en cada endpoint y, además, autorización por objeto (un socio solo puede leer sus propios préstamos, movimientos, beneficiarios y reclamos).

### 3.4 Reglas de negocio que el backend debe poseer

#### Fondos y libro mayor

- Existen cuatro fondos separados: `savings` (caja de ahorro), `insurance` (protección), `loan` (crédito) y `fine` (multas).
- Una aportación incrementa solo `savings`; una cuota inicial de seguro solo `insurance`; un pago de crédito solo `loan`; una multa solo `fine`.
- Las multas no alteran aportaciones ni el contador de incumplimientos.
- Los saldos mostrados deben derivarse de asientos o de una proyección actualizada atómicamente; no deben editarse directamente.
- No se permite un fondo con saldo negativo sin una regla explícita de descubierto.
- Cada movimiento debe tener comprobante único, actor, fecha, motivo y referencia de origen.

#### Aportaciones y membresía

- La aportación mensual base es **USD 25** en la semilla; la configuración la define.
- No se puede cobrar más que el saldo pendiente del período; se permiten pagos parciales.
- No se permite importe `<= 0` ni períodos cerrados.
- Un socio dado de `Baja` no aparece en el selector de cobro.
- El período se maneja como `YYYY-MM` en backend; la UI muestra “Noviembre 2026”.
- El incumplimiento se registra por período y debe ser idempotente por socio/período.
- Regla actual: advertencia al alcanzar `missedMonthsForWarning` (2) y baja al alcanzar `missedMonthsForRemoval` (3).
- **Inconsistencia detectada:** la semilla tiene socios con 1 falta y estado `En advertencia`, mientras el código cambia a advertencia con 2. Hay que decidir la regla oficial.
- La baja no elimina deuda, historial ni períodos incumplidos. El reingreso debe preservar el historial y ser una acción auditada.
- El cálculo de “meses de antigüedad” y “períodos completos” debe definir día de corte y zona horaria; hoy se aproxima en cliente.

#### Elegibilidad y límite de crédito

- Se requiere membresía activa y antigüedad mínima (`minimumMembershipMonths`, por defecto 6).
- Se requieren `minimumContributionMonths` períodos completos (por defecto 6) dentro de `contributionLookbackMonths` (12).
- No se permiten más de `maximumPendingContributionPeriods` períodos pendientes (por defecto 0).
- Se toleran hasta `maximumMissedContributionPeriods` faltas (por defecto 2).
- Se limita la cantidad de préstamos activos (`maximumActiveLoans`, por defecto 1).
- El historial se clasifica como `Sin historial`, `Al día` o `Con mora`.
- El límite es el mínimo de: máximo de política, límite por ahorro (si aplica), límite por capacidad de pago y límite por historial.
- Capacidad de pago: `monthlyPaymentCapacity = (ingresos - egresos - deudas) * paymentCapacityRatio`; el límite por capacidad considera el plazo/frecuencia.
- Factor de historial: normal `1`, primer crédito `firstCreditLimitRatio` (0.75), con mora `lateHistoryLimitRatio` (0.5).
- Los cálculos deben redondear a 2 decimales con una regla única (medio hacia arriba) y no usar binarios flotantes para el libro mayor.

#### Solicitud, aprobación y desembolso

- La solicitud nace en `Borrador` y se presenta con `Solicitado`.
- El flujo permite solicitar documentos, evaluar, emitir recomendación favorable/no favorable, aprobar o rechazar.
- No se puede aprobar sin recomendación previa.
- La aprobación debe revalidar elegibilidad, límite, política activa y socio activo.
- No se puede desembolsar una solicitud no aprobada.
- El desembolso debe verificar saldo suficiente del fondo de crédito, crear el préstamo, su cronograma, el asiento del fondo y la auditoría en una sola transacción.
- Si la póliza de seguro inicial lo permite, el desembolso puede generar el cargo inicial; debe ser explícito e idempotente.
- El préstamo debe guardar un snapshot de tasa, método, frecuencia, plazo y política; cambios posteriores de política no alteran préstamos existentes.

#### Pagos e intereses

- Métodos soportados: `Francés`, `Capital constante`, `Interés simple`, `Saldo pendiente`.
- Tasa y frecuencia: anual/mensual; mensual, bimestral, trimestral, semestral o anual.
- El devengo se genera una vez por préstamo/período/fecha de vencimiento; no se capitaliza por defecto.
- Un devengo vencido se marca vencido si la fecha de vencimiento es anterior a la fecha de corte.
- El pago se asigna primero a interés y luego a capital.
- Un pago parcial no avanza la cuota hasta cubrir capital + interés de la cuota.
- No se permite pagar más que la deuda pendiente.
- Al llegar a saldo cero, el préstamo pasa a `Finalizado/Pagado`.
- El comprobante y la asignación se generan en servidor; el cliente no decide cuánto va a capital o interés.
- Los pagos y desembolsos requieren `Idempotency-Key` y bloqueo de la fila del préstamo/fondo.

#### Seguro inicial, beneficiarios y reclamos

- El seguro inicial es un **pago único**, no una prima mensual, según el texto de la UI.
- El monto puede ser fijo o porcentaje de la aportación mensual o del préstamo, según la póliza.
- Se cobra al ingreso del socio o al formalizar un crédito, según configuración.
- Se bloquean duplicados mediante `conceptId`/restricción única.
- No se suma al capital del crédito ni genera cargos mensuales.
- El seguro inicial usa el fondo `insurance`, separado del fondo de crédito.
- **Inconsistencia detectada:** la semilla mantiene `monthlyInsurance: 5` e `insuranceDue`, aunque la UI afirma que no hay cargos mensuales. Hay que decidir si existe prima mensual o eliminar esos campos.
- Los beneficiarios requieren porcentaje/orden y estado de revisión; hoy solo tienen nombre, relación y estado.
- Los reclamos siguen 5 pasos: registro, verificación documental, evaluación, autorización y entrega. No se aprueban automáticamente.
- La entrega del beneficio debe verificar saldo del fondo, documentación y autorización, y ser idempotente.
- Los montos de cobertura son demostrativos y requieren validación legal/institucional.

#### Gobernanza, asistencia y multas

- Actividades: crear, editar/reprogramar, consultar, finalizar y cancelar.
- Reuniones: borrador, publicar, editar, cancelar, cerrar, agenda, convocados y documentos.
- Solo los invitados pueden responder; solo mientras la reunión esté publicada y antes de `confirmationDeadline`.
- “Confirmo” no equivale a “asistió”; la asistencia se registra aparte.
- “No podré asistir” puede generar una justificación pendiente.
- Las multas están deshabilitadas por defecto; solo aplican a tipos de reunión obligatorios (`Asamblea`).
- Se multa al ausente sin justificación aprobada; una sola multa por socio/reunión.
- La multa pasa por revisión, aprobación/exoneración y pago. El pago usa el fondo `fine`.
- Los plazos de justificación y las reglas de exoneración son configurables.

#### Notificaciones, reportes y auditoría

- Las notificaciones actuales son globales y locales; deben pasar a ser por destinatario y organización.
- Categorías observadas: `Aportaciones`, `Seguro`, `Socios`, `Directiva`, `Créditos`, `Tesorería`.
- Los reportes actuales se generan como CSV en el navegador y deben moverse al servidor para ser autoritativos y auditables.
- La exportación debe prevenir inyección de fórmulas CSV (el frontend ya antepone `'` a celdas que empiezan con `=`, `+`, `-`, `@`).
- Toda operación financiera, de permisos o de estados debe generar un evento de auditoría inmutable.

## 4. Contrato HTTP propuesto

### 4.1 Convenciones generales

| Tema | Decisión propuesta |
|---|---|
| Base URL | `/api/v1` |
| Autenticación | `Authorization: Bearer <accessToken>`; refresh token en cookie `HttpOnly` |
| Organización | Se obtiene del token/contexto, **nunca** del body ni de un query manipulable |
| Formato | JSON UTF-8; nombres en `camelCase` en la API y `snake_case` en PostgreSQL |
| Fechas | `timestamptz` en UTC para eventos; `date` para fechas de negocio; zona de presentación `America/Guayaquil` |
| Períodos | `YYYY-MM` (ej. `2026-11`) |
| Moneda | USD; `numeric(14,2)` en base. Exponer montos como string decimal (`"25.00"`) o enteros de centavos, nunca `float` |
| IDs | UUID interno + código legible (`memberCode: "AS-001"`, `loanCode: "CR-026"`) |
| Listas | `?page=1&limit=20&sort=createdAt:desc&search=...`; máximo `limit=100` |
| Respuesta simple | `{ "data": { ... }, "traceId": "..." }` |
| Respuesta de lista | `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" }, "traceId": "..." }` |
| Errores | `application/problem+json` con `type`, `title`, `status`, `detail`, `code`, `errors`, `traceId` |
| Idempotencia | Header `Idempotency-Key` en cobros, pagos, desembolsos, reclamos y registros |
| Concurrencia | `version` en recursos editables; `If-Match` o campo `version` en el body |
| Documentación | OpenAPI 3.1 como fuente de verdad; tipos TypeScript generados |

**Compatibilidad con el frontend actual:** `src/lib/auth.ts` espera `accessToken` y `user` en la raíz y lee `message` de los errores. Se puede mantener esa forma en auth durante la transición o añadir `message` como alias de `detail`. Para el resto del frontend habrá que adaptar el cliente.

### 4.2 Formato de error recomendado

```json
{
  "type": "https://api.asocia.local/problems/insufficient-funds",
  "title": "Fondos insuficientes",
  "status": 409,
  "detail": "El fondo de crédito no tiene saldo suficiente para este desembolso.",
  "code": "CREDIT_FUND_INSUFFICIENT",
  "errors": [],
  "traceId": "01J8Z6K3W9V2Q4M7T1B8C0X5RA"
}
```

Códigos de estado:

| Código | Uso |
|---|---|
| `400` | JSON malformado o parámetros inválidos |
| `401` | Token ausente/expirado |
| `403` | Permiso insuficiente o acceso a otro socio/organización |
| `404` | Recurso inexistente o no visible |
| `409` | Conflicto de estado, duplicado, idempotencia, versión |
| `422` | Validación de negocio (monto, período, política, plazo) |
| `429` | Rate limit |
| `500` | Error interno sin filtrar detalles |

### 4.3 Autenticación y sesión

| Método | Ruta | Permiso | Request | Response / reglas |
|---|---|---|---|---|
| `POST` | `/auth/login` | Público | `{ email, password }` | `200` con `accessToken`, `expiresIn`, `user`, `roles`, `permissions`; set-cookie refresh. Rate limit y mensaje genérico. |
| `POST` | `/auth/register` | Público / invitación | `{ name, email, password, invitationToken? }` | `201` sesión o `202` solicitud pendiente. **Decisión pendiente:** el registro actual inicia sesión inmediatamente; una asociación probablemente requiere aprobación. |
| `POST` | `/auth/forgot-password` | Público | `{ email }` | `202` siempre, sin revelar si el correo existe. |
| `POST` | `/auth/reset-password` | Público | `{ token, password }` | `204`; token de un solo uso y expiración corta. |
| `POST` | `/auth/refresh` | Refresh cookie | — | `200` nuevo access token; rotación y revocación del refresh anterior. |
| `POST` | `/auth/logout` | Autenticado | — | `204`; revoca refresh y limpia cookie. |
| `GET` | `/auth/me` | Autenticado | — | Usuario, socio vinculado, organización, roles y permisos efectivos. |
| `POST` | `/auth/change-password` | Autenticado | `{ currentPassword, newPassword }` | `204`; revoca otras sesiones. |

Reglas de seguridad:

- Hash con Argon2id (o bcrypt con coste ≥ 12 si no hay Argon2).
- Access token de 10–15 minutos; refresh de 7–30 días con rotación y detección de reutilización.
- Refresh en cookie `HttpOnly`, `Secure`, `SameSite=Lax` o `Strict`, `Path=/api/v1/auth`.
- No devolver `passwordHash`, tokens internos ni datos de otros socios.
- Mensajes genéricos en login/recuperación para evitar enumeración de cuentas.
- Bloqueo progresivo/rate limit por IP y por cuenta.
- Verificación de correo y MFA opcional para roles financieros.

### 4.4 Organización y dashboard

| Método | Ruta | Permiso | Uso |
|---|---|---|---|
| `GET` | `/organizations/current` | Autenticado | Nombre, moneda, zona horaria, estado. |
| `PATCH` | `/organizations/current` | `members.manage` o rol administrador | Datos institucionales. |
| `GET` | `/organizations/current/settings` | Autenticado | Configuración visible: aportación, gracia, umbrales, etc. |
| `PATCH` | `/organizations/current/settings` | Administrador/Tesorero según campo | Cambios auditados. |
| `GET` | `/dashboard/summary?period=YYYY-MM` | Autenticado con alcance | Métricas, fondos, préstamos, alertas y actividad reciente. |
| `GET` | `/roles` | Administrador | Catálogo de roles. |
| `GET` | `/permissions` | Administrador | Catálogo de permisos. |
| `GET` | `/members/:id/roles` | `members.manage` | Roles de sistema del socio. |
| `PUT` | `/members/:id/roles` | `members.manage` | Reemplaza roles; auditado y con validación de separación de funciones. |

### 4.5 Socios

| Método | Ruta | Permiso | Uso / payload |
|---|---|---|---|
| `GET` | `/members` | `members.manage` | Lista paginada con `search`, `status`, `role`, `sort`. El socio solo puede usar `/members/me` o endpoints propios. |
| `POST` | `/members` | `members.manage` | `{ name, email, phone, joinedOn, roleIds?, beneficiaryData? }` |
| `GET` | `/members/:id` | `members.manage` u objeto propio | Ficha con proyecciones de saldos. |
| `PATCH` | `/members/:id` | `members.manage` | Datos editables; no saldos ni contadores. |
| `PATCH` | `/members/:id/status` | `members.manage` | `{ status, reason }`; transición validada y auditada. |
| `POST` | `/members/:id/reinstatement` | `members.manage` | `{ reason }`; preserva historial y deuda. |
| `GET` | `/members/:id/savings` | `savings.read` u objeto propio | Obligaciones, aportaciones y saldo. |
| `GET` | `/members/:id/loans` | `loans.read` u objeto propio | Préstamos y estado de mora. |
| `GET` | `/members/:id/insurance` | `insurance.read` u objeto propio | Póliza, pagos iniciales y coberturas. |
| `GET` | `/members/:id/beneficiaries` | `insurance.read` u objeto propio | Beneficiarios. |
| `GET` | `/members/:id/claims` | `insurance.read` u objeto propio | Reclamos. |
| `GET` | `/members/:id/transactions` | `savings.read`/`treasury.read` u objeto propio | Movimientos del socio. |
| `GET` | `/members/:id/documents` | Según documento | Metadatos y URLs firmadas. |
| `POST` | `/members/:id/documents` | `members.manage` o propio | `multipart/form-data`; tipo/tamaño validados. |
| `GET` | `/members/:id/missed-periods` | `savings.read` u objeto propio | Períodos incumplidos. |
| `POST` | `/members/:id/missed-periods` | `savings.collect` | `{ period, reason? }`; idempotente por socio/período. |
| `GET` | `/members/me` | `member.own` | Atajo al socio vinculado al usuario. |

### 4.6 Aportaciones, fondos y tesorería

| Método | Ruta | Permiso | Uso / payload |
|---|---|---|---|
| `GET` | `/funds` | `treasury.read` | Saldos y totales por fondo. |
| `GET` | `/funds/:fund/movements` | `treasury.read` | `fund` ∈ `savings`, `insurance`, `loan`, `fine`; paginado. |
| `GET` | `/savings/obligations?period=YYYY-MM&status=pending` | `savings.read` | Obligaciones por período. |
| `POST` | `/savings/contributions` | `savings.collect` | `{ memberId, period, amount, method, paidAt, externalReference? }`; `Idempotency-Key`. |
| `GET` | `/savings/contributions/:id/receipt` | `savings.read` u objeto propio | PDF/JSON del comprobante. |
| `POST` | `/savings/contributions/:id/reverse` | Administrador/Tesorero | `{ reason }`; asiento de reverso, nunca borrado. |
| `POST` | `/treasury/movements` | `savings.collect` + `treasury.read` | `{ fund, type, amount, description, memberId?, occurredAt, idempotencyKey }`; solo movimientos administrativos permitidos. |
| `GET` | `/treasury/summary?period=YYYY-MM` | `treasury.read` | Ingresos, egresos y conciliación por fondo. |

Reglas específicas del cobro de aportación:

- El servidor calcula el saldo pendiente; no confía en el monto enviado.
- Si `amount > pending`, responder `422 CONTRIBUTION_EXCEEDS_PENDING`.
- Si el período está cerrado, responder `409 PERIOD_CLOSED`.
- Si ya existe el mismo `Idempotency-Key`, devolver la misma respuesta.
- Generar asiento de fondo, movimiento, recibo y evento de auditoría en una transacción.
- Actualizar la proyección del socio solo después de confirmar el asiento.

### 4.7 Seguro inicial, beneficiarios y reclamos

| Método | Ruta | Permiso | Uso / payload |
|---|---|---|---|
| `GET` | `/insurance/policy` | `insurance.read` | Póliza inicial vigente. |
| `PUT` | `/insurance/policy` | `insurance.collect` + administrador | Actualiza parámetros; versionado y auditado. |
| `GET` | `/insurance/initial-payments?memberId=&policyId=` | `insurance.read` | Pagos iniciales. |
| `POST` | `/insurance/initial-payments` | `insurance.collect` | `{ memberId, policyId, relatedCreditId?, method, paidAt }`; el servidor calcula el monto y valida duplicados. |
| `GET` | `/insurance/initial-payments/:id/receipt` | `insurance.read` u objeto propio | Comprobante. |
| `GET` | `/insurance/beneficiaries?memberId=` | `insurance.read` u objeto propio | Beneficiarios. |
| `POST` | `/insurance/beneficiaries` | `members.manage` o propio | `{ memberId, name, relationship, percentage?, order? }` |
| `PATCH` | `/insurance/beneficiaries/:id` | `members.manage` o propio | Actualización sujeta a revisión. |
| `DELETE` | `/insurance/beneficiaries/:id` | `members.manage` o propio | Baja lógica; auditar. |
| `GET` | `/insurance/claims` | `insurance.read` | Lista filtrable por estado, socio y fechas. |
| `POST` | `/insurance/claims` | `insurance.read` u objeto propio | `{ memberId, beneficiaryId?, beneficiaryName, eventDate, description, documentIds[] }` |
| `GET` | `/insurance/claims/:id` | `insurance.read` u objeto propio | Detalle, historial y documentos. |
| `POST` | `/insurance/claims/:id/advance` | `insurance.collect` | `{ note, documentIds? }`; avanza una etapa válida. |
| `POST` | `/insurance/claims/:id/reject` | `insurance.collect` | `{ reason }`; estado terminal y auditoría. |
| `POST` | `/insurance/claims/:id/deliver` | `insurance.collect` | `{ paidAt, method, idempotencyKey }`; verifica fondo y autorización. |
| `GET` | `/insurance/coverages` | `insurance.read` | Catálogo de coberturas. |

Reglas:

- El monto del seguro inicial lo calcula el servidor según `amountType`, `amount`, `percentageBase` y el crédito relacionado.
- `conceptId` único por organización/socio/póliza/crédito evita duplicados.
- El pago inicial no se suma al capital del préstamo.
- La entrega de un reclamo debita el fondo `insurance`; no se permite si no está autorizado.
- Los documentos deben ser archivos reales en almacenamiento de objetos, no strings.

### 4.8 Crédito

| Método | Ruta | Permiso | Uso / payload |
|---|---|---|---|
| `GET` | `/credit/policies` | `loans.read` | Políticas, incluidas inactivas para administración. |
| `POST` | `/credit/policies` | `loans.policy` | Crea política; validar rangos y coherencia. |
| `PATCH` | `/credit/policies/:id` | `loans.policy` | Edición versionada. |
| `PATCH` | `/credit/policies/:id/status` | `loans.policy` | `{ active }`; no afecta préstamos existentes. |
| `GET` | `/credit/settings` | `loans.read` | Configuración de crédito. |
| `PUT` | `/credit/settings` | `loans.policy` | Actualiza corte, aportación mínima y lookback. |
| `POST` | `/credit/eligibility/evaluate` | `loans.apply`/`loans.read` | `{ memberId, policyId, cutoffDate? }` → elegibilidad, razones, límite y capacidad. |
| `POST` | `/credit/simulations` | `loans.apply`/`loans.read` | `{ memberId?, policyId, amount, term, purpose?, monthlyIncome?, monthlyExpenses?, monthlyDebts? }` → cuota, total, intereses y cronograma. No persiste. |
| `GET` | `/credit/applications` | `loans.read` | Lista filtrable por estado/socio. |
| `POST` | `/credit/applications` | `loans.apply` | `{ memberId, policyId, amount, term, purpose, monthlyIncome, monthlyExpenses, monthlyDebts, guarantor?, documentIds[] }` → `Borrador` o `Solicitado`. |
| `GET` | `/credit/applications/:id` | `loans.read` u objeto propio | Detalle, decisiones y documentos. |
| `PATCH` | `/credit/applications/:id` | `loans.apply` u objeto propio | Solo en `Borrador`, con control de versión. |
| `POST` | `/credit/applications/:id/submit` | `loans.apply` u objeto propio | Valida completitud y pasa a `Solicitado`. |
| `POST` | `/credit/applications/:id/request-documents` | `loans.request-documents` | `{ documents: string[], note }`. |
| `POST` | `/credit/applications/:id/evaluate` | `loans.evaluate` | `{ note, eligibleMaximum? }`; recalcula en servidor. |
| `POST` | `/credit/applications/:id/recommendation` | `loans.recommend` | `{ recommendation: "favorable"|"unfavorable", note, recommendedAmount? }`. |
| `POST` | `/credit/applications/:id/decision` | `loans.decide` | `{ decision: "approve"|"reject", note }`; exige recomendación previa. |
| `POST` | `/credit/applications/:id/disburse` | `loans.disburse` | `{ disbursementDate, method?, idempotencyKey }` → crea `Loan`. |
| `GET` | `/loans` | `loans.read` u objeto propio | Lista con estado, mora y próximo vencimiento. |
| `GET` | `/loans/:id` | `loans.read` u objeto propio | Detalle y snapshot de condiciones. |
| `GET` | `/loans/:id/schedule` | `loans.read` u objeto propio | Cronograma con cuotas pagadas/vencidas/pendientes. |
| `GET` | `/loans/:id/accruals` | `loans.read` u objeto propio | Devengos de interés. |
| `GET` | `/loans/:id/receipts` | `loans.read` u objeto propio | Comprobantes de pago. |
| `POST` | `/loans/:id/payments` | `loans.collect` | `{ amount, method, paidAt, externalReference? }`; `Idempotency-Key`. |
| `POST` | `/loans/:id/accruals/simulate` | `loans.read`/`loans.collect` | `{ cutoffDate }`; genera devengos idempotentes hasta la fecha. |
| `GET` | `/credit/receipts/:id` | `loans.read` u objeto propio | PDF/JSON del comprobante. |

Reglas críticas:

- `evaluate`, `simulate`, `recommendation`, `decision` y `disburse` deben ser comandos explícitos, no un `PATCH` genérico de estado.
- El servidor decide el límite elegible; el cliente solo lo muestra.
- La solicitud guarda snapshots de política y evaluación al momento de la decisión.
- El desembolso y el pago de crédito son transacciones atómicas con bloqueo de fondos/préstamo.
- Los estados de solicitud y préstamo son tablas/enums separados.
- La mora se calcula por devengos vencidos y fecha de corte, no se edita a mano.

### 4.9 Gobernanza

| Método | Ruta | Permiso | Uso / payload |
|---|---|---|---|
| `GET` | `/governance/activities` | `governance.read` | Lista de actividades. |
| `POST` | `/governance/activities` | `governance.manage` | `{ title, description, owner, date, priority }`. |
| `PATCH` | `/governance/activities/:id` | `governance.manage` | Edición/reprogramación. |
| `POST` | `/governance/activities/:id/status` | `governance.manage` | `{ status, note? }`. |
| `GET` | `/governance/meetings` | `governance.read` | Todas las reuniones para directiva. |
| `POST` | `/governance/meetings` | `meetings.create` | `{ title, type, date, location, description, agenda[], inviteeIds[], confirmationDeadline, documentIds[] }`. |
| `PATCH` | `/governance/meetings/:id` | `governance.manage` | Solo en borrador, con versión. |
| `POST` | `/governance/meetings/:id/publish` | `meetings.create` | Publica y habilita respuestas. |
| `POST` | `/governance/meetings/:id/cancel` | `governance.manage` | `{ reason }`. |
| `POST` | `/governance/meetings/:id/close` | `governance.manage` | `{ minutes, agreements[] }`; bloquea cambios y genera multas. |
| `GET` | `/meetings` | `meetings.respond` | Reuniones donde el socio está invitado. |
| `GET` | `/meetings/:id` | Invitado o `governance.read` | Detalle visible según ámbito. |
| `POST` | `/meetings/:id/responses` | `meetings.respond` | `{ response: "confirm"|"cannot-attend", justification? }`; valida invitación y plazo. |
| `GET` | `/governance/meetings/:id/attendance` | `attendance.record` | Asistencia registrada. |
| `PUT` | `/governance/meetings/:id/attendance` | `attendance.record` | `{ records: [{ memberId, status, note? }] }`; reemplazo controlado. |
| `GET` | `/governance/justifications` | `governance.read` | Justificaciones pendientes/históricas. |
| `POST` | `/governance/justifications/:id/review` | `fines.review`/`fines.approve` | `{ decision: "approve"|"reject", note }`. |
| `GET` | `/governance/fine-rules` | `governance.read` | Configuración actual. |
| `PUT` | `/governance/fine-rules` | `fines.approve` | Actualiza reglas. |
| `GET` | `/fines?status=&memberId=&meetingId=` | `fines.review`/`fines.collect` u objeto propio | Multas. |
| `POST` | `/governance/meetings/:id/fines/generate` | `fines.review` | Genera multas para ausentes sin justificación aprobada; idempotente. |
| `POST` | `/fines/:id/approve` | `fines.approve` | `{ note? }`. |
| `POST` | `/fines/:id/exempt` | `fines.approve` | `{ reason }`. |
| `POST` | `/fines/:id/pay` | `fines.collect` | `{ amount, method, paidAt, idempotencyKey }`; fondo `fine`. |
| `GET` | `/governance/board-roles` | `governance.read` | Cargos institucionales. |
| `PUT` | `/governance/board-roles` | `governance.manage` | Asigna cargos; validar socio activo. |

### 4.10 Notificaciones, reportes y auditoría

| Método | Ruta | Permiso | Uso |
|---|---|---|---|
| `GET` | `/notifications?filter=all|unread|read&search=&page=` | Autenticado | Bandeja personal; nunca global por defecto. |
| `GET` | `/notifications/unread-count` | Autenticado | Contador para la campana. |
| `PATCH` | `/notifications/:id/read` | Destinatario | Marca leída; idempotente. |
| `POST` | `/notifications/read-all` | Destinatario | Marca todas; opcional por categoría. |
| `GET` | `/reports/:reportKey?from=&to=&format=json|csv|pdf` | `reports.view` | Reportes autoritativos. |
| `POST` | `/reports/exports` | `reports.view` | Exportación asíncrona para rangos grandes. |
| `GET` | `/reports/exports/:id` | `reports.view` | Estado y URL firmada. |
| `GET` | `/audit/events?entityType=&entityId=&actorId=&from=&to=` | `reports.view`/Fiscalizador | Consulta de auditoría. |
| `GET` | `/audit/entities/:type/:id/history` | `reports.view`/Fiscalizador | Historial de un recurso. |

Claves de reporte sugeridas: `members`, `savings`, `insurance`, `loans`, `beneficiaries`, `claims`, `movements`, `coverages`, `delinquency`, `fund-statement`.

La exportación CSV debe escapar fórmulas y usar `Content-Disposition`; los reportes grandes deben generar un job y no bloquear la petición.

## 5. PostgreSQL y TypeORM

### 5.1 Advertencia sobre los esquemas existentes

No se encontraron DDL, migraciones ni entidades en este workspace. Antes de crear código hay que confirmar:

- nombres reales de esquemas (`core`, `audit`, etc.);
- tablas y columnas ya existentes;
- convenciones de nombres, claves y tipos;
- si existe multiempresa/multiorganización;
- si hay datos históricos que migrar;
- política de migraciones y permisos por esquema.

La siguiente es una **propuesta de organización**, no una afirmación sobre la base actual.

### 5.2 Mapeo propuesto de esquemas y tablas

| Esquema | Tablas candidatas | Contenido |
|---|---|---|
| `core` | `organizations`, `organization_settings`, `members`, `member_roles`, `roles`, `permissions`, `role_permissions`, `documents`, `document_links` | Identidad organizacional, padrón, RBAC y documentos. |
| `finance` | `funds`, `ledger_entries`, `contribution_obligations`, `contributions`, `credit_policies`, `credit_settings`, `credit_applications`, `credit_application_decisions`, `credit_application_documents`, `loans`, `loan_schedule_installments`, `loan_accruals`, `loan_payments`, `loan_payment_allocations`, `receipts`, `idempotency_keys` | Aportaciones, libro mayor, crédito y comprobantes. |
| `insurance` | `insurance_policies`, `insurance_initial_payments`, `beneficiaries`, `claims`, `claim_events`, `claim_documents`, `coverages` | Seguro inicial, beneficiarios y reclamos. |
| `governance` | `activities`, `meetings`, `meeting_invitees`, `meeting_responses`, `attendance_records`, `justifications`, `fine_rules`, `fines`, `agreements`, `board_roles` | Gobernanza, asistencia y multas. |
| `auth` | `users`, `refresh_tokens`, `password_reset_tokens`, `email_verification_tokens`, `mfa_factors` | Credenciales y sesiones. |
| `audit` | `audit_events`, `domain_events`, `outbox_messages` | Auditoría inmutable y eventos de dominio. |

Si la base solo permite `core` y `audit`, se puede mantener todo el dominio en `core` con prefijos claros (`finance_*`, `insurance_*`, `governance_*`) y reservar `audit` para trazabilidad. La decisión debe tomarla quien administra la base.

### 5.3 Claves, nombres y tipos

- **PK interna:** UUID (`uuid`/`gen_random_uuid()`), generada por la base o la aplicación.
- **Código legible:** `member_code`, `loan_code`, `application_code`, `receipt_number`; único por organización.
- **Tenant:** `organization_id` en todas las tablas de negocio, incluidas las de auditoría.
- **Fechas:** `timestamptz` para eventos y `date` para fechas contables/de negocio. Guardar UTC y convertir a `America/Guayaquil` al presentar.
- **Períodos:** `char(7)` con `CHECK (period ~ '^[0-9]{4}-[0-9]{2}$')` o tipo dominio.
- **Montos:** `numeric(14,2)`; nunca `real`/`double precision`. En TypeORM, transformar a string decimal y operar con `decimal.js` o enteros de centavos.
- **Estados:** `varchar` + `CHECK` o enums de PostgreSQL. Preferir códigos estables y traducir en la API/UI.
- **Soft delete:** solo para catálogos editables. Las entidades financieras y de auditoría no se borran; se revierten con asientos.
- **Versionado:** `version integer` con `@VersionColumn()` para ediciones concurrentes.
- **Timestamps:** `created_at`, `updated_at`; en eventos inmutables, solo `created_at`/`occurred_at`.

### 5.4 Prácticas TypeORM

```ts
@Entity({ schema: 'core', name: 'members' })
export class MemberEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId!: string;

  @Column({ name: 'member_code', length: 20 })
  memberCode!: string;

  @Column({ length: 160 })
  name!: string;

  @Column({ name: 'joined_on', type: 'date' })
  joinedOn!: string;

  @Column({ length: 20 })
  status!: string;

  @Column({
    name: 'savings_balance',
    type: 'numeric',
    precision: 14,
    scale: 2,
    transformer: moneyTransformer,
  })
  savingsBalance!: string;

  @VersionColumn()
  version!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
```

Reglas:

- `synchronize: false` siempre; esquema gestionado por migraciones.
- Entidades con `schema` y `name` explícitos.
- Nombres de columnas explícitos en `snake_case` o una estrategia global consistente.
- No usar `cascade: true` en relaciones financieras; las escrituras se hacen en servicios transaccionales.
- FKs con `onDelete: 'RESTRICT'`; prohibir borrar socios, préstamos o movimientos con historial.
- Índices únicos por organización: `(organization_id, member_code)`, `(organization_id, loan_code)`, `(organization_id, receipt_number)`.
- Índices de consulta: `(organization_id, status)`, `(member_id, period)`, `(loan_id, due_date)`, `(organization_id, occurred_at)`.
- `CHECK` para montos no negativos, saldos coherentes, estados válidos y períodos.
- Migraciones con nombres versionados; nunca modificar una migración ya aplicada.
- Roles de base separados para migraciones y para la aplicación; la app no debe poder alterar el esquema.
- No usar `search_path` global para resolver esquemas; calificar tablas explícitamente.

### 5.5 Límites transaccionales

Cada comando financiero debe ejecutarse en una transacción de base de datos:

| Operación | Bloqueos / validaciones | Escrituras |
|---|---|---|
| Registrar aportación | Bloquear obligación y fondo `savings`; validar período y saldo pendiente | Contribución, asiento, recibo, proyección, auditoría |
| Pago de préstamo | Bloquear préstamo y fondo `loan`; validar deuda y asignación | Pago, asignaciones, asiento, recibo, préstamo, auditoría |
| Desembolso | Bloquear solicitud, política, fondo `loan`; revalidar elegibilidad y aprobación | Préstamo, cronograma, asiento, solicitud, seguro opcional, auditoría |
| Seguro inicial | Bloquear pago/concepto y fondo `insurance`; validar duplicado y monto | Pago, asiento, recibo, auditoría |
| Entrega de reclamo | Bloquear reclamo y fondo `insurance`; validar autorización | Evento de reclamo, asiento, comprobante, auditoría |
| Pago de multa | Bloquear multa y fondo `fine`; validar estado | Pago, asiento, recibo, auditoría |
| Cierre de reunión | Bloquear reunión; validar estado y asistencia | Minutas, acuerdos, multas, auditoría |
| Cambio de roles | Bloquear socio; validar separación de funciones | Asignaciones, auditoría |

Recomendaciones:

- Usar `READ COMMITTED` con `SELECT ... FOR UPDATE` para saldos, o `SERIALIZABLE` con reintento ante deadlocks.
- Bloquear filas siempre en el mismo orden (por ejemplo, fondo antes que préstamo) para reducir deadlocks.
- Mantener la generación de recibos dentro de la transacción con secuencia/contador bloqueado.
- Guardar `Idempotency-Key` y hash del request; si la clave se repite con otro payload, responder `409`.
- No llamar servicios externos (correo, almacenamiento) dentro de la transacción; usar outbox.

### 5.6 Libro mayor y proyecciones

Diseño recomendado:

- `funds`: un registro por organización/tipo (`savings`, `insurance`, `loan`, `fine`), con moneda y saldo proyectado.
- `ledger_entries`: asientos append-only con `direction` (`debit`/`credit`), monto, fondo, socio opcional, fecha, tipo de referencia, ID de referencia, recibo, actor, `idempotency_key`, `reversal_of_id`.
- `receipts`: numeración secuencial por organización y año; no generarla en el cliente.
- `contribution_obligations`: por socio/período, con monto due, pagado, estado y fecha límite.
- `loan_schedule_installments`: cuota, vencimiento, capital, interés, saldo; estado.
- `loan_accruals`: devengo por préstamo/período/vencimiento; estado.
- `loan_payments` + `loan_payment_allocations`: pago y desglose capital/interés.

El saldo puede:

1. calcularse siempre desde `ledger_entries` (más simple de auditar, más costoso), o
2. mantenerse en `funds.balance` como proyección actualizada en la misma transacción y reconciliarse periódicamente.

No se debe permitir que la UI actualice `savingsBalance`, `loanBalance` o `funds.balance` directamente. Cualquier corrección es un asiento de ajuste/reverso con motivo.

### 5.7 Auditoría y eventos

`audit_events` debe ser append-only:

```text
id, organization_id, actor_user_id, action, entity_type, entity_id,
before jsonb, after jsonb, reason, trace_id, ip, user_agent, created_at
```

Reglas:

- Registrar altas, cambios de estado, decisiones, cobros, pagos, desembolsos, exoneraciones, cambios de roles y accesos sensibles.
- Nunca guardar contraseñas, tokens, números completos de documentos ni datos de salud innecesarios.
- Redactar PII en logs; usar IDs y campos enmascarados.
- Revocar `UPDATE`/`DELETE` al rol de aplicación sobre `audit_events`.
- Usar `domain_events`/`outbox_messages` en la misma transacción para notificaciones y correos; un worker los publica después.
- Propagar `traceId`/`X-Request-Id` desde el gateway hasta la base y los logs.

---

## 6. Seguridad y multiempresa

### 6.1 Autorización

- RBAC con permisos estables; roles múltiples con unión de permisos.
- Autorización por objeto: un socio solo accede a sus propios recursos; un tesorero no puede ver datos personales que no necesite.
- Denegar por defecto; cada endpoint declara permisos y alcance.
- No confiar en el `memberId` enviado por el cliente para decidir “quién soy”: el vínculo usuario–socio sale del token.
- Verificar separación de funciones cuando aplique (por ejemplo, quien recomienda no debería aprobar el mismo crédito, si la institución lo exige).
- El selector de perfiles demo debe eliminarse o quedar detrás de `VITE_DEMO_MODE=false` por defecto; nunca en producción.

### 6.2 Multiempresa

- `organization_id` en todas las tablas y consultas.
- El tenant se resuelve desde el token/contexto, no desde el body.
- Índices únicos compuestos por organización.
- Opcional: Row Level Security de PostgreSQL como defensa adicional; no sustituye la validación de aplicación.
- Pruebas automatizadas que intenten acceder a recursos de otra organización y deban recibir `404/403`.

### 6.3 Validación y serialización

- DTOs con `class-validator` (NestJS) o zod en la capa de entrada.
- `whitelist: true`, `forbidNonWhitelisted: true`, transformación explícita.
- Validar enums, longitudes, rangos, fechas y montos; no confiar en validaciones del frontend.
- Serializar respuestas con DTOs de salida; no devolver entidades con relaciones internas ni hashes.
- Limitar tamaño de payload y profundidad de JSON.
- Normalizar correo a minúsculas y `trim`; validar teléfono con formato local.

### 6.4 Secretos, CORS y cabeceras

- Secretos en variables de entorno/secret manager; nunca en `VITE_*` (todo lo `VITE_` es público).
- `VITE_API_URL` solo contiene la URL pública de la API.
- CORS con allowlist explícita de orígenes; no `*` con credenciales.
- HTTPS obligatorio; HSTS; `Helmet`; `X-Content-Type-Options`, `Referrer-Policy`, CSP.
- Si se usa cookie de refresh: `HttpOnly`, `Secure`, `SameSite`, CSRF token o patrón double-submit.
- Limitar métodos y cabeceras permitidas.
- Rate limit en login, recuperación, refresh y endpoints de cobro.
- Bloqueo temporal tras intentos fallidos; alertas de fuerza bruta.

### 6.5 Archivos y PII

- Documentos en almacenamiento de objetos (S3-compatible), no en base ni en base64.
- Metadatos en `documents`; URLs firmadas de corta duración.
- Validar MIME real, extensión, tamaño y antivirus.
- Buckets privados; separar documentos de socios y exportaciones.
- Cifrado en reposo y en tránsito; backups cifrados y con retención definida.
- Minimizar PII; enmascarar en logs; política de retención y derecho de acceso/rectificación.
- No registrar tokens, contraseñas, cookies ni cuerpos completos de requests sensibles.

## 7. Ajustes recomendados en el frontend

No se implementaron cambios en esta fase. Estos son los ajustes que conviene hacer **antes o durante** la integración con el backend.

### 7.1 Prioridad P0 — bloqueantes de integración

| Ajuste | Motivo | Resultado esperado |
|---|---|---|
| Crear `AuthProvider` y `ProtectedRoute` | Hoy `/` es público y la sesión no se usa | `/login` redirige si hay sesión; `/` exige autenticación; `GET /auth/me` hidrata usuario, roles y permisos |
| Eliminar `sessionStorage` para el access token | Riesgo de XSS | Access token en memoria; refresh en cookie `HttpOnly`; logout y refresh implementados |
| Crear un cliente HTTP único | Hoy solo hay `fetch` disperso en auth | `src/lib/api/http.ts` con base URL, auth, timeout, `AbortController`, refresh single-flight, errores normalizados |
| Reemplazar los JSON demo por servicios de dominio | Todo el dominio es local | `src/features/*/api.ts` y tipos compartidos; estado de servidor como fuente de verdad |
| Mover cálculos financieros al backend | Riesgo de fraude e inconsistencia | El frontend solo llama a `eligibility/evaluate`, `simulations`, `loans/:id/schedule` y pagos; no decide montos |
| Consolidar los dos flujos de crédito | `OperationsCenter` y `CreditWorkflowCenter` tienen reglas distintas | Un solo flujo y un solo conjunto de estados/endpoints |
| Implementar idempotencia y bloqueo de doble envío | Cobros y desembolsos sensibles | `Idempotency-Key`, botones deshabilitados y manejo de `409` |
| Alinear errores con `application/problem+json` | Hoy solo se lee `message` | Adaptador que lea `detail`/`message`, `code`, `errors`, `traceId` |

### 7.2 Prioridad P1 — calidad y escalabilidad

| Ajuste | Motivo |
|---|---|
| Adoptar TanStack Query o equivalente | Caché, invalidación, reintentos, estados de carga y errores por recurso |
| Dividir `AsociaApp` en páginas/feature modules | El archivo concentra navegación, estado y vistas; dificulta pruebas y permisos |
| Rutas internas por módulo | Deep links, refresh sin perder sección y guards por permiso |
| Sustituir roles demo por roles reales | El selector de perfiles permite asumir cualquier rol; en producción debe desaparecer |
| Implementar paginación/búsqueda en servidor | El padrón y los movimientos crecerán; no cargar todo en memoria |
| Tipos generados desde OpenAPI | Evitar `typeof demoRecords`, `as` y contratos desincronizados |
| Tipo `Money` y fechas consistentes | Evitar aritmética flotante y problemas de zona horaria |
| Manejo de `401`, `403`, `409`, `422` y `429` | Refresh automático, mensajes claros y reintento seguro |
| Archivos reales y exportaciones del servidor | Documentos y reportes deben ser autoritativos y auditables |
| Notificaciones por usuario | Hoy son globales y locales |
| Pruebas de contrato y de autorización | Detectar rupturas entre frontend y backend |

### 7.3 Prioridad P2 — endurecimiento

- Accesibilidad de formularios y tablas (labels, foco, `aria-live` para errores).
- Skeleton/empty states por módulo.
- Telemetría de frontend con `traceId` para correlación.
- Feature flags para módulos aún no disponibles.
- Internacionalización de estados y etiquetas; el backend debe devolver códigos, no textos.
- Documentación de decisiones de negocio en el repositorio.

### 7.4 Estructura sugerida

```text
src/
  app/
    router.tsx
    providers.tsx
    protected-route.tsx
  lib/
    api/
      http.ts
      errors.ts
      query-client.ts
    money.ts
    dates.ts
  features/
    auth/
      api.ts
      types.ts
      auth-provider.tsx
    members/
      api.ts
      types.ts
      hooks.ts
    savings/
    credit/
    insurance/
    governance/
    notifications/
    reports/
  pages/
```

Reglas:

- `api.ts` contiene llamadas tipadas y no conoce componentes.
- `hooks.ts` encapsula queries/mutaciones y claves de caché.
- Los componentes no llaman `fetch` directamente.
- Los DTOs se generan o se validan contra OpenAPI; los formularios usan zod solo para UX, no como única barrera.
- Un `apiClient` central añade `Authorization`, `X-Request-Id` e `Idempotency-Key` cuando corresponda.

---

## 8. Hoja de ruta sugerida

| Fase | Alcance | Entregables |
|---|---|---|
| 0. Contrato | Confirmar esquemas, decisiones y OpenAPI | `openapi.yaml`, ADRs, mapa de esquemas |
| 1. Identidad | Auth, usuarios, roles, organización, `/auth/me` | Login real, refresh, guards, RBAC básico |
| 2. Socios y ahorro | Padrón, obligaciones, aportaciones, fondos, recibos | Libro mayor, cobros idempotentes, reportes básicos |
| 3. Crédito | Políticas, elegibilidad, solicitudes, aprobación, desembolso, pagos, devengos | Flujo único, cronograma y comprobantes |
| 4. Seguro | Póliza inicial, beneficiarios, reclamos, coberturas | Pagos únicos, flujo de reclamo y fondo separado |
| 5. Gobernanza | Actividades, reuniones, respuestas, asistencia, justificaciones, multas | Cierre de reunión y multas idempotentes |
| 6. Notificaciones y auditoría | Bandeja, outbox, reportes, consulta de auditoría | Eventos, exportaciones y trazabilidad |
| 7. Endurecimiento | Rate limits, MFA, RLS opcional, observabilidad, pruebas de carga | Checklist de producción |

Cada fase debe incluir migraciones, seeds controlados, pruebas unitarias/integración y pruebas de autorización entre organizaciones.

---

## 9. Decisiones pendientes

Estas decisiones deben resolverse antes de modelar la base:

1. **Esquemas reales:** ¿qué esquemas existen exactamente y qué tablas ya están creadas? ¿Se pueden agregar `finance`, `insurance` y `governance`, o todo debe ir en `core`?
2. **Multiempresa:** ¿una instalación por asociación o múltiples organizaciones en la misma base? ¿Se usará RLS?
3. **Registro:** ¿un socio puede auto-registrarse o requiere invitación/aprobación? ¿El registro crea usuario, socio o ambos?
4. **Roles:** ¿los roles de sistema y los cargos institucionales son catálogos separados? ¿Quién puede asignar cada rol? ¿Se exige separación de funciones?
5. **Advertencia por falta:** ¿la advertencia se activa con 1 o con 2 faltas? La semilla y el código no coinciden.
6. **Seguro mensual:** ¿existe prima mensual además del pago inicial? La UI dice que no, pero la configuración tiene `monthlyInsurance` e `insuranceDue`.
7. **Dinero:** ¿API con string decimal o centavos enteros? ¿Qué regla de redondeo y de día cuenta se usa?
8. **Intereses:** ¿día de vencimiento fijo o móvil? ¿Se usa 30/360, actual/365 o meses calendario? ¿Se capitalizan intereses vencidos?
9. **Aprobaciones:** ¿una sola persona decide o se requiere comité/varios aprobadores? ¿Quién puede desembolsar?
10. **Coberturas:** ¿los montos y condiciones del seguro tienen validación legal/actuarial? ¿Quién autoriza un reclamo?
11. **Documentos:** ¿qué proveedor de almacenamiento se usará? ¿Se requiere antivirus, firma electrónica o retención legal?
12. **Notificaciones:** ¿solo in-app o también correo/SMS/WhatsApp? ¿Se requiere tiempo real?
13. **Compatibilidad:** ¿se acepta cambiar el contrato actual de auth o se mantiene durante la transición?
14. **Datos existentes:** ¿hay datos reales que migrar desde hojas de cálculo u otro sistema? ¿Cómo se reconcilian saldos?

---

## 10. Checklist de aceptación del backend

- [ ] OpenAPI 3.1 publicado y validado contra el frontend.
- [ ] Esquemas y migraciones revisados por el responsable de base de datos.
- [ ] `synchronize: false` y migraciones reproducibles en limpio.
- [ ] Autenticación con Argon2id, refresh rotativo, revocación y rate limit.
- [ ] `GET /auth/me` devuelve roles/permisos efectivos.
- [ ] RBAC y autorización por objeto probados; acceso cruzado entre organizaciones devuelve `403/404`.
- [ ] Todos los cobros, pagos, desembolsos y entregas usan transacción e idempotencia.
- [ ] Ningún saldo se actualiza fuera del libro mayor/servicio transaccional.
- [ ] Recibos y códigos se generan en servidor.
- [ ] Fechas, períodos y montos tienen tipos y reglas únicas.
- [ ] Auditoría append-only para operaciones sensibles.
- [ ] Errores uniformes con `code`, `detail`, `errors`, `traceId`.
- [ ] Paginación, filtros y ordenamiento con allowlist.
- [ ] Documentos en almacenamiento privado con URLs firmadas.
- [ ] Reportes exportados por el servidor con protección contra fórmulas CSV.
- [ ] Pruebas de integración de negocio: aportación parcial, pago parcial, mora, desembolso sin saldo, reclamo no autorizado, multa duplicada.
- [ ] Pruebas de contrato y de carga básicas.
- [ ] Logs sin PII/tokens y con correlación.
- [ ] Backups, restauración y retención documentados.

---

## 11. Referencias del código analizado

| Archivo | Qué aporta |
|---|---|
| `src/App.tsx` | Rutas actuales. |
| `src/pages/LoginPage.tsx` | Login, registro, recuperación y guardado de sesión. |
| `src/lib/auth.ts` | Único cliente HTTP y contrato de auth. |
| `src/features/auth/validation.ts` | Validaciones de formulario. |
| `src/components/asocia-app.tsx` | Shell, estado principal, navegación y mutaciones. |
| `src/components/operations-center.tsx` | Aportaciones, seguro, tesorería y reportes; flujo legado de préstamos. |
| `src/components/credit-workflow-center.tsx` | Flujo activo de solicitudes, aprobación y desembolso. |
| `src/lib/credit-finance.ts` | Elegibilidad, límites, amortización, devengos y asignación de pagos. |
| `src/lib/asocia-workflows.ts` | Roles, permisos, políticas y tipos de workflow. |
| `src/lib/demo-data.ts` | Tipos de socio, préstamo, transacción y datos iniciales. |
| `src/lib/demo-records.json` | Semillas de préstamos, movimientos, reclamos, reuniones y configuración. |
| `src/lib/demo-members.json` | Padrón ficticio de 40 socios. |
| `src/components/governance-center.tsx` | Reuniones, asistencia, justificaciones y multas. |
| `src/components/member-portal.tsx` | Vista del socio y alcance de datos propios. |
| `src/components/insurance-initial-center.tsx` | Pago inicial y reglas de seguro. |
| `src/components/loan-details.tsx` | Cronograma, devengos y comprobantes. |
| `.env.example` | Configuración pública de la API. |

---

**Conclusión:** el frontend está listo como prototipo visual y funcional, pero no como cliente de un sistema financiero real. La prioridad es definir el contrato y la propiedad del dominio, conectar autenticación y permisos, mover cálculos y saldos al backend, y reemplazar la simulación por transacciones auditables. La base PostgreSQL puede soportar el modelo propuesto, pero el mapeo a `core`/`audit` y los esquemas adicionales debe confirmarse antes de crear entidades TypeORM.
