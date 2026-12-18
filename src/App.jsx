import { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  ArrowUpRight,
  Pause,
  Play,
  Plus,
  Copy,
  Check,
  X,
  Scan,
  Move,
} from 'lucide-react'
import {
  projects,
  flagshipIds,
  links,
  achievements,
  skillGroups,
  education,
  TYPES,
} from './data'
import { gestures } from './navigation'
import { soundtrack } from './score'

import styles from './index.css?inline'
import { Opening } from './Opening'
import { journey } from './journey'
const paths = journey.map((step) => step.path)
const stops = journey.map((step) => step.name)
const captions = [
  null,
  [
    'The archive',
    'PRISM',
    'I use PRISM, my code navigation tool, to trace the three notes to a flight recorder I wrote months ago.',
    'prism',
  ],
  [
    'The observatory',
    'Spectra',
    'Six agents audit the recorder’s code in parallel. One finds a loop that cuts off every transmission after the third note.',
    'spectra',
  ],
  [
    'Vital signs',
    'ArogyaTrack',
    'I run the signal through ArogyaTrack, my health tracker. Beneath the three notes, a heartbeat. The pilot is alive.',
    'arogya',
  ],
  [
    'Polar relay',
    'Skills',
    'I send a fourth note through the relay. The pilot changes course.',
  ],
  [
    'City lights',
    'Achievements',
    'The city flickers like a hall full of laptops at 3 a.m. I know that light. I’ve spent more than 25 hackathons under it.',
  ],
  [
    'Ground control',
    'About me',
    'I’m Aashutosh Mahajan, an AI and backend engineer in Mumbai. I build coding agents, data pipelines and simulations that run in your browser.',
  ],
  [
    'Transmission received',
    'Home',
    'Four notes reach the relay above Earth. The pilot is back in range.',
  ],
]
const last = paths.length - 1
const locationIndex = () => {
  const path = location.hash.slice(1)
  return Math.max(
    0,
    paths.indexOf(['lunar', 'audita'].includes(path) ? 'work' : path),
  )
}
const range = () =>
  Math.max(1, document.documentElement.scrollHeight - innerHeight)
const distance = () => Math.min(last, Math.max(0, (scrollY / range()) * last))
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
function travelTo(i, instant = false) {
  window.scrollTo({
    top: Math.round((range() * i) / last),
    behavior: instant || reduced() ? 'instant' : 'smooth',
  })
}

function Sound({ index, music: musicRef }) {
  const [playing, set] = useState(false)
  useEffect(() => {
    musicRef.current?.change(index)
  }, [index, musicRef])
  useEffect(() => {
    function visibility() {
      if (document.hidden) {
        musicRef.current?.close()
        musicRef.current = null
        set(false)
      }
    }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      musicRef.current?.close()
    }
  }, [musicRef])
  function toggle() {
    if (playing) {
      musicRef.current?.close()
      musicRef.current = null
    } else {
      musicRef.current = soundtrack()
      musicRef.current.play()
      musicRef.current.change(index)
    }
    set(!playing)
  }
  return (
    <button className="sound" aria-pressed={playing} onClick={toggle}>
      <span className="wave" aria-hidden="true">
        {[6, 12, 18, 8, 15, 10, 5].map((height, i) => (
          <i key={i} style={{ height, animationDelay: -i * 0.34 + 's' }} />
        ))}
      </span>
      Sound {playing ? 'on' : 'off'}
    </button>
  )
}

