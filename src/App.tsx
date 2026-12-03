import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'
import { buildResultsUrl, buildSampleUrl } from './redirect'
import { parseRiotId } from './parseRiotId'
import previewUrl from './assets/preview.webp'
import type { Project } from './riftScene'

// Facts about the sample player (the results site's sample.json, same deaths as sampleDeaths.ts); update together.
// `at` is the column a line points to, on the same unit board as gameToPlane.
type Callout = { side: 'left' | 'right'; big: string; text: string; at?: [number, number] }
const CALLOUTS: Callout[] = [
  // Anchored cards sit on the side their column starts on, so the lines don't cross.
  { side: 'left', big: 'Zed', text: 'killed them 10 times, 3 in the top-side river', at: [-0.141, -0.132] },
  { side: 'left', big: '19 of 51', text: 'deaths came before 14:00' },
  { side: 'right', big: '27%', text: 'of deaths (14 of 51) were in the river', at: [0.154, 0.165] },
  { side: 'right', big: 'Drag', text: 'to turn the Rift. Taller columns mean more deaths in that spot.' },
]

function CalloutCard({ callout, cardRef }: { callout: Callout; cardRef: (el: HTMLDivElement | null) => void }) {
  return (
    <div ref={cardRef} className={`callout${callout.at ? ' anchored' : ''}`}>
      <p className="callout-big">{callout.big}</p>
      <p className="callout-text">{callout.text}</p>
    </div>
  )
}

// Three.js loads after the page, so search works right away; no WebGL falls back to the screenshot.
function RiftHero({ onFrame }: { onFrame: (project: Project) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cleanup: (() => void) | undefined
    let cancelled = false
    import('./riftScene')
      .then(({ mountRiftScene }) => {
        if (!cancelled && ref.current) cleanup = mountRiftScene(ref.current, onFrame)
      })
      .catch(() => setFailed(true))
    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [onFrame])

  if (failed) {
    return <img src={previewUrl} width={1736} height={1513} alt="Results page with sample data: death heatmap, match history and stats" />
  }
  return <div ref={ref} className="rift-scene" />
}

// Callouts flank the map; lines run from the anchored ones to their columns and follow them as the board turns.
function RiftPreview() {
  const sectionRef = useRef<HTMLElement>(null)
  const cards = useRef<(HTMLDivElement | null)[]>([])
  const lines = useRef<(SVGGElement | null)[]>([])

  const onFrame = useCallback((project: Project) => {
    const box = sectionRef.current?.getBoundingClientRect()
    if (!box) return
    CALLOUTS.forEach((c, i) => {
      const card = cards.current[i]?.getBoundingClientRect()
      const g = lines.current[i]
      if (!c.at || !card || !g) return
      const [px, py] = project(...c.at)
      const x1 = (c.side === 'left' ? card.right : card.left) - box.left
      const y1 = card.top + card.height / 2 - box.top
      const [line, dot] = g.children
      line.setAttribute('x1', String(x1))
      line.setAttribute('y1', String(y1))
      line.setAttribute('x2', String(px - box.left))
      line.setAttribute('y2', String(py - box.top))
      dot.setAttribute('cx', String(px - box.left))
      dot.setAttribute('cy', String(py - box.top))
      g.removeAttribute('visibility')
    })
  }, [])

  const column = (side: Callout['side']) => (
    <div className={`callouts ${side}`}>
      {CALLOUTS.map((c, i) => c.side === side && (
        <CalloutCard key={i} callout={c} cardRef={el => { cards.current[i] = el }} />
      ))}
    </div>
  )

  return (
    <section ref={sectionRef} className="preview">
      {column('left')}
      <div className="preview-map">
        <RiftHero onFrame={onFrame} />
      </div>
      {column('right')}
      <svg className="callout-lines" aria-hidden="true">
        {CALLOUTS.map((c, i) => c.at && (
          <g key={i} ref={el => { lines.current[i] = el }} visibility="hidden">
            <line />
            <circle r="6" />
          </g>
        ))}
      </svg>
      <p className="preview-caption">Sample data from a made-up player.</p>
    </section>
  )
}

function App() {
  const [riotId, setRiotId] = useState('')
  const [region, setRegion] = useState('na1')
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = parseRiotId(riotId)
    if (!parsed.ok) {
      setError(parsed.error)
      inputRef.current?.focus()
      return
    }
    setError('')
    const { gameName, tagLine } = parsed

    window.location.href = buildResultsUrl(
      import.meta.env.VITE_RESULTS_URL,
      gameName,
      tagLine,
      region,
    )
  }

  return (
    <>
      <main>
      <section className="hero">
        <h1>LoL Death Map</h1>
        <p>See exactly where you keep dying on Summoner's Rift.</p>

        <form className="search-wrap" onSubmit={handleSubmit}>
  <div className="search-bar">
    <select aria-label="Region" value={region} onChange={(e) => setRegion(e.target.value)}>
      <option value="na1">NA</option>
      <option value="euw1">EUW</option>
      <option value="eun1">EUNE</option>
      <option value="kr">KR</option>
      <option value="jp1">JP</option>
      <option value="br1">BR</option>
      <option value="la1">LAN</option>
      <option value="la2">LAS</option>
      <option value="oc1">OCE</option>
      <option value="tr1">TR</option>
      <option value="ru">RU</option>
    </select>
    <input
      ref={inputRef}
      aria-label="Riot ID"
      type="text"
      autoComplete="off"
      autoCapitalize="none"
      spellCheck={false}
      placeholder="Name#TAG"
      value={riotId}
      onChange={(e) => {
        setRiotId(e.target.value)
        setError("")
      }}
      aria-invalid={!!error}
      {...(error ? { "aria-describedby": "riot-id-error" } : {})}
    />
    <button
      type="submit"
      aria-label="Search"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    </button>
  </div>
  {error && <p id="riot-id-error" className="search-error" role="alert">{error}</p>}
</form>
        <a className="sample-link" href={buildSampleUrl(import.meta.env.VITE_RESULTS_URL)}>
          No Riot ID? Try sample data
        </a>
      </section>

      <RiftPreview />

      <section className="how-it-works" aria-labelledby="how-title">
        <h2 id="how-title">How it works</h2>
        <ol className="steps">
          <li>
            <h3>Enter your Riot ID</h3>
            <p>Pick your region and type Name#TAG, or try the sample.</p>
          </li>
          <li>
            <h3>We read your games</h3>
            <p>Every death's spot and time comes from Riot's match timelines, 10 games at a time.</p>
          </li>
          <li>
            <h3>See where you die</h3>
            <p>Turn the Rift in 3D, flatten it to a heatmap, then filter by game or by early, mid and late.</p>
          </li>
        </ol>
      </section>

      </main>
      <footer className="site-footer">
        <p>
          LoL Death Map isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
        </p>
      </footer>
    </>
  )
}

export default App