import { useEffect, useRef, useState } from 'react'
import { links } from './data'
import { lightDevice } from './performance'

const studies = {
  prism: [
    'An agent re-reading a repository spends tokens before it edits a single line.',
    'I built a local index of files, symbols and call sites that stays up to date as code changes.',
    'On a 305-file Django and React project, the context shrank from 356,657 to 28,202 tokens. The index pays off on larger repositories.',
    '92% fewer tokens',
  ],
  spectra: [
    'Separate code reviews can report the same issue several times.',
    'I run six specialist agents in parallel, then group duplicate findings and score them by severity.',
    'Reviewers get a single prioritised report in Markdown or PDF, with the evidence for each issue.',
    '6 agents, 1 report',
  ],
  arogya: [
    'Prescriptions, dispensing records and disease forecasts live in separate workflows.',
    'I connected a Django API to Next.js and Flutter clients and a pipeline of four forecasting models.',
    'Care teams can follow a prescription through dispensing and see disease trends by district.',
    '101 API endpoints',
  ],
  sahaay: [
    'Someone reporting an incident may have time to speak but little time to type.',
    'I paired voice and map input on Android with a follow-up question when essential information is missing.',
    'Operators receive one report with the location, description and supporting evidence in a shared console.',
    'Voice and text input',
  ],
}

function ReviewFlow() {
  return (
    <svg
      viewBox="0 0 600 340"
      className="review-flow"
      role="img"
      aria-label="Spectra workflow. Six specialist agents send findings to one ranked report."
    >
      <text
        x="32"
        y="46"
        fill="#faf9f6"
        fontSize="30"
        fontFamily="var(--serif)"
      >
        Spectra
      </text>
      <text
        x="567"
        y="41"
        textAnchor="end"
        fill="#bbbcc8"
        fontSize="11"
        letterSpacing="2"
      >
        AUDIT WORKFLOW
      </text>
      {[
        'Security',
        'Frontend',
        'Backend',
        'Database',
        'DevOps',
        'Dependencies',
      ].map((label, i) => {
        const y = 91 + i * 40
        const color = [
          '#dd91ff',
          '#94aaff',
          '#71cfef',
          '#a7e0c3',
          '#f7c470',
          '#ff777b',
        ][i]
        return (
          <g key={label}>
            <text x="32" y={y + 5} fill="#e5e5ed" fontSize="16">
              {label}
            </text>
            <path
              d={
                'M163 ' +
                y +
                ' C 254 ' +
                y +
                ' 268 ' +
                (176 + i * 6) +
                ' 371 ' +
                (176 + i * 6) +
                ' H 415'
              }
              fill="none"
              stroke={color}
              strokeWidth="2"
            />
            <circle cx="162" cy={y} r="4" fill={color} />
          </g>
        )
      })}
      <rect
        x="415"
        y="125"
        width="146"
        height="135"
        rx="6"
        fill="#212128"
        stroke="#55545e"
      />
      <text x="433" y="155" fontSize="16" fill="white">
        Audit report
      </text>
      {[84, 107, 72, 95, 59].map((n, i) => (
        <path
          d={'M433 ' + (175 + i * 15) + 'h' + n}
          key={n}
          stroke="#adaeb9"
          strokeWidth="3"
        />
      ))}
    </svg>
  )
}

function Artwork({ id }) {
  return (
    <div className={'artwork art-' + id}>
      {id === 'spectra' ? (
        <ReviewFlow />
      ) : id === 'sahaay' ? (
        <>
          <img
            decoding="async"
            src="/work/report.webp"
            alt="Sahaay incident form"
          />
          <img
            decoding="async"
            src="/work/sahaay.webp"
            alt="Sahaay voice report on Android"
          />
        </>
      ) : (
        <img
          decoding="async"
          src={'/work/' + id + '.webp'}
          alt={
            id === 'arogya'
              ? 'ArogyaTrack disease surveillance homepage'
              : 'PRISM local context layer for AI coding agents'
          }
        />
      )}
    </div>
  )
}

