import type { MemberDetail } from '@/features/members/api'

const LOGO_SRC = '/assets/logo-agro.jpeg'
const DEFAULT_PLACE = 'Vinces'
const EMPTY_VALUE = '\u00A0'

type Value = string | null | undefined

function clean(value: Value): string {
  return value?.trim() ?? ''
}

function displayValue(value: Value): string {
  return clean(value) || EMPTY_VALUE
}

function currentDateParts(now = new Date()) {
  const day = String(now.getDate()).padStart(2, '0')
  const month = new Intl.DateTimeFormat('es-EC', { month: 'long' })
    .format(now)
    .toLowerCase()
  const year = String(now.getFullYear())
  return { day, month, year }
}

function LetterField({
  value,
  className,
  label,
}: {
  value: Value
  className: string
  label: string
}) {
  return (
    <span className={`field ${className}`} aria-label={label}>
      <span className="print-value">{displayValue(value)}</span>
    </span>
  )
}

export function MemberBeneficiaryRequestSheet({
  data,
  place = DEFAULT_PLACE,
}: {
  data: MemberDetail
  place?: string
}) {
  const { day, month, year } = currentDateParts()

  const beneficiary = data.beneficiary
  const socioName =
    clean(data.person.name) ||
    [data.person.givenNames, data.person.familyNames].filter(Boolean).join(' ')
  const socioIdentity =
    data.person.identityNumber ??
    (data.person.identityLast4 ? `••••${data.person.identityLast4}` : null)
  const socioPhone =
    data.contacts.find((contact) => contact.kind === 'phone' || contact.kind === 'mobile')
      ?.value ?? null

  return (
    <article
      className="solicitud-beneficiario"
      data-print-sheet="member-beneficiary-request"
      aria-label="Solicitud de Registro de Beneficiario - Caja de Ahorro Innovación del Agro"
    >
      {/* Esquinas corporativas diagonales de la Ficha de Inscripción */}
      <svg
        className="ficha-oficial__corner ficha-oficial__corner--tl"
        viewBox="0 0 104 104"
        aria-hidden="true"
      >
        <polygon points="0,0 104,0 0,104" fill="#D97A2B" />
        <polygon points="0,0 68,0 0,68" fill="#7B8E32" />
      </svg>
      <svg
        className="ficha-oficial__corner ficha-oficial__corner--tr"
        viewBox="0 0 64 64"
        aria-hidden="true"
      >
        <polygon points="64,0 64,64 0,0" fill="#D97A2B" />
        <polygon points="64,0 64,42 22,0" fill="#7B8E32" />
      </svg>
      <svg
        className="ficha-oficial__corner ficha-oficial__corner--bl"
        viewBox="0 0 64 64"
        aria-hidden="true"
      >
        <polygon points="0,64 0,0 64,64" fill="#D97A2B" />
        <polygon points="0,64 0,22 42,64" fill="#7B8E32" />
      </svg>
      <svg
        className="ficha-oficial__corner ficha-oficial__corner--br"
        viewBox="0 0 104 104"
        aria-hidden="true"
      >
        <polygon points="104,104 0,104 104,0" fill="#D97A2B" />
        <polygon points="104,104 36,104 104,36" fill="#7B8E32" />
      </svg>

      <div className="solicitud-beneficiario__content">
      <header className="header">
        <h1>
          SOLICITUD DE REGISTRO DE BENEFICIARIO DE LA
          <br />
          CAJA DE AHORRO INNOVACIÓN DEL AGRO
        </h1>
        <img
          className="logo"
          alt="Caja de Ahorro Innovación del Agro"
          src={LOGO_SRC}
        />
      </header>

      <div className="date">
        <span>Lugar y fecha:</span>
        <div className="datepart place">
          <span className="field" aria-label="Lugar">
            <span className="print-value">{displayValue(place)}</span>
          </span>
        </div>
        <div className="datepart day">
          <span className="field" aria-label="Día">
            <span className="print-value">{day}</span>
          </span>
          <small>(día)</small>
        </div>
        <div className="datepart month">
          <span className="field" aria-label="Mes">
            <span className="print-value">{month}</span>
          </span>
          <small>(mes)</small>
        </div>
        <div className="datepart year">
          <span className="field" aria-label="Año">
            <span className="print-value">{year}</span>
          </span>
          <small>(año)</small>
        </div>
      </div>

      <section className="address">
        <p>Sr. Ing.</p>
        <p>Teobaldo Yépez Burgos</p>
        <p>
          <strong>Representante de la Caja de Ahorro Innovación del Agro</strong>
        </p>
        <p>En su despacho. –</p>
      </section>

      <p className="salute">De mis consideraciones:</p>

      <section className="letter">
        <p>
          Yo,{' '}
          <LetterField
            className="w-name"
            label="Nombres y apellidos del socio"
            value={socioName}
          />
          , con cédula de ciudadanía N.º{' '}
          <LetterField
            className="w-id"
            label="Cédula del socio"
            value={socioIdentity}
          />
          , en calidad de socio activo de la Caja de Ahorro Innovación del Agro, con
          número de representación N.º{' '}
          <LetterField
            className="w-code"
            label="Código de socio"
            value={data.member.memberCode}
          />
          , solicito a usted se autorice a quien corresponda realizar el registro como
          beneficiario a{' '}
          <LetterField
            className="w-benef"
            label="Nombres y apellidos del beneficiario"
            value={beneficiary?.fullName}
          />
          , con cédula de ciudadanía N.º{' '}
          <LetterField
            className="w-id"
            label="Cédula del beneficiario"
            value={beneficiary?.identityNumber}
          />
          , parentesco{' '}
          <LetterField
            className="w-relation"
            label="Parentesco"
            value={beneficiary?.relationship}
          />
          , N.º de teléfono{' '}
          <LetterField
            className="w-phone"
            label="Teléfono del beneficiario"
            value={beneficiary?.phone}
          />
          .
        </p>
      </section>

      <p className="closing">
        En espera de que a lo solicitado usted le brindará favorable acogida, seguro de
        contar con su respuesta, me suscribo.
      </p>

      <p className="regards">Atentamente,</p>

      <section className="signature" aria-label="Firma y datos del socio">
        <span className="sign-label">Firma:</span>
        <span className="signature-line" aria-label="Espacio para firma manuscrita" />

        <span className="sign-label">Nombre y apellido:</span>
        <span className="field">
          <span className="print-value">{displayValue(socioName)}</span>
        </span>

        <span className="sign-label">N.º de cédula:</span>
        <span className="field">
          <span className="print-value">{displayValue(socioIdentity)}</span>
        </span>

        <span className="sign-label">Código de socio:</span>
        <span className="field">
          <span className="print-value">{displayValue(data.member.memberCode)}</span>
        </span>

        <span className="sign-label">N.º de teléfono:</span>
        <span className="field">
          <span className="print-value">{displayValue(socioPhone)}</span>
        </span>
      </section>
      </div>
    </article>
  )
}
