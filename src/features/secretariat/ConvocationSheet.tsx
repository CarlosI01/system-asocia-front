import {
  FIXED_ATTENDANCE_NOTE,
  normalizeConvocationAgenda,
} from '@/features/secretariat/convocatoriaDefaults'

const LOGO_SRC = '/assets/logo-agro.jpeg'
const INSTITUTION = 'CAJA DE AHORRO INNOVACIÓN DEL AGRO'

export type ConvocationSheetData = {
  type: string
  nature?: string | null
  fecha: string
  hora: string
  place?: string | null
  address?: string | null
  reference?: string | null
  agendaItems: string[]
  attendanceNote?: string | null
  issuedCity?: string | null
  issuedDate?: string | null
  signerName?: string | null
  signerRole?: string | null
  hasSecondSigner?: boolean
  secondSignerName?: string | null
  secondSignerRole?: string | null
}

function clean(value: string | null | undefined): string {
  return value?.trim() ?? ''
}

function dateText(value: string | null | undefined, weekday = false): string {
  const raw = clean(value)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return '________________'

  const [year, month, day] = raw.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (Number.isNaN(date.getTime())) return raw

  return new Intl.DateTimeFormat('es-EC', {
    ...(weekday ? { weekday: 'long' } : {}),
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

function timeText(value: string | null | undefined): string {
  const raw = clean(value)
  if (!/^\d{2}:\d{2}/.test(raw)) return '____h____'
  return raw.slice(0, 5).replace(':', 'h')
}

function buildLocation(data: ConvocationSheetData): string {
  const place = clean(data.place) || '________________'
  const address = clean(data.address)
  const reference = clean(data.reference)
  let location = place
  if (address) location += `, ubicada en ${address}`
  if (reference) location += ` (${reference})`
  return location
}

export function ConvocationSheet({ data }: { data: ConvocationSheetData }) {
  const typeLabel = clean(data.type) || 'Ordinaria'
  const nature = clean(data.nature)
  const agendaItems = normalizeConvocationAgenda(data.agendaItems, data.fecha)
  const note = FIXED_ATTENDANCE_NOTE
  const issuedCity = clean(data.issuedCity)
  const issuedDate = dateText(data.issuedDate)
  const issuedLine = [issuedCity, issuedDate].filter(Boolean).join(', ')
  const signerName = clean(data.signerName)
  const signerRole = clean(data.signerRole)
  const hasSecondSigner = Boolean(data.hasSecondSigner)
  const secondSignerName = clean(data.secondSignerName)
  const secondSignerRole = clean(data.secondSignerRole)

  const intro =
    `Se convoca a Asamblea General ${typeLabel}` +
    `${nature ? `, con carácter ${nature}` : ''}, a los socios de la Caja de Ahorro ` +
    `Innovación del Agro, a realizarse el día ${dateText(data.fecha, true)}, a las ` +
    `${timeText(data.hora)}, en las instalaciones de ${buildLocation(data)}, para tratar ` +
    `el siguiente orden del día:`

  return (
    <article
      className="convocatoria-oficial"
      data-print-sheet="secretariat-convocation"
      aria-label="Convocatoria - Caja de Ahorro Innovación del Agro"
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

      <div className="convocatoria-oficial__content">
        <header className="convocatoria-oficial__header">
          <div className="convocatoria-oficial__heading">
            <p className="convocatoria-oficial__eyebrow">{INSTITUTION}</p>
            <h1 className="convocatoria-oficial__title">CONVOCATORIA</h1>
          </div>
          <img
            className="convocatoria-oficial__logo"
            src={LOGO_SRC}
            alt="Caja de Ahorro Innovación del Agro"
          />
        </header>

        <p className="convocatoria-oficial__intro">{intro}</p>

        <ol className="convocatoria-oficial__agenda">
          {agendaItems.map((item, index) => (
            <li key={`${index}-${item.slice(0, 24)}`}>
              <span className="convocatoria-oficial__agenda-number">{index + 1}.-</span>
              <span className="convocatoria-oficial__agenda-text">{item}</span>
            </li>
          ))}
        </ol>

        <div className="convocatoria-oficial__note-block">
          <p className="convocatoria-oficial__note-title">Nota:</p>
          <p className="convocatoria-oficial__note">{note}</p>
        </div>

        {issuedLine ? <p className="convocatoria-oficial__issued">{issuedLine}</p> : null}

        <p className="convocatoria-oficial__regards">Atentamente,</p>

        <div
          className={`convocatoria-oficial__signatures${
            hasSecondSigner ? ' convocatoria-oficial__signatures--double' : ''
          }`}
        >
          <div className="convocatoria-oficial__signature">
            <div className="convocatoria-oficial__signature-line" aria-hidden="true" />
            <p className="convocatoria-oficial__signature-name">
              {signerName || '\u00A0'}
            </p>
            <p className="convocatoria-oficial__signature-role">
              {signerRole || '\u00A0'}
            </p>
          </div>
          {hasSecondSigner ? (
            <div className="convocatoria-oficial__signature">
              <div className="convocatoria-oficial__signature-line" aria-hidden="true" />
              <p className="convocatoria-oficial__signature-name">
                {secondSignerName || '\u00A0'}
              </p>
              <p className="convocatoria-oficial__signature-role">
                {secondSignerRole || '\u00A0'}
              </p>
            </div>
          ) : null}
        </div>

        <p className="convocatoria-oficial__institution">{INSTITUTION}</p>
      </div>
    </article>
  )
}
