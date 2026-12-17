# 07 — Datos reales, combinaciones SEPS y flujo de roles

**Caja de Ahorro y Crédito “Innovación Agro”**  
**Sede:** Vinces, provincia de Los Ríos, Ecuador  
**Fecha de carga:** 05 de diciembre de 2026  
**Base de datos:** `app_dev`  
**Alcance:** esquema real del Backend (TypeORM + PostgreSQL), seed, Panel Administrativo y documentación. **El Portal de Socios no fue modificado.**

> Todos los nombres, cédulas y teléfonos son datos de demostración controlada. No corresponden a personas reales. Las cédulas fueron generadas con dígito verificador válido y los teléfonos usan el formato `09XXXXXXXX` para probar WhatsApp.

---

## 1. Aclaración técnica: no existe Prisma en este proyecto

La indicación inicial menciona `backend/prisma/schema.prisma` y `backend/prisma/seed.ts`. En este repositorio **no existe Prisma**. La persistencia real está implementada con:

- **TypeORM** y entidades en `backend/src/entities/**`.
- **PostgreSQL** con esquemas `core`, `auth`, `savings`, `credit`, `finance`, `insurance`, `governance`, `documents`, `notifications` y `audit`.
- **Migraciones** en `backend/src/migrations/**`.
- **Seed real** en `backend/src/scripts/seed.ts`.

La limpieza y la carga se hicieron sobre ese esquema real. No se crearon archivos Prisma ficticios porque habrían quedado desconectados de la aplicación.

---

## 2. Limpieza total y catálogo preservado

El comando:

```powershell
cd backend
npm run seed
```

ejecuta un reset seguro de desarrollo:

1. Elimina usuarios, sesiones, credenciales, socios, personas, contactos, documentos, movimientos de ahorro, cuentas SEPS, obligaciones, comprobantes, asientos, créditos, solicitudes, devengos, rendimientos, reuniones, multas, notificaciones y auditoría transaccional.
2. Conserva **10 roles** y **28 permisos**.
3. Conserva el catálogo contable SEPS:
   - `SAV-CERTIFICATE`
   - `SAV-MEMBER`
   - `LOAN-VOLUNTARY`
   - `LOAN-PROFIT-DIST`
   - cuentas de cartera, intereses, caja, ingresos y egresos.
4. Conserva la asociación, configuración institucional, políticas de seguridad, planes de aportación y catálogo de multas.
5. Vuelve a cargar el escenario integral de **30 socios**.

> **Advertencia:** `npm run seed` borra datos transaccionales. No debe ejecutarse en producción sin respaldo y autorización.

### 2.1 Migración nueva

Se agregó la migración:

```text
1764400000000-PendingMemberStatus.ts
```

Agrega el valor `pending` al enum `core.member_status` para representar prospectos en revisión sin aprobación de ingreso. El flujo permite:

```text
pending → active
pending → warning
pending → suspended
pending → withdrawn
active  → pending   (revisión extraordinaria)
```

---

## 3. Credenciales de los roles operativos

El acceso administrativo usa **correo + contraseña**.

| Código | Rol | Nombre | Usuario | Contraseña |
|---|---|---|---|---|
| AS-001 | Presidente / Administrador General (`admin`) | Carlos Alberto Mendoza Vera | `admin@innovacionagro.ec` | `AdminAgro2026!` |
| AS-002 | Tesorero / Recaudador (`treasurer`) | María Fernanda Cedeño Zambrano | `tesoreria@innovacionagro.ec` | `TesoreriaAgro2026!` |
| AS-003 | Comité de Crédito (`credit_committee` + `credit_officer`) | José Antonio Paredes Molina | `credito@innovacionagro.ec` | `CreditoAgro2026!` |
| AS-004 | Auditor Contador / Junta de Vigilancia (`auditor_contador`) | Rosa Elena Benítez Salazar | `auditoria@innovacionagro.ec` | `AuditoriaAgro2026!` |

