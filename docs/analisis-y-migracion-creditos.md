# Análisis y migración propuesta — Módulo de Créditos (Ventanilla → Comité → Gerencia/Desembolso)

**Fecha:** 2026-12-17
**Rama de trabajo:** `opencode`
**Base de datos auditada:** `app_dev` (PostgreSQL, esquema `credit`)
**Estado:** Propuesta de migración **NO ejecutada** (pendiente de aprobación)

---

## 1. Auditoría actual — esquema `credit` en `app_dev`

### 1.1 Tablas y columnas actuales

| Tabla | Columnas |
|---|---|
| `credit_products` | `id`, `association_id`, `code`, `name`, `description`, `active`, `created_at` |
| `credit_policy_versions` | `id`, `product_id`, `version`, `effective_from`, `effective_to`, `min_membership_months`, `min_contribution_months`, `contribution_lookback_months`, `max_pending_contribution_periods`, `max_missed_contribution_periods`, `max_active_loans`, `min_amount`, `max_amount` **(NOT NULL)**, `min_term_months`, `max_term_months`, `allowed_term_months` (jsonb), `interest_rate_percent`, `interest_rate_period`, `rate_convention`, `amortization_method`, `payment_frequency_months`, `limit_by_savings`, `savings_multiplier`, `limit_by_payment_capacity`, `payment_capacity_ratio`, `limit_by_history`, `first_credit_limit_ratio`, `late_history_limit_ratio`, `require_guarantor`, `allow_prepayment`, `block_if_loan_overdue`, `requires_separate_approval`, `created_by`, `created_at` |
| `loan_applications` | `id`, `application_code`, `member_id`, `policy_version_id`, `amount_requested`, `term_months`, `purpose`, `income_monthly`, `expenses_monthly`, `debts_monthly`, `status`, `recommended_amount`, `eligible_maximum_snapshot`, `public_observations`, `private_observations`, `created_at`, `submitted_at`, `updated_at`, `version` |
| `application_decisions` | `id`, `application_id`, `decided_by`, `decision`, `stage` (CHECK: `committee` \| `presidency` \| `legacy`), `amount_approved`, `reason`, `decided_at` |
| `application_status_events` | `id`, `application_id`, `from_status`, `to_status`, `action`, `actor_user_id`, `public_note`, `private_note`, `occurred_at` |
| `application_documents` | `id`, `application_id`, `file_id`, `document_type`, `review_status`, `reviewed_by`, `reviewed_at`, `reference`, `notes`, `registered_by`, `registered_at` |
| `application_document_requests` | `id`, `application_id`, `requested_by`, `document_type`, `note`, `status`, `requested_at`, `fulfilled_at` |
| `application_recommendations` | `id`, `application_id`, `evaluation_id`, `recommended_by`, `recommendation`, `recommended_amount`, `reason`, `recommended_at` |
| `application_guarantors` | `id`, `application_id`, `person_id`, `proposed_guarantee_amount`, `status`, `verified_by`, `verified_at` |
| `eligibility_evaluations` | `id`, `member_id`, `application_id`, `policy_version_id`, `evaluated_by`, `evaluated_at`, `cutoff_on`, `eligible`, `membership_months`, `paid_contribution_periods`, `pending_periods`, `counted_misses`, `active_loans`, `credit_history`, `monthly_net_capacity`, `max_by_savings`, `max_by_capacity`, `max_by_history`, `final_maximum`, `reasons`, `inputs_snapshot` |
| `loans` | `id`, `loan_number`, `application_id`, `member_id`, `policy_version_id`, `fund_id`, `disbursement_id`, `principal_original`, `principal_outstanding`, `interest_outstanding`, `interest_rate_percent`, `rate_period`, `rate_convention`, `amortization_method`, `payment_frequency_months`, `term_months`, `status`, `disbursed_on`, `maturity_on`, `schedule_version`, `version`, `created_at` |
| `loan_installments` | `id`, `loan_id`, `schedule_version`, `installment_no`, `due_on`, `opening_principal`, `planned_principal`, `planned_interest`, `planned_payment`, `paid_principal`, `paid_interest`, `status`, `created_at` |
| `interest_accruals` | `id`, `loan_id`, `installment_id`, `accrual_kind`, `period_start`, `period_end`, `due_on`, `opening_principal`, `rate_applied_percent`, `accrued_amount`, `paid_amount`, `status`, `posted_entry_id`, `reversed_by_id`, `created_at` |
| `loan_restructures` | `id`, `loan_id`, `requested_by`, `approved_by`, `old_schedule_version`, `new_schedule_version`, `old_terms_snapshot`, `new_terms_snapshot`, `reason`, `status`, `created_at`, `approved_at` |
| `payment_extension_requests` | `id`, `association_id`, `loan_id`, `installment_id`, `member_id`, `reason`, `document_file_id`, `document_reference`, `requested_due_on`, `status`, `requested_by`, `requested_at`, `reviewed_by`, `reviewed_at`, `review_note` |