function Pages({ index, select, picked }) {
  switch (index) {
    case 0:
      return (
        <div className="title">
          <h1>
            <span data-name="Aashutosh">Aashutosh</span>{' '}
            <span data-name="Mahajan">Mahajan</span>
          </h1>
          <p>AI &amp; Backend Engineer</p>
        </div>
      )
    case 1:
      return <Work key={picked?.stamp} select={select} picked={picked} />

    case 2:
      return (
        <section>
          <h2>About me</h2>
          <img
            className="portrait"
            src="/static/image2.jpeg"
            alt="Aashutosh Mahajan"
          />
          <p>
            I’m an engineering student in Mumbai. I build AI agents, machine
            learning systems and backend services. I’m especially interested in
            how coding agents remember a repository and how data pipelines check
            their own results.
          </p>
          <p>
            I’ve competed in 25+ hackathons and reached six national finals.
          </p>
          <strong>{education.degree}</strong>
          <br />
          {education.institution}
          <br />
          2024 – 2028 · {education.cgpa} CGPA
        </section>
      )
    case 3:
      return (
        <section>
          <h2>Skills</h2>
          {skillGroups.map((g) => (
            <div className="skill" key={g.id}>
              <strong>{g.title}</strong>
              <div>{g.skills.join(' · ')}</div>
            </div>
          ))}
        </section>
      )
    case 4:
      return (
        <section>
          <h2>Achievements</h2>
          {achievements.map((a) => (
            <details key={a.event}>
              <summary>
                {a.event}
                <small>{a.result}</small>
                <Plus />
              </summary>
              <article>{a.note}</article>
            </details>
          ))}
        </section>
      )
  }
}

function Work({ select, picked }) {
  const [filter, set] = useState('All')
  const listing = useRef(null)
  useEffect(() => {
    if (!picked) return
    const detail = listing.current.querySelectorAll('details')[picked.id]
    if (!detail) return
    detail.open = true
    detail.scrollIntoView({ block: 'start' })
  }, [picked])
  const list =
    filter === 'Featured'
      ? flagshipIds.map((id) => projects.find((p) => p.id === id))
      : projects.filter((p) => filter === 'All' || p.type === filter)
  return (
    <section ref={listing}>
      <h2>
        Projects<sup>({projects.length})</sup>
      </h2>
      <div className="filters">
        {['Featured', 'All', ...Object.keys(TYPES)].map((key) => (
          <button
            key={key}
            aria-pressed={filter === key}
            onClick={() => set(key)}
          >
            {TYPES[key]?.label || key}
          </button>
        ))}
      </div>
      {list.map((p) => (
        <details
          key={p.id}
          name="project"
          onPointerEnter={() => select(projects.indexOf(p))}
          onFocus={() => select(projects.indexOf(p))}
          onToggle={(e) => {
            if (e.currentTarget.open) select(projects.indexOf(p))
          }}
        >
          <summary>
            {p.title}
            <small>{p.category}</small>
            <Plus />
          </summary>
          <article>
            <p>{p.detail}</p>
            <ul>
              {p.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
            <p className="stack">{p.tech.join(' / ')}</p>
            <a href={p.github}>
              GitHub <ArrowUpRight />
            </a>
            {p.live && (
              <a href={p.live}>
                Live site <ArrowUpRight />
              </a>
            )}
          </article>
        </details>
      ))}
    </section>
  )
}

function Contact({ home }) {
  const [copied, set] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(links.email)
      set(true)
      setTimeout(() => set(false), 2000)
    } catch {
      window.prompt('Copy email', links.email)
    }
  }
  return (
    <footer>
      <h2>
        <a href={'mailto:' + links.email}>
          Let’s build something extraordinary. <ArrowUpRight />
        </a>
      </h2>
      <div>
        <a href={'mailto:' + links.email}>{links.email}</a>
        <button
          onClick={copy}
          aria-label={copied ? 'Email copied' : 'Copy email'}
        >
          {copied ? <Check /> : <Copy />}
        </button>
      </div>
      <nav>
        <a href={links.github}>
          GitHub <ArrowUpRight />
        </a>
        <a href={links.linkedin}>
          LinkedIn <ArrowUpRight />
        </a>
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault()
            home()
          }}
        >
          Home <ArrowUp />
        </a>
      </nav>
    </footer>
  )
}