Los socios de prueba usan la contraseña común:

```text
SocioAgro2026!
```

Ejemplos:

| Código | Socio | Correo | Escenario clave |
|---|---|---|---|
| AS-005 | Luis Alberto Vera Cedeño | `luis.vera@innovacionagro.ec` | Crédito vigente, garante AS-007, fondo voluntario USD 400 + USD 15 de rendimiento, bloqueado por garantía |
| AS-006 | Carmen María Zambrano Rojas | `carmen.zambrano@innovacionagro.ec` | Crédito con 1 cuota vencida de 10 días; solicitud nueva con mora |
| AS-007 | Manuel de Jesús Paredes Macías | `manuel.paredes@innovacionagro.ec` | Garante de AS-005; su saldo también queda bloqueado |
| AS-009 | Jorge Washington Cedeño Vera | `jorge.cedeno@innovacionagro.ec` | Fondo voluntario USD 1.200; garantía liberada por crédito cancelado |
| AS-010 | Patricia Elena Molina Ruiz | `patricia.molina@innovacionagro.ec` | Solicitud de crédito rechazada; fondo voluntario USD 800 disponible |
| AS-013 | Gladys Marlene Vélez Andrade | `gladys.velez@innovacionagro.ec` | Garante del crédito en mora de AS-014; saldo parcialmente bloqueado |
| AS-014 | Wilmer Stalin Cedeño Mera | `wilmer.cedeno@innovacionagro.ec` | Crédito con 3 cuotas vencidas y 65 días de atraso |
| AS-015 | Sonia Elizabeth Vera Loor | `sonia.vera@innovacionagro.ec` | Solicitud de crédito elegible pendiente de aprobación |
| AS-020 | Kleber Antonio Sánchez Mendoza | `kleber.sanchez@innovacionagro.ec` | Crédito cancelado al 100%; garantías liberadas |
| AS-023 | Verónica Alexandra Mendoza Loor | `veronica.mendoza@innovacionagro.ec` | Prospecto `pending` sin cuentas SEPS |
| AS-026 | Juan Carlos Zambrano Solís | `juan.zambrano@innovacionagro.ec` | Socio suspendido por incumplimiento |
| AS-029 | Mercedes del Carmen Loor Espinoza | `mercedes.loor@innovacionagro.ec` | Socia retirada; certificados devueltos y cuentas cerradas |

---

## 4. Matriz de los 30 socios

### 4.1 Estados

| Estado | Cantidad | Códigos |
|---|---:|---|
| `active` | 22 | AS-001 a AS-022 |
| `pending` | 3 | AS-023, AS-024, AS-025 |
| `suspended` | 3 | AS-026, AS-027, AS-028 |
| `withdrawn` | 2 | AS-029, AS-030 |
| **Total** | **30** | — |

### 4.2 Detalle operativo