### 1.2 Enums actuales

- `credit.application_status`: `draft, submitted, documents_required, evaluating, recommended, approved, rejected, disbursement_pending, active, closed, cancelled, pendiente_comite, aprobado_comite, aprobado_presidencia, desembolsado`
- `credit.installment_status`: `pending, partial, paid, overdue, waived`
- `credit.loan_status`: `pending_disbursement, active, overdue, settled, cancelled, written_off`

### 1.3 Restricciones e índices relevantes

- `credit_policy_versions`: `chk_credit_amount_range` (`min_amount >= 0 AND max_amount >= min_amount`), `chk_credit_rate_frequency`; único `(product_id, version)`.
- `loan_applications`: `chk_application_amount_term`, único `application_code`; FK a `core.members` y `credit_policy_versions`.
- `application_decisions`: `chk_application_decision_stage` (solo `committee`, `presidency`, `legacy`); FK `decided_by → auth.users`.
- `loans`: único `application_id`, único `loan_number`, único `disbursement_id`; `chk_loan_balances`.
- `loan_installments`: único `(loan_id, schedule_version, installment_no)`; `chk_installment_components`.
- `credit_products`: único `(association_id, code)`.

### 1.4 Datos y permisos relevantes hoy

- **Productos:**
  - `CR-AGRO-2026` — Crédito Agrícola Innovación Agro: 300–3000 USD, 6–24 meses, 16% anual, `french`, 1 mes.
  - `CR-PRODUCTIVO` — Crédito Productivo: 400–400 USD, 4 meses, 16% anual.
  - `CR-EMERGENTE` — Crédito Emergente: 20–200 USD, 1–12 meses, 24% anual.
- **Solicitudes:** 4 `desembolsado`, 2 `pendiente_comite` (SOL-CR-006 y SOL-CR-007, **sin documentos de checklist**), 1 `rejected`, 1 `closed`. No hay filas en `aprobado_comite` ni `aprobado_presidencia`.
- **Decisiones:** todas las existentes son `stage='legacy'` (5 aprobadas, 1 rechazada).
- **Créditos:** 5 préstamos (1 `active`, 3 `overdue`, 1 `settled`).
- **Roles/permisos relevantes (tabla `auth`):**
  - `credit_officer`: `loans.read`, `loans.evaluate`, `loans.recommend`, `loans.request-documents`.
  - `credit_committee`: `loans.read`, `loans.policy`, `loans.decide`, `loans.committee_approve`.
  - `president`: `loans.read`, `loans.decide`, `loans.presidency_approve`, …
  - `treasurer`: `loans.read`, `loans.collect`, `loans.disburse`, …
  - `admin`: comodín en backend (`hasPermission` siempre `true`) y con permisos explícitos de crédito.
  - **No existe permiso de Ventanilla.**