const inspections = [
  null,
  null,
  'Blueprint',
  'Scan code',
  'Cutaway',
  'Project map',
  'Milestones',
]
const agents = [
  [
    'Security',
    'A token is printed to the log. Redact it before the next transmission.',
  ],
  [
    'Frontend',
    'The signal display disappears on small screens. Let the plot resize with the viewport.',
  ],
  [
    'Backend',
    'A loop exits on note three. Read until the end of the transmission.',
  ],
  [
    'Database',
    'Each sample triggers a lookup. Read all samples for the flight in one query.',
  ],
  [
    'DevOps',
    'The recorder restarts without a health check. Check the stream before switching traffic.',
  ],
  [
    'Dependencies',
    'The decoder version floats between builds. Pin the verified release.',
  ],
]
function Inspection({ index, id, choose, open }) {
  const project = index === 2 || index === 5 ? projects[id] : null
  const list = index === 3 ? agents : index === 6 ? achievements : projects
  const total = index === 4 ? 1 : list.length
  const title =
    project?.title ??
    (index === 3
      ? agents[id][0]
      : index === 4
        ? 'Inside the beat'
        : achievements[id].event)
  const line = project
    ? project.tech.join(' · ')
    : index === 3
      ? agents[id][1]
      : index === 4
        ? 'An illustrative section through the heart. The upper chambers contract first, then the ventricles twist and release.'
        : achievements[id].result + ' · ' + achievements[id].note
  return (
    <div className="chapter inspection">
      <small>
        {index === 3 ? 'Spectra / Sample audit' : inspections[index]}{' '}
        {total > 1 &&
          '· ' +
            String(id + 1).padStart(2, '0') +
            ' / ' +
            String(total).padStart(2, '0')}
      </small>
      <h2>{title}</h2>
      <p>{line}</p>
      <div className="actions">
        {total > 1 && (
          <>
            <button onClick={() => choose((id + total - 1) % total)}>
              Previous
            </button>
            <button onClick={() => choose((id + 1) % total)}>Next</button>
          </>
        )}
        {project && (
          <button onClick={() => open(1, id)}>
            View project <ArrowUpRight size={16} />
          </button>
        )}
        <button onClick={() => choose(-1)}>
          Back <X size={14} />
        </button>
      </div>
    </div>
  )
}