| Código | Socio | Estado | Certificados | Ahorro ordinario | Fondo voluntario | Crédito / garantía | Documentos |
|---|---|---|---|---|---|---|---|
| AS-001 | Carlos Mendoza | active | 6 meses | 3 meses | — | — | Cédula + solicitud |
| AS-002 | María F. Cedeño | active | 6 meses | 3 meses | — | — | Cédula + solicitud |
| AS-003 | José A. Paredes | active | 6 meses | 3 meses | — | — | Cédula + solicitud |
| AS-004 | Rosa E. Benítez | active | 6 meses | 3 meses | — | — | Cédula + solicitud |
| AS-005 | Luis Vera | active | 6 meses | 3 meses | USD 400 | Crédito vigente; garante AS-007 | Cédula + solicitud |
| AS-006 | Carmen Zambrano | active | 6 meses | 3 meses | — | Crédito en mora 10 días; garante AS-008 | Cédula + solicitud |
| AS-007 | Manuel Paredes | active | 6 meses | 3 meses | USD 150 | Garante de AS-005 | Cédula + solicitud |
| AS-008 | Ana Torres | active | 6 meses | 3 meses | — | Garante de AS-006 | Cédula + solicitud |
| AS-009 | Jorge Cedeño | active | 6 meses | 3 meses | USD 1.200 | Garantía liberada (crédito de AS-020 cancelado) | Cédula + solicitud |
| AS-010 | Patricia Molina | active | 5 meses | 2 meses | USD 800 | Solicitud rechazada | Cédula + solicitud |
| AS-011 | Martha Espinoza | active | 6 meses | 3 meses | USD 400 | Garante de AS-012 | Cédula + solicitud |
| AS-012 | Ramón Salinas | active | 6 meses | 3 meses | USD 800 | Crédito vigente; garante AS-011 | Cédula + solicitud |
| AS-013 | Gladys Vélez | active | 6 meses | 3 meses | USD 1.200 | Garante de AS-014 | Cédula + solicitud |
| AS-014 | Wilmer Cedeño | active | 6 meses | 3 meses | — | Crédito en mora 65 días; garante AS-013 | Cédula + solicitud |
| AS-015 | Sonia Vera | active | 6 meses | 3 meses | USD 150 | Solicitud elegible pendiente | Cédula + solicitud |
| AS-016 | Freddy Muñoz | active | 3 meses | 2 meses | USD 50 | Atraso de aporte actual | Cédula + solicitud |
| AS-017 | Narcisa Loor | active | 6 meses | 3 meses | USD 1.200 | Garante de la solicitud de AS-015 | Cédula + solicitud |
| AS-018 | Bolívar Macías | active | 3 meses | 2 meses + retiro parcial | USD 800 | Atraso de aporte actual | Cédula + solicitud |
| AS-019 | Johanna Rojas | active | 3 meses | 2 meses + retiro parcial | USD 400 | Atraso de aporte actual | Cédula + solicitud |
| AS-020 | Kleber Sánchez | active | 6 meses | 3 meses | USD 150 | Crédito cancelado al 100% | Cédula + solicitud |
| AS-021 | Miriam Cedeño | active | 1 mes | 1 mes | USD 50 | Ingreso reciente | Cédula + solicitud |
| AS-022 | Ángel Vera | active | 1 mes | 1 mes | USD 50 | Ingreso reciente | Cédula + solicitud |
| AS-023 | Verónica Mendoza | pending | — | — | — | Prospecto | Cédula + solicitud |
| AS-024 | Héctor Paredes | pending | — | — | — | Prospecto | Cédula + solicitud |
| AS-025 | Rosa Macías | pending | — | — | — | Prospecto | Cédula + solicitud |
| AS-026 | Juan Zambrano | suspended | 4 meses + atraso | 2 meses | — | Suspensión por incumplimiento | Cédula + solicitud |
| AS-027 | María A. Solís | suspended | 4 meses + atraso | 2 meses | — | Suspensión por mora | Cédula + solicitud |
| AS-028 | Segundo Murillo | suspended | 4 meses + atraso | 2 meses | — | Suspensión por falta de aportes | Cédula + solicitud |
| AS-029 | Mercedes Loor | withdrawn | 3 meses revertidos | 3 meses + liquidación | — | Retiro definitivo | Cédula + solicitud |
| AS-030 | Pedro Espinoza | withdrawn | 3 meses revertidos | 3 meses + liquidación | — | Retiro definitivo | Cédula + solicitud |

---

## 5. Matriz de combinaciones para probar reglas SEPS

### 5.1 Estados e historial

| Combinación | Socios | Qué probar |
|---|---|---|
| `EN_REVISION -> ACTIVO` | AS-001 a AS-022 | Historial con motivo, fecha, responsable y documentos del expediente |
| `PENDING` con documentos | AS-023, AS-024, AS-025 | Prospecto sin cuentas SEPS; aprobación pendiente y pago inicial de certificado |
| `ACTIVO -> SUSPENDIDO` | AS-026, AS-027, AS-028 | Motivo registrado, cuotas atrasadas y bloqueo de nuevas operaciones |
| `ACTIVO -> RETIRADO` | AS-029, AS-030 | Devolución de certificados, liquidación de ahorro y cierre de cuentas |
| Documentos | Los 30 | Cédula y solicitud de ingreso cargadas, descargables y auditadas |

