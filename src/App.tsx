import { useEffect, useRef, useState } from 'react'
import './App.css'
import { buildResultsUrl, buildSampleUrl } from './redirect'
import { parseRiotId } from './parseRiotId'
import previewUrl from './assets/preview.webp'

// Three.js loads after the page, so search works right away; no WebGL falls back to the screenshot.
function RiftHero() {
  const ref = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cleanup: (() => void) | undefined
    let cancelled = false
    import('./riftScene')
      .then(({ mountRiftScene }) => {
        if (!cancelled && ref.current) cleanup = mountRiftScene(ref.current)
      })
      .catch(() => setFailed(true))
    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [])

  if (failed) {
    return <img src={previewUrl} width={1736} height={1513} alt="Results page with sample data: death heatmap, match history and stats" />
  }
  return <div ref={ref} className="rift-scene" />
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

      <section className="preview">
        <RiftHero />
        <p className="preview-caption">Sample data. The taller the column, the more deaths in that spot.</p>
      </section>

      <section className="how-it-works">
        <h2>How it works</h2>
        <div className="steps-row">
          <div className="step">
            <p className="step-number">1</p>
            <p>Enter your Riot ID</p>
          </div>
          <div className="step">
            <p className="step-number">2</p>
            <p>We pull your recent Summoner's Rift games</p>
          </div>
          <div className="step">
            <p className="step-number">3</p>
            <p>See your death hotspots, filter by game or phase, and find who kills you most</p>
          </div>
        </div>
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