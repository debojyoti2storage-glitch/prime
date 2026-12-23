import { isSampleData, project } from '../data'

function ReraNumber() {
  return <>{project.rera.number ?? <span className="blank">not yet provided</span>}</>
}

function ReraLink() {
  const { website } = project.rera
  return (
    <a href={website} target="_blank" rel="noreferrer">
      {website.replace(/^https?:\/\//, '')}
    </a>
  )
}

function Disclaimer() {
  return (
    <p>
      Artist&rsquo;s impression; furniture not included.
      {isSampleData
        ? ' Prices and carpet areas are sample data; please confirm availability with us.'
        : ' Prices, areas and availability can change; please confirm them with us.'} Developer: {project.developer.name}.
    </p>
  )
}

/**
 * RERA line and disclaimers.
 * 'page' = normal footer, 'bar' = strip over the 3D view, 'fold' = one line that opens (phones).
 */
export function LegalNote({ compact = 'page' }: { compact?: 'page' | 'bar' | 'fold' }) {
  if (compact === 'fold') {
    return (
      <footer className="legal legal--compact legal--fold">
        <details>
          <summary>
            WBRERA no.: <ReraNumber />
            <span className="legal__note"> · Artist&rsquo;s impression</span>
          </summary>
          <p>
            State regulator: <ReraLink />
          </p>
          <Disclaimer />
        </details>
      </footer>
    )
  }
  return (
    <footer className={`legal${compact === 'bar' ? ' legal--compact' : ''}`}>
      <p>
        <strong>WBRERA registration:</strong> <ReraNumber /> · <ReraLink />
      </p>
      <Disclaimer />
    </footer>
  )
}