### 5.2 Certificados de Aportación

| Combinación | Socios | Resultado esperado |
|---|---|---|
| Al día | AS-001 a AS-015, AS-017, AS-020 | Obligación del período pagada |
| Atraso de meses anteriores | AS-016, AS-018, AS-019, AS-026, AS-027, AS-028 | Obligación `overdue` con saldo pendiente |
| Aporte inicial reciente | AS-021, AS-022 | Un solo período pagado |
| Retiro de certificados | — | La API debe responder `422 CERTIFICATE_WITHDRAWAL_NOT_ALLOWED` |
| Devolución por retiro | AS-029, AS-030 | Aportaciones revertidas y cuentas cerradas |

### 5.3 Ahorro Ordinario

| Combinación | Socios | Resultado esperado |
|---|---|---|
| Ahorro constante | AS-005, AS-006, AS-007, AS-008, AS-009, AS-011, AS-012, AS-013, AS-014, AS-015, AS-017, AS-020 | Depósitos mensuales sin retiro |
| Retiro parcial | AS-016, AS-018, AS-019 | Retiro permitido por cierre anual de diciembre |
| Meses sin depósito | AS-016, AS-018, AS-019, AS-026, AS-027, AS-028 | No hay movimiento del período actual |
| Liquidación | AS-029, AS-030 | Saldo retirado y cuenta cerrada |

### 5.4 Fondo Voluntario y rendimientos

Quince socios participan con montos y fechas valor distintas:

| Monto | Socios | Fecha valor / meses de permanencia |
|---:|---|---|
| USD 50 | AS-016 Freddy, AS-021 Miriam, AS-022 Ángel | Noviembre 2026 |
| USD 150 | AS-007 Manuel, AS-015 Sonia, AS-020 Kleber | Septiembre / noviembre 2026 |
| USD 400 | AS-005 Luis, AS-011 Martha, AS-019 Johanna | Julio / octubre / noviembre 2026 |
| USD 800 | AS-010 Patricia, AS-012 Ramón, AS-018 Bolívar | Octubre / noviembre 2026 |
| USD 1.200 | AS-009 Jorge, AS-013 Gladys, AS-017 Narcisa | Septiembre / noviembre 2026 |

> La asignación exacta de montos por socio está en el seed (`VOLUNTARY_PLANS`). Hay 15 participantes y cinco valores de capital: 50, 150, 400, 800 y 1.200.

Escenarios de rendimientos:

1. **Lote ya acreditado:** período `2026-08` por USD 15,00, asignado a AS-005 porque fue el único socio con saldo voluntario en julio-agosto. AS-005 queda con USD 400 de capital + USD 15 de rendimiento.
2. **Período listo para simular:** `2026-11` con USD 600,00 de vista previa sobre los 15 socios. El cálculo usa saldo promedio diario ponderado.
3. **Período actual abierto:** `2026-12`. No se puede distribuir hasta su cierre; sirve para registrar movimientos con fecha valor.
4. **Bloqueo de garantía:** AS-005, AS-007, AS-011, AS-012, AS-013 tienen parte o todo su saldo bloqueado por créditos activos o por ser garantes.
5. **Disponible libre:** AS-009, AS-010, AS-015, AS-016, AS-017, AS-018, AS-019, AS-021 y AS-022 permiten probar retiro parcial o total.

### 5.5 Créditos, garantías y mora