- **Usuarios de prueba:** `credito@innovacionagro.ec` (roles `credit_committee` + `credit_officer`), `tesoreria@innovacionagro.ec` (`treasurer`), `admin@innovacionagro.ec` (`admin`). No hay usuario con rol `president` en el seed actual.
- **Contactos:** los teléfonos están cifrados en `core.person_contacts.value_ciphertext` y se descifran con `decryptPii` (`backend/src/utils/crypto.ts`).

### 1.5 Estado del frontend

- `src/features/credit/CreditPage.tsx` existe (pestañas Políticas, Elegibilidad, Solicitudes, Préstamos) pero **no está montada** en `src/App.tsx`.
- El sidebar (`src/app/AppShell.tsx`) no tiene entrada **Créditos**.
- Módulos admin montados hoy: Socios (`/members`) y Secretaría (`/secretaria`). El resto es portal del socio (`/cuentas`, `/depositos`, `/prestamos`, etc.).
- Utilidades existentes reutilizables: `src/lib/whatsapp.ts` (`normalizeEcuadorPhone`, `whatsAppUrl`), `src/components/ui` (Tabs, DataTable, Modal, Card, PageHeader, etc.), `src/lib/format.ts` (`money`, `statusLabel`, `dateOnly`).

---

## 2. Brechas frente al requerimiento

| Requerimiento | Estado actual | Cambio necesario |
|---|---|---|
| Estados `RECIBIDA_COMITE`, `EN_REVISION_GERENCIA`, `APROBADA_GERENCIA`, `RECHAZADA_COMITE`, `RECHAZADA_GERENCIA` | No existen en el enum | Agregar valores al enum `credit.application_status` |
| Modalidad `CAPITAL_MAS_INTERES` / `SOLO_INTERES` | No existe | Columna `modalidad_pago` en `loan_applications`, `loans` y `credit_policy_versions` |
| Crédito Productivo con monto máximo nulo | `max_amount` es NOT NULL y el producto tiene tope 400 | Hacer `max_amount` nullable y actualizar el producto |
| Crédito Emergente con plazo 2 meses | Rango 1–12 meses | Actualizar política a plazo 2 |
| Auditoría con rol/etapa por decisión | `application_decisions` solo guarda `stage` y usuario | Agregar `actor_role` en `application_decisions` y `application_status_events`; ampliar CHECK de `stage` con `comite` y `gerencia` |
| Permiso de Ventanilla | No existe | Crear permiso `loans.window` y asignarlo a `credit_officer` y `admin` |
| Tablas propias del nuevo flujo | Reutilizables en su mayoría | No se crean tablas nuevas; se reutilizan `loan_applications`, `application_decisions`, `application_status_events`, `application_documents`, `loans`, `loan_installments`, `finance.disbursements`, `finance.journal_entries`, `finance.payment_receipts` |

---

## 3. Migración SQL propuesta (2 archivos, no destructiva)

Se divide en dos migraciones por la regla de PostgreSQL/TypeORM (`migrationsTransactionMode: 'each'`): los valores nuevos del enum se agregan en una y se usan en la siguiente (igual que `1764500…` / `1764510…`).

### 3.1 `backend/src/migrations/1764900000000-CreditosFlujoVentanillaComiteGerenciaSchema.ts`

**Tablas afectadas:** `credit.loan_applications`, `credit.loans`, `credit.credit_policy_versions`, `credit.application_decisions`, `credit.application_status_events`, `auth.permissions`, `auth.role_permissions`.

