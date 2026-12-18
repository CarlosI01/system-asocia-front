import type { MemberDetail } from '@/features/members/api'
import { dateOnly } from '@/lib/format'

const LOGO_SRC = '/assets/logo-agro.jpeg'
const EMPTY_VALUE = '\u00A0'

type FichaValue = string | null | undefined

function clean(value: FichaValue): string {
  return value?.trim() ?? ''
}

function FichaCheckMark() {
  return (
    <svg
      viewBox="0 0 12 12"
      width="10"
      height="10"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.1 6.4 4.8 9l5-5.7" />
    </svg>
  )
}

function FichaField({
  label,
  value,
  span,
  wrap = false,
}: {
  label: string
  value: FichaValue
  span: 3 | 4 | 5 | 6 | 7 | 8 | 12
  wrap?: boolean
}) {
  const display = clean(value)
  return (
    <div className={`ficha-oficial__field ficha-oficial__field--${span}`}>
      <span className="ficha-oficial__label">{label}</span>
      <span
        className={`ficha-oficial__value${wrap ? ' ficha-oficial__value--wrap' : ''}${
          display ? '' : ' is-empty'
        }`}
        title={display || undefined}
      >
        {display || EMPTY_VALUE}
      </span>
    </div>
  )
}

function FichaAnswerOption({ checked, label }: { checked: boolean; label: string }) {
  return (
    <span className="ficha-oficial__option">
      <span
        className={`ficha-oficial__checkbox${checked ? ' is-checked' : ''}`}
        data-checked={checked ? 'true' : 'false'}
        aria-hidden="true"
      >
        {checked ? <FichaCheckMark /> : null}
      </span>
      <span className="ficha-oficial__option-label">{label}</span>
    </span>
  )
}

function FichaAuthorization({ checked, text }: { checked: boolean; text: string }) {
  return (
    <div className="ficha-oficial__authorization">
      <span
        className={`ficha-oficial__checkbox ficha-oficial__checkbox--auth${
          checked ? ' is-checked' : ''
        }`}
        data-checked={checked ? 'true' : 'false'}
        aria-hidden="true"
      >
        {checked ? <FichaCheckMark /> : null}
      </span>
      <p className="ficha-oficial__authorization-text">{text}</p>
    </div>
  )
}