| Crédito | Socio | Garante | Monto | Estado | Escenario |
|---|---|---|---:|---|---|
| CR-001 | AS-005 Luis | AS-007 Manuel | USD 1.200 | `active` | Primera cuota pagada, comprobante COM |
| CR-002 | AS-012 Ramón | AS-011 Martha | USD 800 | `active` | Primera cuota pagada, comprobante COM |
| CR-003 | AS-006 Carmen | AS-008 Ana | USD 800 | `overdue` | 1 cuota vencida hace 10 días |
| CR-004 | AS-014 Wilmer | AS-013 Gladys | USD 600 | `overdue` | 3 cuotas vencidas; atraso mayor de 65 días |
| CR-005 | AS-020 Kleber | AS-009 Jorge | USD 300 | `settled` | Pagado al 100%; garantía liberada |

Solicitudes:

| Solicitud | Socio | Estado | Resultado esperado |
|---|---|---|---|
| SOL-CR-006 | AS-015 Sonia | `evaluating` / elegible | Cumple antigüedad, aportes, ahorro y capacidad; lista para recomendación y aprobación |
| SOL-CR-007 | AS-006 Carmen | `evaluating` / no elegible | Tiene crédito en mora; debe rechazarse |
| SOL-CR-008 | AS-010 Patricia | `rejected` | Historial de rechazo del Comité |

Regla de garantía:

- El saldo del **deudor** se bloquea por el capital pendiente.
- El saldo del **garante solidario** también se bloquea mientras el crédito esté vigente o vencido.
- Al cancelar el crédito, la garantía se libera automáticamente. AS-020 y AS-009 lo demuestran.

### 5.6 Gobernanza

| Reunión | Estado | Contenido |
|---|---|---|
| Asamblea General Ordinaria · diciembre 2026 | `published` | Orden del día, quórum, convocatoria y enlace WhatsApp |
| Asamblea General Ordinaria · septiembre 2026 | `completed` | Acta cerrada, asistencia y acuerdos |

---

## 6. Flujo de trabajo por rol

### 6.1 Presidente / Administrador General (`admin`)

1. Ingresar con `admin@innovacionagro.ec`.
2. Revisar **Socios**: 30 registros, filtros por `pending`, `active`, `suspended` y `withdrawn`.
3. Abrir AS-023, AS-024 o AS-025 y verificar:
   - estado `Pendiente / En revisión`;
   - historial de estados;
   - documentos de cédula y solicitud.
4. Aprobar un prospecto cambiando su estado a `active`. Verificar que se inserta un nuevo evento en el historial con usuario y motivo.
5. Abrir AS-029 y AS-030 para revisar el historial de retiro, la liquidación y las cuentas cerradas.
6. Crear o actualizar políticas de crédito.
7. Programar reuniones y compartir convocatorias por WhatsApp.
8. Ejecutar la distribución de rendimientos cuando el período esté cerrado.

### 6.2 Tesorero / Recaudador (`treasurer`)

1. Ingresar con `tesoreria@innovacionagro.ec`.
2. En la ficha de AS-005 registrar una aportación al Fondo Voluntario o un depósito a Ahorro Ordinario.
3. Probar una transferencia sin referencia: el formulario debe exigir el número de comprobante bancario.
4. Confirmar el movimiento y verificar:
   - comprobante `COM-2026-...`;
   - asiento contable;
   - saldo actualizado;
   - botón **Enviar comprobante por WhatsApp**.
5. Intentar retirar de Certificados de Aportación: la API debe rechazar con `CERTIFICATE_WITHDRAWAL_NOT_ALLOWED`.
6. Intentar retirar el fondo voluntario de AS-005 o AS-007: debe estar bloqueado por garantía.
7. Cobrar una cuota del crédito CR-001 y verificar el comprobante.
8. Desembolsar un crédito aprobado por el Comité.

### 6.3 Comité de Crédito (`credit_committee` + `credit_officer`)

1. Ingresar con `credito@innovacionagro.ec`.
2. Abrir la solicitud de AS-015 Sonia:
   - revisar elegibilidad;
   - registrar recomendación favorable;
   - aprobar la solicitud.