```sql
-- 1. Nuevos estados del flujo (no se usan en esta migración)
ALTER TYPE credit.application_status ADD VALUE IF NOT EXISTS 'recibida_comite';
ALTER TYPE credit.application_status ADD VALUE IF NOT EXISTS 'en_revision_gerencia';
ALTER TYPE credit.application_status ADD VALUE IF NOT EXISTS 'aprobada_gerencia';
ALTER TYPE credit.application_status ADD VALUE IF NOT EXISTS 'rechazada_comite';
ALTER TYPE credit.application_status ADD VALUE IF NOT EXISTS 'rechazada_gerencia';

-- 2. Modalidad de pago en solicitudes y préstamos
ALTER TABLE credit.loan_applications
  ADD COLUMN IF NOT EXISTS modalidad_pago varchar(30) NOT NULL DEFAULT 'CAPITAL_MAS_INTERES';
ALTER TABLE credit.loan_applications
  ADD CONSTRAINT chk_application_modalidad_pago
  CHECK (modalidad_pago IN ('CAPITAL_MAS_INTERES', 'SOLO_INTERES'));

ALTER TABLE credit.loans
  ADD COLUMN IF NOT EXISTS modalidad_pago varchar(30) NOT NULL DEFAULT 'CAPITAL_MAS_INTERES';
ALTER TABLE credit.loans
  ADD CONSTRAINT chk_loan_modalidad_pago
  CHECK (modalidad_pago IN ('CAPITAL_MAS_INTERES', 'SOLO_INTERES'));

-- 3. Catálogo: monto máximo opcional (Productivo sin límite) + modalidad del producto
ALTER TABLE credit.credit_policy_versions ALTER COLUMN max_amount DROP NOT NULL;
ALTER TABLE credit.credit_policy_versions DROP CONSTRAINT IF EXISTS chk_credit_amount_range;
ALTER TABLE credit.credit_policy_versions
  ADD CONSTRAINT chk_credit_amount_range
  CHECK (min_amount >= 0 AND (max_amount IS NULL OR max_amount >= min_amount));

ALTER TABLE credit.credit_policy_versions
  ADD COLUMN IF NOT EXISTS modalidad_pago varchar(30) NOT NULL DEFAULT 'CAPITAL_MAS_INTERES';
ALTER TABLE credit.credit_policy_versions
  ADD CONSTRAINT chk_policy_modalidad_pago
  CHECK (modalidad_pago IN ('CAPITAL_MAS_INTERES', 'SOLO_INTERES'));

-- 4. Auditoría por etapa: usuario (ya existe), rol, fecha (ya existe) y observación/motivo (ya existe)
ALTER TABLE credit.application_decisions ADD COLUMN IF NOT EXISTS actor_role varchar(80);
ALTER TABLE credit.application_status_events ADD COLUMN IF NOT EXISTS actor_role varchar(80);

ALTER TABLE credit.application_decisions DROP CONSTRAINT IF EXISTS chk_application_decision_stage;
ALTER TABLE credit.application_decisions
  ADD CONSTRAINT chk_application_decision_stage
  CHECK (stage IN ('legacy', 'committee', 'presidency', 'comite', 'gerencia'));

-- 5. Permiso de Ventanilla (recepción de solicitudes)
INSERT INTO auth.permissions (code, description)
VALUES ('loans.window', 'Recepción de solicitudes de crédito en ventanilla')
ON CONFLICT (code) DO NOTHING;

INSERT INTO auth.role_permissions (role_id, permission_id, assigned_at)
SELECT r.id, p.id, now()
  FROM auth.roles r
 CROSS JOIN auth.permissions p
 WHERE r.code IN ('credit_officer', 'admin')
   AND p.code = 'loans.window'
ON CONFLICT DO NOTHING;
```

> En la migración real cada `ADD CONSTRAINT` va protegido con `DO $$ IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '…' AND conrelid = '…'::regclass) THEN … END IF; END $$;` para que sea idempotente, siguiendo el estilo de las migraciones previas.

### 3.2 `backend/src/migrations/1764910000000-CreditosFlujoVentanillaComiteGerenciaBackfill.ts`

**Tablas afectadas:** `credit.loan_applications`, `credit.credit_products`, `credit.credit_policy_versions`.