function Caption({ index, open, home, mode, choose, live }) {
  if (index === 0) return <Pages index={0} />
  if (mode >= 0 && inspections[index])
    return <Inspection index={index} id={mode} choose={choose} open={open} />
  const { path, scene, panel, action } = journey[index]
  const [place, title, line, project] = captions[scene]
  return (
    <div key={path} className="chapter">
      <small>
        0{index + 1} &nbsp; / &nbsp; {place}
      </small>
      {index === 7 ? (
        <>
          <p>{line}</p>
          <Contact home={home} />
        </>
      ) : (
        <>
          {path === 'about' ? (
            <div className="about-heading">
              <img
                src="/static/image2.jpeg"
                alt="Aashutosh Mahajan"
                width="96"
                height="96"
                decoding="async"
              />
              <h2>{title}</h2>
            </div>
          ) : (
            <h2>{title}</h2>
          )}
          <p>{line}</p>
          {path === 'skills' && (
            <dl className="tools">
              {skillGroups.map(({ id, title, skills }) => (
                <div key={id}>
                  <dt>{title}</dt>
                  <dd>
                    {(id === 'tool'
                      ? ['React', 'Three.js', 'WebGL']
                      : id === 'agent'
                        ? ['LangGraph', 'RAG', 'MCP']
                        : id === 'sys'
                          ? ['FastAPI', 'Django', 'Redis']
                          : skills.slice(0, 3)
                    ).join(' · ')}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {path === 'about' && (
            <div className="school">
              <strong>{education.degree}</strong>
              <span>{education.institution}</span>
              <small>2024 – 2028 &nbsp; / &nbsp; {education.cgpa} CGPA</small>
            </div>
          )}
          <div className="actions">
            {project ? (
              <button
                onClick={() =>
                  open(
                    1,
                    projects.findIndex((p) => p.id === project),
                  )
                }
              >
                View project <ArrowUpRight size={17} />
              </button>
            ) : (
              <button onClick={() => open(panel)}>
                {action} <ArrowUpRight size={17} />
              </button>
            )}
            {project && (
              <button onClick={() => open(1)}>
                All projects ({projects.length})
              </button>
            )}
            {inspections[index] && live && (
              <button className="inspectionBtn" onClick={() => choose(0)}>
                <Scan size={15} />
                {inspections[index]}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function Exit({ onExit }) {
  return (
    <button
      type="button"
      className="exit-experience"
      onClick={onExit}
      aria-label="Exit experience"
    >
      <ArrowLeft size={17} />{' '}
      <span>
        Exit<span> experience</span>
      </span>
    </button>
  )
}

export default function App({ onExit, handoff }) {
  const [entered, setEntered] = useState(() => locationIndex() !== 0)
  return (
    <>
      <style>{styles}</style>
      {entered ? (
        <Portfolio onExit={onExit} />
      ) : (
        <>
          <Opening onEnter={setEntered} handoff={handoff} />
          <div className="opening-exit">
            <Exit onExit={onExit} />
          </div>
        </>
      )}
    </>
  )
}

function Portfolio({ onExit }) {
  const [index, setIndex] = useState(locationIndex)
  const [live, setLive] = useState(false)
  const [mode, setMode] = useState(-1)
  const [paused, setPaused] = useState(false)
  const [looking, setLooking] = useState(false)
  const [panel, setPanel] = useState(null)
  const canvas = useRef(null),
    world = useRef(null),
    music = useRef(null),
    stage = useRef(null),
    dialog = useRef(null)
  function choose(id) {
    world.current?.inspect(index, id)
    setMode(id)
  }
  function open(page, id) {
    setPanel({ page, picked: id == null ? null : { id, stamp: Date.now() } })
    dialog.current.showModal()
  }
  function go(i) {
    dialog.current.close()
    world.current?.reset()
    const jump = Math.abs(distance() - i) > 1.3
    travelTo(i, true)
    if (jump) world.current?.move(i, true)
  }
  useEffect(() => {
    world.current?.pause(paused)
  }, [paused, live])
  useEffect(() => {
    world.current?.suspend(!!panel)
  }, [panel, live])
  useEffect(() => {
    let alive = true,
      rendering = false,
      current = locationIndex(),
      prev = -1,
      previousRush = -1,
      origin = distance()
    const root = stage.current
    if (!current) root.setAttribute('data-premiere', '')
    const previousRestoration = history.scrollRestoration
    history.scrollRestoration = 'manual'
    travelTo(current, true)
    origin = distance()
    function frame(pos, i, rush) {
      if (prev === pos && previousRush === rush) return
      prev = pos
      previousRush = rush
      root.toggleAttribute('data-crossing', rush > 0.74)
      root.style.setProperty('--depth', (pos + 1) / (last + 1))
      const reveal = Math.max(0, 1 - 1.82 * rush * rush)
      root.style.setProperty('--reveal', reveal)
      root.style.setProperty('--copy', Math.max(0, 1 - 2.6 * rush))
      root.style.setProperty('--links', Math.max(0, 1 - 4.1 * rush))
      root.style.setProperty('--shift', (pos - i) * rush * 100 + 'px')
      if (current === i) return
      if (i !== 0) root.removeAttribute('data-premiere')
      current = i
      setMode(-1)
      setIndex(i)
      if (!root.closest('[inert]'))
        history.replaceState(history.state, '', '#' + paths[i])
    }
    function scroll() {
      const pos = distance()
      if (!rendering) frame(pos, Math.round(pos), 0)
      world.current?.move(pos)
      origin = pos
    }
    function resize() {
      travelTo(origin, true)
      scroll()
    }
    function hash() {
      if (root.closest('[inert]')) return
      world.current?.reset()
      travelTo(locationIndex(), true)
      world.current?.move(distance(), true)
      scroll()
    }
    function keys(e) {
      if (
        root.closest('[inert]') ||
        dialog.current.open ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return
      const key = e.key.toLowerCase()
      if (key === 'escape') {
        world.current?.inspect(current, -1)
        setMode(-1)
        return
      }
      if (key === 'r') {
        world.current?.reset()
        return
      }
      const axes = { w: [0, 15], s: [0, -15], a: [15, 0], d: [-15, 0] }[key]
      if (axes) {
        world.current?.look(...axes)
        return
      }
      const dest = {
        home: 0,
        end: last,
        arrowleft: current - 1,
        arrowup: current - 1,
        pageup: current - 1,
        arrowright: current + 1,
        arrowdown: current + 1,
        pagedown: current + 1,
      }[key]
      if (dest == null) return
      e.preventDefault()
      const next = Math.max(0, Math.min(last, dest))
      if (e.repeat && Math.abs(prev - current) > 0.08) return
      travelTo(next, true)
      world.current?.move(next, Math.abs(next - current) > 1)
    }
    const events = new AbortController()
    // The glyph follows the pointer by a couple of pixels. The hit target
    // stays still, including when the pointer rests on its edge.
    const fine = matchMedia('(hover: hover) and (pointer: fine)')
    let held = null
    function releaseGlyph() {
      held?.style.removeProperty('--pull-x')
      held?.style.removeProperty('--pull-y')
      held = null
    }
    root.addEventListener(
      'pointermove',
      (e) => {
        if (
          e.pointerType !== 'mouse' ||
          !fine.matches ||
          e.buttons ||
          reduced() ||
          root.classList.contains('paused')
        ) {
          releaseGlyph()
          return
        }
        const link = e.target.closest(
          '.actions button, footer nav a, .explore, dialog .archive',
        )
        if (held !== link) releaseGlyph()
        if (!link) return
        held = link
        const rect = link.getBoundingClientRect()
        link.style.setProperty(
          '--pull-x',
          (e.clientX - rect.left - rect.width * 0.5) *
            Math.min(0.08, 6 / rect.width) +
            'px',
        )
        link.style.setProperty(
          '--pull-y',
          (e.clientY - rect.top - rect.height * 0.5) * 0.1 + 'px',
        )
      },
      { signal: events.signal },
    )
    root.addEventListener('pointerleave', releaseGlyph, {
      signal: events.signal,
    })
    gestures(
      root,
      dialog.current,
      events.signal,
      distance,
      travelTo,
      last,
      () => prev,
    )
    for (const [name, handler] of Object.entries({
      keydown: keys,
      scroll,
      hashchange: hash,
      resize,
    })) {
      window.addEventListener(name, handler, { signal: events.signal })
    }
    scroll()
    import('./universe')
      .then(({ createWorld }) => {
        if (!alive) return
        world.current = createWorld(
          canvas.current,
          distance(),
          (ok) => {
            rendering = ok
            setLive(ok)
          },
          frame,
          setLooking,
          (id) => (id < 0 ? travelTo(1, true) : open(1, id)),
          (step, id) => {
            world.current?.inspect(step, id)
            setMode(id)
          },
          (angle, rush, depth, clock, still) =>
            music.current?.move(angle, rush, depth, clock, still),
        )
      })
      .catch((e) => console.warn('Using stills', e))
    return () => {
      alive = false
      events.abort()
      history.scrollRestoration = previousRestoration
      world.current?.dispose()
    }
  }, [])
  return (
    <>
      <div className="stops" aria-hidden="true">
        {paths.map((path) => (
          <div key={path} />
        ))}
      </div>
      <main
        data-scene={paths[index]}
        ref={stage}
        className={
          (index ? 'inner' : 'landing') +
          (paused ? ' paused' : '') +
          (looking ? ' looking' : '')
        }
      >
        <div className={'stage' + (live ? ' active' : '')} aria-hidden="true">
          {!live && (
            <picture key={index}>
              {(paths[index] === 'top' || paths[index] === 'about') && (
                <source
                  media="(min-aspect-ratio: 13/20) and (max-aspect-ratio: 19/20)"
                  srcSet={'/tablet' + journey[index].scene + '.webp'}
                />
              )}
              <source
                media="(max-aspect-ratio: 19/20)"
                srcSet={'/vertical' + journey[index].scene + '.webp'}
              />
              <img src={'/space' + journey[index].scene + '.webp'} alt="" />
            </picture>
          )}
          <canvas ref={canvas} style={{ opacity: live ? 1 : 0 }} />
        </div>
        <header>
          <button className="brand" aria-label="Home" onClick={() => go(0)}>
            <img src="/favicon.svg" width="52" alt="AM" />
          </button>
          <Exit onExit={onExit} />
          {looking && (
            <button
              className="reset"
              aria-label="Reset camera"
              title="Reset camera (R)"
              onClick={() => world.current?.reset()}
            >
              <Scan size={20} /> <span>Recenter</span>
            </button>
          )}
          <Sound index={journey[index].score} music={music} />
          <button className="menu" onClick={() => open(0)}>
            Index <span className="lines" />
          </button>
        </header>
        <div
          className="page"
          role="region"
          aria-live="polite"
          aria-label={stops[index]}
        >
          <Caption
            live={live}
            mode={mode}
            choose={choose}
            index={index}
            open={open}
            home={() => go(0)}
          />
        </div>
        {!index && (
          <p className="hook">
            Three notes echo across the water.
            <br />A pilot is calling home.
          </p>
        )}
        <div className="controls">
          <div
            className="progress"
            aria-label={'Chapter ' + (index + 1) + ' of 8'}
          >
            <span>0{index + 1}</span>
            <div className="track">
              <div />
            </div>
            <span>08</span>
          </div>
          <button
            className="pause"
            onClick={() => setPaused(!paused)}
            aria-label={paused ? 'Resume motion' : 'Pause motion'}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
          {live && (
            <span className="hint">
              <Move size={14} />
              Drag to look around
            </span>
          )}
          <button className="explore" onClick={() => go((index + 1) % 8)}>
            {index === 7
              ? 'Back to start'
              : index
                ? 'Continue'
                : 'Scroll to dive'}
            <span>
              {index === 7 ? <ArrowUp size={18} /> : <ArrowDown size={18} />}
            </span>
          </button>
        </div>
        <dialog
          ref={dialog}
          aria-label={panel?.page ? 'Portfolio details' : 'Portfolio index'}
          onClose={() => setPanel(null)}
          onClick={(e) => {
            if (e.target === dialog.current) dialog.current.close()
          }}
        >
          <button className="close" onClick={() => dialog.current.close()}>
            Close <X size={19} />
          </button>
          {panel?.page ? (
            <div className="details" key={panel.page}>
              <Pages
                index={panel.page}
                picked={panel.picked}
                select={(id) => world.current?.select(id)}
              />
            </div>
          ) : (
            <nav>
              {stops.map((name, i) => (
                <button
                  key={name}
                  aria-current={i === index ? 'page' : undefined}
                  onClick={() => go(i)}
                >
                  <small>0{i + 1}</small>
                  {name}
                </button>
              ))}
              <button className="archive" onClick={() => open(1)}>
                All projects ({projects.length}) <ArrowUpRight size={16} />
              </button>
            </nav>
          )}
        </dialog>
      </main>
    </>
  )
}