3. Abrir la solicitud de AS-006 Carmen:
   - verificar la mora del crédito vigente;
   - registrar recomendación desfavorable;
   - rechazar la solicitud.
4. Abrir AS-010 Patricia y revisar la solicitud rechazada en el historial.
5. Confirmar que el Comité **no puede desembolsar ni cobrar**.

### 6.4 Auditor Contador / Junta de Vigilancia (`auditor_contador`)

1. Ingresar con `auditoria@innovacionagro.ec`.
2. Consultar:
   - padrón y fichas;
   - cuentas SEPS;
   - cartera, cronogramas y devengos;
   - comprobantes y libro mayor;
   - reuniones, actas, multas y auditoría.
3. Abrir el comprobante de rendimiento de AS-005 y el comprobante de pago de CR-001.
4. Verificar que los botones de acción no aparecen.
5. Intentar una mutación directa contra la API: debe responder `403 FORBIDDEN`.
6. Descargar reportes y exportaciones CSV.

### 6.5 Socio (`member`)

El Portal de Socios no fue modificado. Los usuarios de prueba existen para validar login y lectura de su propia ficha. La administración puede restablecer su acceso desde el Panel Administrativo y compartir credenciales por WhatsApp.

---

## 7. Guía rápida de pruebas

### 7.1 Retiro del Fondo Voluntario

1. Abrir **Fondo Voluntario y Rendimientos**.
2. Verificar el desglose: capital neto, rendimientos, saldo total, bloqueado y disponible.
3. Abrir AS-009 Jorge: fondo voluntario libre y garantía liberada.
4. Abrir **Registrar retiro** y probar:
   - **Retirar solo rendimientos**;
   - **Retirar todo el disponible**;
   - retiro por transferencia con referencia obligatoria.
5. Abrir AS-005 Luis: el disponible debe ser USD 0,00 por el crédito vigente.
6. Abrir AS-007 Manuel: también debe estar bloqueado por ser garante.

### 7.2 Comprobante y WhatsApp

1. Registrar un movimiento.
2. Abrir el comprobante `COM-2026-...`.
3. Descargar PNG.
4. Imprimir / Guardar PDF.
5. Copiar imagen para WhatsApp.
6. Enviar el mensaje ejecutivo y pegar la imagen con `Ctrl + V`.

### 7.3 Mora y recordatorios

1. Abrir CR-003 de AS-006: una cuota vencida de 10 días.
2. Abrir CR-004 de AS-014: tres cuotas vencidas, atraso mayor de 65 días.
3. Usar **Recordar cuota** y revisar el mensaje de WhatsApp con capital, interés, mora y total.

### 7.4 Documentos

1. Abrir la ficha de cualquier socio.
2. En **Documentos y comprobantes** verificar:
   - cédula y solicitud de ingreso;
   - fecha, tamaño y nombre del archivo;
   - botón **Descargar**;
   - listado de comprobantes y certificados generados.
3. Con un usuario `members.manage`, usar **Subir documento** para cargar un PDF o imagen menor a 700 KB.
4. Verificar que el nuevo documento aparece sin recargar la página y que se registra auditoría.

### 7.5 Gobernanza

1. Abrir **Directiva**.
2. Revisar la asamblea programada y compartir la convocatoria por WhatsApp.
3. Abrir la asamblea pasada y verificar acta, asistencia y acuerdos.

---

## 8. Verificación ejecutada

**Estado de ejecución:** el escenario, la migración y el seed están implementados y la carga se completó sobre `app_dev`. Por los cortes intermitentes del túnel, la última ejecución se reanudó con `SEED_RESUME=1`; el seed completo puede reproducirse desde cero con `npm run seed` cuando el túnel esté estable.