```sql
-- 1. Migrar solicitudes del flujo anterior a los nuevos estados equivalentes
UPDATE credit.loan_applications SET status = 'recibida_comite'::credit.application_status
 WHERE status::text = 'pendiente_comite';
UPDATE credit.loan_applications SET status = 'en_revision_gerencia'::credit.application_status
 WHERE status::text = 'aprobado_comite';
UPDATE credit.loan_applications SET status = 'aprobada_gerencia'::credit.application_status
 WHERE status::text = 'aprobado_presidencia';

-- 2. Productos base (se actualizan si existen por código; se crean si faltan)
--    CR-PRODUCTIVO: min 400.00, max NULL (sin límite), plazo 4 meses, CAPITAL_MAS_INTERES, tasa 16% anual
--    CR-EMERGENTE:  min 20.00,  max 200.00,          plazo 2 meses, CAPITAL_MAS_INTERES, tasa 24% anual
DO $$
DECLARE
  assoc record;
  spec record;
  v_product_id uuid;
  v_policy_id uuid;
  v_admin_user uuid;
BEGIN
  SELECT id INTO v_admin_user FROM auth.users ORDER BY created_at ASC LIMIT 1;

  FOR assoc IN SELECT id FROM core.associations LOOP
    FOR spec IN
      SELECT * FROM (VALUES
        ('CR-PRODUCTIVO', 'Crédito Productivo',
         'Crédito productivo de monto mínimo USD 400 y plazo de 4 meses.',
         400.00::numeric, NULL::numeric, 4, 16.000000::numeric),
        ('CR-EMERGENTE', 'Crédito Emergente',
         'Crédito emergente de USD 20 a USD 200 y plazo de 2 meses.',
         20.00::numeric, 200.00::numeric, 2, 24.000000::numeric)
      ) AS t(code, name, description, min_amount, max_amount, term_months, rate)
    LOOP
      SELECT id INTO v_product_id FROM credit.credit_products
       WHERE association_id = assoc.id AND code = spec.code LIMIT 1;

      IF v_product_id IS NULL THEN
        INSERT INTO credit.credit_products (association_id, code, name, description, active)
        VALUES (assoc.id, spec.code, spec.name, spec.description, true)
        RETURNING id INTO v_product_id;
      ELSE
        UPDATE credit.credit_products
           SET name = spec.name, description = spec.description, active = true
         WHERE id = v_product_id;
      END IF;

      SELECT id INTO v_policy_id FROM credit.credit_policy_versions
       WHERE product_id = v_product_id
       ORDER BY (effective_to IS NULL) DESC, version DESC LIMIT 1;

      IF v_policy_id IS NULL THEN
        INSERT INTO credit.credit_policy_versions (
          product_id, version, effective_from, effective_to,
          min_membership_months, min_contribution_months, contribution_lookback_months,
          max_pending_contribution_periods, max_missed_contribution_periods, max_active_loans,
          min_amount, max_amount, min_term_months, max_term_months, allowed_term_months,
          interest_rate_percent, interest_rate_period, rate_convention,
          amortization_method, payment_frequency_months,
          limit_by_savings, savings_multiplier, limit_by_payment_capacity,
          payment_capacity_ratio, limit_by_history, first_credit_limit_ratio,
          late_history_limit_ratio, require_guarantor, allow_prepayment,
          block_if_loan_overdue, requires_separate_approval, modalidad_pago, created_by
        ) VALUES (
          v_product_id, 1, CURRENT_DATE, NULL,
          0, 0, 12, 12, 12, 2,
          spec.min_amount, spec.max_amount, spec.term_months, spec.term_months,
          to_jsonb(ARRAY[spec.term_months]),
          spec.rate, 'annual', 'nominal', 'french', 1,
          false, NULL, false, 0.300000,
          false, 0.750000, 0.500000, false,
          true, true, true, 'CAPITAL_MAS_INTERES', v_admin_user
        );
      ELSE
        UPDATE credit.credit_policy_versions
           SET min_amount = spec.min_amount,
               max_amount = spec.max_amount,
               min_term_months = spec.term_months,
               max_term_months = spec.term_months,
               allowed_term_months = to_jsonb(ARRAY[spec.term_months]),
               interest_rate_percent = spec.rate,
               interest_rate_period = 'annual',
               amortization_method = 'french',
               payment_frequency_months = 1,
               modalidad_pago = 'CAPITAL_MAS_INTERES'
         WHERE id = v_policy_id;
      END IF;
    END LOOP;
  END LOOP;
END $$;
```