// Follow a fine pointer without using React state on every frame.
export function Preview({ id }) {
  const ref = useRef(null)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const enabled =
    !reduce &&
    !lightDevice &&
    matchMedia('(pointer:fine) and (min-width:980px)').matches &&
    !!studies[id]
  useEffect(() => {
    if (!enabled) return
    const el = ref.current
    let x, y, tx, ty, raf
    const width = el.offsetWidth,
      height = el.offsetHeight
    function update() {
      const dx = tx - x,
        dy = ty - y
      x += dx * 0.19
      y += dy * 0.19
      el.style.transform =
        'translate3d(' +
        x +
        'px,' +
        y +
        'px,0) perspective(900px) rotateY(' +
        Math.max(-7, Math.min(7, dx * 0.07)) +
        'deg) rotateX(' +
        Math.max(-4, Math.min(4, -dy * 0.05)) +
        'deg)'
      raf =
        Math.abs(dx) + Math.abs(dy) > 0.4 ? requestAnimationFrame(update) : 0
    }
    function follow(e) {
      tx =
        e.clientX + width + 50 < innerWidth
          ? e.clientX + 32
          : e.clientX - width - 32
      ty = Math.max(
        20,
        Math.min(innerHeight - height - 20, e.clientY - height * 0.54),
      )
      if (x == null) {
        x = tx
        y = ty
        el.style.visibility = 'visible'
      }
      if (!raf) raf = requestAnimationFrame(update)
    }
    function hide() {
      el.style.visibility = 'hidden'
      x = undefined
      cancelAnimationFrame(raf)
      raf = 0
    }
    window.addEventListener('pointermove', follow)
    window.addEventListener('scroll', hide, { passive: true })
    return () => {
      window.removeEventListener('pointermove', follow)
      window.removeEventListener('scroll', hide)
      cancelAnimationFrame(raf)
    }
  }, [enabled])
  if (!enabled) return null
  return (
    <div ref={ref} className="work-preview" aria-hidden="true">
      <Artwork id={id} />
    </div>
  )
}

export function CaseStudy({ p }) {
  const study = studies[p.id]
  if (!study)
    return (
      <>
        <p className="row-detail">{p.detail}</p>
        <ul className="row-points">
          {p.highlights.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      </>
    )
  return (
    <div className="case-study">
      <div>
        <Artwork id={p.id} />
        <p className="case-metric">{study[3]}</p>
      </div>
      <dl>
        {['Problem', 'Approach', 'Outcome'].map((title, i) => (
          <div key={title}>
            <dt className="mono">{title}</dt>
            <dd>{study[i]}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function Signature() {
  return (
    <svg
      className="signature"
      viewBox="0 0 212 70"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        pathLength="1"
        d="M8 56 Q42 5 54 9 Q57 11 38 50 C30 68 43 49 59 36 Q47 48 55 48 Q60 47 65 38 Q57 53 70 44 Q79 36 78 33 Q78 39 76 45 Q75 52 89 40 L109 12 Q108 24 84 48 Q103 29 99 39 Q96 50 106 41 Q120 31 115 38 Q109 47 106 44 Q106 38 123 38 L140 13 L119 46 Q133 35 136 34 Q125 50 141 41 Q155 30 151 37 Q140 53 158 40 Q165 34 164 31 Q166 44 161 45 Q172 44 195 15 Q184 32 171 44 Q192 24 185 40 Q185 46 203 32"
      />
      <path pathLength="1" d="M12 40 Q48 30 75 29 M70 57 Q127 47 193 51" />
    </svg>
  )
}

export function CopyEmail() {
  const [message, setMessage] = useState('')
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(links.email)
      setMessage('Email copied')
    } catch {
      const sel = window.getSelection()
      sel.selectAllChildren(document.getElementById('email-address'))
      setMessage('Email selected. Copy to clipboard.')
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMessage(''), 2700)
  }
  return (
    <button
      type="button"
      className="copy-email u"
      onClick={copy}
      aria-live="polite"
    >
      {message || 'Copy email'}
    </button>
  )
}

export function AwardsResult({ award }) {
  const match = award.result.match(/^(Rank |Top )?(\d+)(.*)$/)
  return (
    <span className="aw-result">
      {match ? (
        <>
          {match[1]}
          <span className="rank-clip">
            <strong>{match[2]}</strong>
          </span>
          {match[3]}
        </>
      ) : (
        <strong>{award.result}</strong>
      )}
    </span>
  )
}