| Comprobación | Resultado verificado |
|---|---|
| Roles | 10 |
| Permisos | 28 |
| Usuarios | 30 |
| Socios | 30 |
| Activos | 22 |
| Pendientes | 3 |
| Suspendidos | 3 |
| Retirados | 2 |
| Eventos de historial de estados | 64 (incluye prueba real de cambio de estado AS-023) |
| Documentos del expediente | 60 (2 por socio) |
| Movimientos de ahorro | 227 |
| Comprobantes emitidos | 229 |
| Secuencia de comprobantes | 229 emitidos / 229 máximo / 229 únicos |
| Rendimientos acreditados | 1 lote `RD-2026-000001` (AS-005, USD 15,00) |
| Asignaciones de rendimiento | 1 |
| Período listo para simular | 2026-11, 15 socios |
| Créditos | 5 (`active`: 2, `overdue`: 2, `settled`: 1) |
| Solicitudes | 8 (2 pendientes/evaluando, 1 rechazada, 5 con crédito) |
| Asambleas | 2 |
| Actas cerradas | 1 |
| Libro mayor | Débitos = créditos = USD 49.737,65 |
| Bloqueo de garantía | Deudor AS-005 y garante AS-007 con disponible USD 0,00 |
| Saldo AS-005 | Capital voluntario USD 400 + rendimiento USD 15 = USD 415, bloqueado por crédito |
| Crédito cancelado | CR-005 de AS-020, saldo USD 0,00 y garantía liberada |
| Carga/descarga de documento | Prueba real: carga `201`, descarga `200`, contenido verificado, metadatos y archivo de prueba eliminados |
| Historial automático al cambiar estado | Prueba real AS-023: 1 evento inicial → 2 al aprobar → 3 al devolver a revisión; cada evento con motivo, usuario y fecha |
| Portal de Socios | Sin cambios |

### 8.1 Comandos ejecutados

```powershell
cd backend
npm run migration:run
npm run seed
npm run typecheck
npm run build

cd ..\asocia
npm run typecheck
npm run build
```

### 8.2 Resultado

```text
Migración 1764400000000-PendingMemberStatus  aplicada
Seed integral de 30 socios                    completado
Backend typecheck                             correcto
Backend build                                 correcto
Frontend typecheck                            correcto
Frontend build                                correcto
```

---

## 9. Mantenimiento

1. No ejecutar `npm run seed` en producción.
2. Antes de una presentación real, cambiar todas las contraseñas.
3. Mantener la separación de funciones:
   - Tesorería cobra y desembolsa.
   - Comité evalúa, recomienda y decide.
   - Auditoría solo lee.
4. Revisar mensualmente la secuencia `COM-2026-...` y el cuadre del libro mayor.
5. Para agregar un nuevo escenario, ampliar `SEED_USERS`, `CERTIFICATE_HISTORY`, `ORDINARY_HISTORY`, `VOLUNTARY_PLANS` y `MEMBER_STATUS_SCENARIOS` en `backend/src/scripts/seed.ts`.
6. Para reiniciar el escenario:

```powershell
cd backend
npm run seed
```

---

## 10. Archivos relacionados

- `backend/src/scripts/seed.ts` — limpieza y carga del escenario de 30 socios.
- `backend/src/migrations/1764400000000-PendingMemberStatus.ts` — estado `pending`.
- `backend/src/modules/members/members.service.ts` — historial de estados y documentos.
- `backend/src/modules/members/members.routes.ts` — rutas de carga y descarga de documentos.
- `backend/src/modules/finance/ledger.service.ts` — bloqueo de deudor y garante.
- `asocia/src/features/members/MemberDetailPage.tsx` — expediente y comprobantes en la ficha.
- `asocia/src/features/members/MemberDocumentDialog.tsx` — carga de documentos.
- `asocia/docs/04_MIGRACION_Y_VERIFICACION_SEPS.md`
- `asocia/docs/05_CUENTAS_SEPS_Y_FONDO_VOLUNTARIO.md`
- `asocia/docs/06_INTEGRACION_WHATSAPP_ADMIN.md`