**Notas:**
- No se borran datos ni se tocan `CR-AGRO-2026`, sus 5 créditos, ni los flujos de socios/ahorros/seguro/Secretaría/portal de socios.
- Las 2 solicitudes `pendiente_comite` (SOL-CR-006 y SOL-CR-007) pasan a `recibida_comite` para que sean visibles en la pestaña del Comité. Hoy no tienen documentos de checklist; la recepción de Ventanilla sí exigirá los 3 documentos y la revisión de Comité no bloqueará por checklist para no frenar esas 2 históricas.
- `down`: se eliminan columnas/constraints/permiso agregados y se restaura `max_amount NOT NULL` solo si no hay nulos; los valores nuevos del enum no se pueden quitar fácilmente en PostgreSQL (se documenta como no reversible).

---

## 4. Permisos y flujo a implementar

| Pestaña | Permiso backend | Roles que la ven | Estados visibles | Acciones |
|---|---|---|---|---|
| 1. Solicitudes (Ventanilla) | `loans.window` (nuevo) | `credit_officer`, `admin` | Histórico completo + alta | Crear solicitud con checklist obligatorio (Solicitud firmada, Copia de cédula, Planilla de luz en PDF/imagen) validando monto mín/máx y plazo del producto → nace `RECIBIDA_COMITE`. Aviso visual de horario de recepción (lunes a jueves). |
| 2. Comité / Mesa de Crédito | `loans.committee_approve` | `credit_committee`, `admin` | Solo `RECIBIDA_COMITE` + historial dictaminado por Comité | Aprobar y remitir a Gerencia → `EN_REVISION_GERENCIA` (guarda usuario, rol, fecha y observación); Descartar/Rechazar → `RECHAZADA_COMITE` (motivo obligatorio). Sin botones de desembolso ni contabilidad. |
| 3. Gerencia y Desembolso | `loans.presidency_approve` (aprobar/rechazar) y `loans.disburse` (desembolsar) | `president`/`admin` y `treasurer`/`admin` | Solo `EN_REVISION_GERENCIA`, `APROBADA_GERENCIA`, `DESEMBOLSADO` | Aprobar → `APROBADA_GERENCIA`; Rechazar → `RECHAZADA_GERENCIA` (motivo obligatorio); Registrar contabilidad y desembolsar → `DESEMBOLSADO` con cronograma según modalidad y comprobante (asiento contable + `finance.disbursements`); botón WhatsApp al socio (al aprobar o desembolsar). |
| 4. Catálogo de Créditos | `loans.policy` | `credit_committee`, `admin` | — | Crear, editar (nueva versión) y activar/desactivar productos. Campos: nombre, monto mínimo, monto máximo (opcional), plazo (meses), modalidad de pago (+ tasa). |

### 4.1 Transiciones estrictas (validadas en backend)

```text
RECIBIDA_COMITE ──► EN_REVISION_GERENCIA | RECHAZADA_COMITE
EN_REVISION_GERENCIA ──► APROBADA_GERENCIA | RECHAZADA_GERENCIA
APROBADA_GERENCIA ──► DESEMBOLSADO
```

### 4.2 Auditoría por etapa

- `credit.application_decisions`: `decided_by` (usuario), `actor_role` (rol), `stage` (`comite` / `gerencia`), `decided_at` (fecha), `reason` (observación/motivo), `decision`, `amount_approved`.
- `credit.application_status_events`: `from_status`, `to_status`, `action`, `actor_user_id`, `actor_role`, `public_note`, `occurred_at`.