export function MemberRegistrationFicha({
  data,
  authorizationText,
  termsText,
}: {
  data: MemberDetail
  authorizationText: string
  termsText: string
}) {
  const phone =
    data.contacts.find((contact) => contact.kind === 'phone' || contact.kind === 'mobile')
      ?.value ?? null
  const email = data.contacts.find((contact) => contact.kind === 'email')?.value ?? null
  const address =
    data.person.addressLine ??
    data.contacts.find((contact) => contact.kind === 'address')?.value ??
    null
  const identityNumber =
    data.person.identityNumber ??
    (data.person.identityLast4 ? `••••${data.person.identityLast4}` : null)
  const representative = data.member.representedBy
  const representativeName = representative?.name ?? null
  const representativeIdentity = representative
    ? representative.identityNumber ??
      (representative.identityLast4 ? `••••${representative.identityLast4}` : null)
    : null
  const joinedOn = data.member.joinedOn ? dateOnly(data.member.joinedOn) : ''
  const isSocio15 = data.member.isSocio15Septiembre === true
  const isNotSocio15 = data.member.isSocio15Septiembre === false

  return (
    <article
      className="ficha-oficial"
      data-print-sheet="member-registration-ficha"
      aria-label="Ficha de Inscripción - Ahorro Innovación del Agro"
    >
      {/* Esquinas corporativas diagonales */}
      <svg
        className="ficha-oficial__corner ficha-oficial__corner--tl"
        viewBox="0 0 104 104"
        aria-hidden="true"
      >
        <polygon points="0,0 104,0 0,104" fill="#7B8E32" />
        <polygon points="0,0 68,0 0,68" fill="#D97A2B" />
      </svg>
      <svg
        className="ficha-oficial__corner ficha-oficial__corner--tr"
        viewBox="0 0 64 64"
        aria-hidden="true"
      >
        <polygon points="64,0 64,64 0,0" fill="#7B8E32" />
        <polygon points="64,0 64,42 22,0" fill="#D97A2B" />
      </svg>
      <svg
        className="ficha-oficial__corner ficha-oficial__corner--bl"
        viewBox="0 0 64 64"
        aria-hidden="true"
      >
        <polygon points="0,64 0,0 64,64" fill="#7B8E32" />
        <polygon points="0,64 0,22 42,64" fill="#D97A2B" />
      </svg>
      <svg
        className="ficha-oficial__corner ficha-oficial__corner--br"
        viewBox="0 0 104 104"
        aria-hidden="true"
      >
        <polygon points="104,104 0,104 104,0" fill="#7B8E32" />
        <polygon points="104,104 36,104 104,36" fill="#D97A2B" />
      </svg>

      <div className="ficha-oficial__content">
        <header className="ficha-oficial__header">
          <div className="ficha-oficial__brand">
            <img
              className="ficha-oficial__logo"
              src={LOGO_SRC}
              alt="Ahorro Innovación del Agro"
            />
          </div>
          <div className="ficha-oficial__title-block">
            <p className="ficha-oficial__eyebrow">CAJA DE AHORRO</p>
            <h1 className="ficha-oficial__title">FICHA DE INSCRIPCIÓN</h1>
            <p className="ficha-oficial__subtitle">Innovación del Agro</p>
          </div>
          <div className="ficha-oficial__meta">
            <span className="ficha-oficial__meta-label">Código de socio</span>
            <strong className="ficha-oficial__meta-value">{data.member.memberCode}</strong>
          </div>
        </header>

        <div className="ficha-oficial__body">
          <section className="ficha-oficial__section">
            <div className="ficha-oficial__section-head">
              <span className="ficha-oficial__section-number">1</span>
              <h2 className="ficha-oficial__section-title">DATOS PERSONALES</h2>
            </div>
            <div className="ficha-oficial__grid">
              <FichaField label="Nombres" value={data.person.givenNames} span={6} />
              <FichaField label="Apellidos" value={data.person.familyNames} span={6} />
              <FichaField
                label="Fecha de nacimiento"
                value={data.person.birthDate ? dateOnly(data.person.birthDate) : null}
                span={4}
              />
              <FichaField
                label="Lugar de nacimiento"
                value={data.person.birthPlace}
                span={5}
              />
              <FichaField label="Nacionalidad" value={data.person.nationality} span={3} />
              <FichaField label="No. Cédula" value={identityNumber} span={4} />
              <FichaField
                label="Actividad laboral que desempeña"
                value={data.person.occupation}
                span={8}
              />
              <FichaField label="Dirección" value={address} span={12} />
              <FichaField label="Ciudad" value={data.person.city} span={4} />
              <FichaField label="Provincia" value={data.person.province} span={4} />
              <FichaField label="Teléfono" value={phone} span={4} />
              <FichaField label="Email" value={email} span={12} />
            </div>
          </section>

          <section className="ficha-oficial__section">
            <div className="ficha-oficial__section-head">
              <span className="ficha-oficial__section-number">2</span>
              <h2 className="ficha-oficial__section-title">INFORMACIÓN COMPLEMENTARIA</h2>
            </div>
            <div className="ficha-oficial__question">
              <span className="ficha-oficial__question-text">
                ¿Es socio de la Asociación 15 de Septiembre?
              </span>
              <div className="ficha-oficial__options">
                <FichaAnswerOption checked={isSocio15} label="Sí" />
                <FichaAnswerOption checked={isNotSocio15} label="No" />
              </div>
            </div>
            <div className="ficha-oficial__grid ficha-oficial__grid--representative">
              <FichaField
                label="Nombres y Apellidos del socio que lo(a) representa"
                value={representativeName}
                span={7}
              />
              <FichaField
                label="No. Cédula del socio que lo(a) representa"
                value={representativeIdentity}
                span={5}
              />
              <div className="ficha-oficial__field ficha-oficial__field--12">
                <div className="ficha-oficial__representative-signature">
                  <div className="ficha-oficial__signature-line" aria-hidden="true" />
                  <span className="ficha-oficial__signature-caption">
                    Firma del socio que lo(a) representa
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="ficha-oficial__section">
            <div className="ficha-oficial__section-head">
              <span className="ficha-oficial__section-number">3</span>
              <h2 className="ficha-oficial__section-title">AUTORIZACIONES</h2>
            </div>
            <div className="ficha-oficial__authorizations">
              <FichaAuthorization
                checked={data.member.authorizationAccepted}
                text={authorizationText}
              />
              <FichaAuthorization checked={data.member.termsAccepted} text={termsText} />
            </div>
          </section>
        </div>

        <footer className="ficha-oficial__footer">
          <div className="ficha-oficial__footer-date">
            <span className="ficha-oficial__label">Fecha de Inscripción</span>
            <span className="ficha-oficial__date">{joinedOn || EMPTY_VALUE}</span>
          </div>
          <div className="ficha-oficial__footer-signature">
            <div className="ficha-oficial__signature-line" aria-hidden="true" />
            <span className="ficha-oficial__signature-caption">Firma</span>
            {clean(data.person.name) ? (
              <span className="ficha-oficial__signature-name">{data.person.name}</span>
            ) : null}
          </div>
        </footer>
      </div>
    </article>
  )
}