### 4.3 Cronograma y resumen

- `CAPITAL_MAS_INTERES` → cuota francesa: cada cuota refleja abono a capital + interés + total de cuota.
- `SOLO_INTERES` → cuotas mensuales solo de interés y la última cuota incluye el capital total (`buildSchedule` con `simple_interest`).
- Resumen visible en el detalle/desembolso: Total prestado, Capital pagado, Interés pagado, Saldo pendiente y cuotas pagadas/vencidas.

### 4.4 WhatsApp

- Deep-link gratuito: `https://wa.me/{telefono_normalizado}?text={mensaje_codificado}`.
- Normalización `09XXXXXXXX → 5939XXXXXXXX` (ya implementada en `src/lib/whatsapp.ts`).
- Plantilla: `Hola {nombre_socio}, la Caja de Ahorro Innovación del Agro te informa que tu solicitud de {nombre_credito} por {monto} a {plazo_meses} meses ({modalidad_pago}) ha sido APROBADA por Gerencia. Por favor acércate a retirar tu desembolso.`
- El teléfono se expondrá en el detalle de la solicitud/préstamo (descifrado con `decryptPii`) para los roles de Gerencia/Desembolso.

### 4.5 Endpoints nuevos/ajustados (plan)

| Método | Ruta | Permiso | Uso |
|---|---|---|---|
| `POST` | `/api/v1/credit/window/applications` | `loans.window` | Recepción en Ventanilla con checklist (3 archivos) → `RECIBIDA_COMITE` |
| `GET` | `/api/v1/credit/window/applications` | `loans.window` | Listado histórico de Ventanilla |
| `GET` | `/api/v1/credit/committee/applications` | `loans.committee_approve` | Pendientes `RECIBIDA_COMITE` + historial del Comité |
| `POST` | `/api/v1/credit/applications/:id/committee-review` | `loans.committee_approve` | Aprobar/Rechazar en Comité |
| `GET` | `/api/v1/credit/management/applications` | `loans.presidency_approve` / `loans.disburse` | Solo `EN_REVISION_GERENCIA`, `APROBADA_GERENCIA`, `DESEMBOLSADO` |
| `POST` | `/api/v1/credit/applications/:id/management-review` | `loans.presidency_approve` | Aprobar/Rechazar en Gerencia |
| `POST` | `/api/v1/credit/applications/:id/disburse` | `loans.disburse` | Ajustado: exige `APROBADA_GERENCIA`; genera cronograma por modalidad y comprobante |
| `GET/POST/PATCH` | `/api/v1/credit/policies…` | `loans.policy` (lectura: `loans.read`) | Catálogo con `maxAmount` opcional y `modalidadPago` |

> Para permitir el envío de 3 archivos en una sola solicitud se montará un parser JSON con límite ampliado (p. ej. 8 MB) solo para `/api/v1/credit/window`.

---

## 5. Archivos previstos a modificar/crear

**Backend**
- `src/migrations/1764900000000-CreditosFlujoVentanillaComiteGerenciaSchema.ts` (nueva)
- `src/migrations/1764910000000-CreditosFlujoVentanillaComiteGerenciaBackfill.ts` (nueva)
- `src/entities/enums.ts` (nuevos estados)
- `src/entities/credit/LoanApplication.ts`, `Loan.ts`, `CreditPolicyVersion.ts`, `ApplicationDecision.ts`, `ApplicationStatusEvent.ts` (columnas nuevas)
- `src/config/permissions.ts` (permiso `loans.window`)
- `src/modules/credit/credit.schema.ts`, `credit.service.ts`, `credit.routes.ts`, `credit.controller.ts`
- `src/app.ts` (parser JSON ampliado para ventanilla)
- `docs/` (este análisis)

**Frontend**
- `src/features/credit/CreditAdminPage.tsx` (nueva página con las 4 pestañas)
- `src/features/credit/api.ts`, `hooks.ts`, `schemas.ts` (endpoints, tipos y validaciones nuevas)
- `src/App.tsx` (ruta `/creditos`)
- `src/app/AppShell.tsx` (ítem **Créditos** en el sidebar para roles con permisos de crédito)
- `src/lib/format.ts` (etiquetas de nuevos estados y modalidades)
- `src/lib/creditWhatsApp.ts` o ampliación de `src/lib/whatsapp.ts` (plantilla de aprobación)
- `src/lib/whatsapp.ts` (reutilización de normalización `09 → 5939`)

**No se modifica:** portal de socios (`pages/agro/*`, `MemberContext` en lo relativo al portal, login, socios, ahorros, seguro, Secretaría, Fondo Voluntario/Certificados).

---

## 6. Estado de ejecución

- [x] Aprobación de la migración por el usuario
- [x] Crear y ejecutar migraciones en `app_dev` (`npm run migration:run`): `1764900000000-CreditosFlujoVentanillaComiteGerenciaSchema` y `1764910000000-CreditosFlujoVentanillaComiteGerenciaBackfill` aplicadas.
- [x] Implementar backend (validaciones estrictas de estado, `actor_role`, permiso `loans.window`, teléfono descifrado para WhatsApp, cronograma por modalidad).
- [x] Implementar frontend (`CreditAdminPage.tsx` con 4 pestañas, ruta `/creditos`, ítem **Créditos** en sidebar, permisos por pestaña).
- [x] `npm run typecheck` y `npm run build` correctos en backend y frontend.
- [x] Pruebas HTTP reales del flujo completo (Ventanilla → Comité → Gerencia → Desembolso).
- [ ] Commit con formato `feat(creditos): implementar flujo ventanilla-comite-gerencia y catalogo dinamico | fecha: 2026-12-17` y `git push origin opencode` en ambos repos.

### 6.1 Verificación HTTP ejecutada (2026-12-18, `app_dev`)

- **Separación de permisos:** `credito@` (Ventanilla+Comité) recibe `403` en bandeja de Gerencia y desembolso; `tesoreria@` recibe `403` en bandejas/acciones de Ventanilla y Comité y en revisión de Gerencia; Gerencia no puede revisar una solicitud en `RECIBIDA_COMITE` (`409`).
- **Flujo A — SOLO_INTERES (AS-015, Crédito Emergente, USD 150, 2 meses):** `SOL-CR-009`, `recibida_comite` → Comité aprueba (`actor_role = credit_committee,credit_officer`) → Gerencia aprueba (`actor_role = admin`) → Tesorería desembolsa (`CR-006`). Cronograma: cuota 1 capital `0.00` + interés `3.00` = `3.00`; cuota 2 capital `150.00` + interés `3.00` = `153.00`. Comprobante `JE-LOAN-000047`. Reintento idempotente devuelve el mismo préstamo (`200`). Teléfono descifrado `0991000015` disponible para WhatsApp.
- **Flujo B — CAPITAL_MAS_INTERES sin tope (AS-010, Crédito Productivo, USD 500, 4 meses):** `SOL-CR-010` → `CR-007`; acepta USD 500 pese al antiguo tope de 400 (máx. `NULL`). 4 cuotas francesas con capital + interés y suma de capital exactamente `500.00`. Comprobante `JE-LOAN-000048`.
- **Catálogo:** creación de `CR-PRUEBA-QA` (201, `SOLO_INTERES`), edición generando versión 2 con `max_amount = NULL`, desactivación y rechazo en Ventanilla de producto inactivo (`409`). El producto de prueba queda **inactivo** en `app_dev`.
- **Datos de prueba generados en `app_dev`:** solicitudes `SOL-CR-009` y `SOL-CR-010`, préstamos `CR-006` y `CR-007`, producto inactivo `CR-PRUEBA-QA` y 6 archivos en `backend/storage/credit-documents` (carpeta ignorada por git).
