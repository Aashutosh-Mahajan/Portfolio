import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { flushSync } from 'react-dom'
import { useLayoutEffect } from 'react'
import Name from './Name'
import resume from './resume/Aashutosh-Mahajan-Resume.pdf?url'
import {
  CaseStudy,
  Preview,
  Signature,
  CopyEmail,
  AwardsResult,
} from './Details'
import { lightDevice } from './performance'
import polish from './polish.css?inline'
import ActivityGraph from './ActivityGraph'
import Cursor from './Cursor'

import Orb from './Orb'
import styles from './professional.css?inline'
import {
  achievements,
  alsoWorkingWith,
  education,
  flagshipIds,
  links,
  projects,
  skillGroups,
} from './data'

// No library or per-frame React state is needed for section reveals.
function useFinishing() {
  useEffect(() => {
    const root = document.documentElement
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const controller = new AbortController()
    const { signal } = controller
    const sections = document.querySelectorAll('.block')
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('arrived')
            io.unobserve(entry.target)
          }
        }
      },
      { rootMargin: '0px 0px -4%' },
    )
    for (const section of sections) io.observe(section)
    function motion() {
      root.classList.toggle('economy', lightDevice || mq.matches)
    }
    motion()
    mq.addEventListener('change', motion, { signal })
    function enter(event) {
      if (lightDevice || mq.matches || event.pointerType !== 'mouse') return
      const link = event.target.closest?.('.u')
      if (!link || link.contains(event.relatedTarget)) return
      const rect = link.getBoundingClientRect()
      link.style.backgroundPosition =
        event.clientX < rect.left + rect.width / 2
          ? 'left bottom'
          : 'right bottom'
    }
    document.addEventListener('pointerover', enter, { signal })
    document.addEventListener('keydown', () => root.classList.add('keys'), {
      signal,
    })
    document.addEventListener(
      'pointerdown',
      () => root.classList.remove('keys'),
      { signal },
    )
    document.addEventListener(
      'pointermove',
      () => root.classList.remove('keys'),
      { signal, passive: true },
    )
    return () => {
      controller.abort()
      io.disconnect()
      root.classList.remove('keys', 'economy')
    }
  }, [])
}

const INK = { light: '#0a0a0a', dark: '#f1f1ee' }

// The professional homepage has one more featured project than the 3D tour.
const selections = [...flagshipIds, 'sahaay']
const summaries = {
  prism: 'Helps coding agents find relevant functions in a repository.',
  spectra: 'Six AI agents review a repository and rank the issues they find.',
  arogya: 'Tracks prescriptions, medication adherence and disease forecasts.',
  sahaay: 'Turns voice reports and location data into incident records.',
}

const featuredEvents = [
  'TechSprint 2026',
  'Hack4Hack ML Challenge',
  'HackerRank Orchestrate, December 2026',
]
const eventOrder = [
  ...featuredEvents.map((event) => achievements.find((a) => a.event === event)),
  ...achievements.filter((a) => !featuredEvents.includes(a.event)),
]

const order = [
  ...selections.map((id) => projects.find((p) => p.id === id)),
  ...projects
    .filter((p) => !selections.includes(p.id))
    .sort((a, b) => b.startDate - a.startDate),
]

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('theme')
      if (saved === 'light' || saved === 'dark') return saved
    } catch {
      /* storage unavailable */
    }
    return 'dark'
  })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('theme', theme)
    } catch {
      /* storage unavailable */
    }
  }, [theme])

  const toggle = (e) => {
    const next = theme === 'light' ? 'dark' : 'light'
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (
      !document.startViewTransition ||
      reduce ||
      lightDevice ||
      e.detail === 0
    ) {
      setTheme(next)
      return
    }
    const r = e?.currentTarget?.getBoundingClientRect()
    const x = r ? r.left + r.width / 2 : window.innerWidth - 40
    const y = r ? r.top + r.height / 2 : 40
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    )
    const t = document.startViewTransition(() => {
      flushSync(() => setTheme(next))
    })
    t.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${radius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 800,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        )
      })
      .catch(() => {})
  }
  return [theme, toggle]
}

function GlassDefs() {
  return (
    <svg
      width="0"
      height="0"
      style={{ position: 'absolute' }}
      aria-hidden="true"
      focusable="false"
    >
      <filter
        id="lg"
        x="0"
        y="0"
        width="100%"
        height="100%"
        colorInterpolationFilters="sRGB"
      >
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.011 0.019"
          numOctaves="2"
          seed="4"
          result="noise"
        />
        <feGaussianBlur in="noise" stdDeviation="2" result="soft" />
        <feDisplacementMap
          in="SourceGraphic"
          in2="soft"
          scale="12"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </svg>
  )
}

function Pane() {
  return <span className="glass-pane" aria-hidden="true" />
}

// Measure the previous lens only when the selected item changes.
function NavLens({ previousRef }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const lens = ref.current
    const next = lens.getBoundingClientRect()
    const start = previousRef.current
    previousRef.current = next
    if (
      !start ||
      lightDevice ||
      document.documentElement.matches('.keys,.economy') ||
      matchMedia('(prefers-reduced-motion:reduce)').matches
    )
      return
    lens.animate(
      [
        {
          transform:
            'translateX(' +
            (start.left - next.left) +
            'px) scaleX(' +
            start.width / next.width +
            ')',
        },
        { transform: 'none' },
      ],
      { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
  }, [previousRef])
  return <span className="lens" ref={ref} aria-hidden="true" />
}

const navItems = [
  ['about', 'about'],
  ['skills', 'skills'],
  ['work', 'projects'],
  ['achievements', 'achievements'],
  ['contact', 'contact'],
]

function Header({ theme, onToggle }) {
  const [active, setActive] = useState(null)
  const [hover, setHover] = useState(null)

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting)
            setActive(e.target.id === 'top' ? null : e.target.id)
        })
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    ;['top', ...navItems.map(([id]) => id)].forEach((id) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [])

  const lens = hover ?? active
  const previousRef = useRef(null)
  const lensEl = <NavLens previousRef={previousRef} />

  return (
    <header className="bar">
      <a
        href="#top"
        className="bar-mark glass mono"
        aria-label="Aashutosh Mahajan, top of page"
      >
        AM
      </a>
      <a className="availability" href="#contact">
        <i aria-hidden="true" />
        Open to conversation
      </a>
      <nav
        className="bar-nav glass mono"
        aria-label="Sections"
        onMouseLeave={() => setHover(null)}
      >
        {navItems.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            onMouseEnter={() => setHover(id)}
            onFocus={() => setHover(id)}
            onBlur={() => setHover(null)}
            data-on={lens === id}
          >
            {lens === id && lensEl}
            <span>{label}</span>
          </a>
        ))}
        <button
          type="button"
          aria-label="Invert theme"
          onClick={onToggle}
          onMouseEnter={() => setHover('invert')}
          onFocus={() => setHover('invert')}
          onBlur={() => setHover(null)}
          aria-pressed={theme === 'dark'}
          data-on={lens === 'invert'}
        >
          {lens === 'invert' && lensEl}
          <span>invert</span>
        </button>
      </nav>
    </header>
  )
}

function useMedia(query) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

const mumbaiTime = () =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  }).format(new Date())

function Hero({ theme, onExplore }) {
  const [status, setStatus] = useState('loading')
  const [time, setTime] = useState(mumbaiTime)
  const [layout, setLayout] = useState(null)
  const slot = useMedia('(max-width: 799px) and (min-height: 700px)')
  const narrow = useMedia('(max-width: 1099px)')
  const ref = useRef(null)
  const reduce = useMedia('(prefers-reduced-motion:reduce)')

  useEffect(() => {
    const id = window.setInterval(() => setTime(mumbaiTime()), 20000)
    return () => window.clearInterval(id)
  }, [])

  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    if (ref.current) io.observe(ref.current)
    return () => io.disconnect()
  }, [])

  // fill the space the name leaves free on wide screens; hide when there is no room
  let orb = null
  if (layout) {
    const free = layout.w - layout.textW - 48
    if (free >= 182) {
      const size = Math.min(free - 10, layout.h * 0.71)
      orb = { size, bottom: Math.max(72, (layout.h - size) * 0.5 + 30) }
    }
  }

  return (
    <section id="top" className="hero" data-lettering={status} ref={ref}>
      <div className="hero-top mono">
        <span>AI and backend engineer</span>
        <span>Mumbai, {time} IST</span>
      </div>
      <h1 className={status === 'fail' ? 'hero-fallback' : 'sr'}>
        Aashutosh
        <br />
        Mahajan
      </h1>
      {slot && (
        <div className="hero-slot" aria-hidden="true">
          <Orb reduce={Boolean(reduce)} visible={visible} theme={theme} />
        </div>
      )}
      <div className="hero-stage">
        {status !== 'fail' && (
          <Name
            lines={['Aashutosh', 'Mahajan']}
            ink={INK[theme]}
            onStatus={setStatus}
            onLayout={setLayout}
          />
        )}
        {orb && !narrow && (
          <div
            className="hero-orb"
            style={{
              width: orb.size,
              height: orb.size,
              bottom: orb.bottom,
              right: Math.max(
                0,
                (Math.min(330, layout.w - layout.textW) - orb.size) / 2,
              ),
            }}
          >
            <Orb reduce={Boolean(reduce)} visible={visible} theme={theme} />
          </div>
        )}
        <a
          href="/experience/"
          className="experience-link glass"
          onClick={onExplore}
        >
          <svg
            className="orbit-icon"
            viewBox="0 0 36 36"
            width="34"
            height="34"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="18" cy="18" r="12" stroke="currentColor" opacity=".4" />
            <circle className="limb" cx="18" cy="18" r="11" fill="var(--ink)" />
            <circle
              className="eclipse"
              cx="21"
              cy="17"
              r="10.5"
              fill="var(--bg)"
            />
            <g className="satellite">
              <circle cx="18" cy="4" r="2.35" fill="var(--red)" />
            </g>
          </svg>
          Explore the immersive experience
          <svg
            className="launch-arrow"
            viewBox="0 0 20 20"
            width="17"
            height="17"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.45"
            aria-hidden="true"
          >
            <path d="M4 16 16 4M5 4h11v11" />
          </svg>
        </a>
      </div>
      <div className="hero-info">
        <div>
          <p className="mono">Featured projects</p>
          <p>
            {order
              .slice(0, selections.length)
              .map((p) => p.title)
              .join(', ')}
            .
          </p>
        </div>
        <div>
          <p className="mono">Recognition</p>
          <p>
            25+ hackathons, 6 national finals and a top 5% finish at HackerRank
            Orchestrate.
          </p>
        </div>
        <div>
          <p className="mono">Elsewhere</p>
          <p className="hero-links">
            <a href={`mailto:${links.email}`} className="u">
              Email
            </a>
            <a
              href={links.github}
              target="_blank"
              rel="noreferrer"
              className="u"
            >
              GitHub
            </a>
            <a
              href={links.linkedin}
              target="_blank"
              rel="noreferrer"
              className="u"
            >
              LinkedIn
            </a>
          </p>
        </div>
      </div>
    </section>
  )
}

function Row({ p, open, onToggle, hovered, onHover, onPreview }) {
  return (
    <li
      className="row"
      data-open={open}
      onMouseEnter={onHover}
      onMouseLeave={() => onPreview(null)}
    >
      {hovered && <Pane id="glass-work" />}
      <button
        type="button"
        className="row-head"
        onMouseEnter={() => onPreview(open ? null : p.id)}
        onMouseLeave={() => onPreview(null)}
        aria-expanded={open}
        aria-controls={`d-${p.id}`}
        onClick={() => {
          onPreview(null)
          onToggle()
        }}
        onFocus={onHover}
      >
        <span className="project-title">
          <span className="row-title">{p.title}</span>
          {summaries[p.id] && (
            <span className="project-summary">{summaries[p.id]}</span>
          )}
        </span>
        <span className="row-meta mono">
          <span className="row-cat">{p.category}</span>
          <span>{p.startDate.getFullYear()}</span>
          <span className="row-sign" aria-hidden="true" />
        </span>
      </button>

      {open && (
        <div id={`d-${p.id}`} className="row-body">
          <div className="row-inner">
            <CaseStudy p={p} />
            <p className="row-tech mono">{p.tech.join(', ')}</p>
            <p className="row-links">
              {p.live && (
                <a href={p.live} target="_blank" rel="noreferrer" className="u">
                  Open live
                </a>
              )}
              <a href={p.github} target="_blank" rel="noreferrer" className="u">
                Source
              </a>
            </p>
          </div>
        </div>
      )}
    </li>
  )
}

function ViewAll({ label, expanded, onChange, shown, total }) {
  const reduce = useMedia('(prefers-reduced-motion:reduce)')
  const id = label + '-list'
  function toggle(e) {
    const button = e.currentTarget
    flushSync(() => onChange(!expanded))
    if (expanded) {
      // Keep the toggle in reach when a long list collapses above it.
      button.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      return
    }
    const first = document.getElementById(id).children[shown]
    if (e.detail === 0)
      (first.querySelector('button') || first).focus({ preventScroll: true })
    first.scrollIntoView({
      block: 'nearest',
      behavior: reduce || e.detail === 0 ? 'instant' : 'smooth',
    })
  }
  return (
    <button
      type="button"
      className="view-all"
      aria-controls={id}
      aria-expanded={expanded}
      onClick={toggle}
    >
      {expanded ? 'Show fewer ' : 'View all '}
      {label}
      <span aria-hidden="true">{expanded ? '−' : total}</span>
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <path d="M3 6l5 5 5-5" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    </button>
  )
}

function Work({ filter, clear }) {
  const [expanded, setExpanded] = useState(false)
  const [preview, setPreview] = useState(null)
  const visible = filter
    ? filter.users
    : expanded
      ? order
      : order.slice(0, selections.length)
  const [open, setOpen] = useState(null)
  const [hover, setHover] = useState(null)
  return (
    <section id="work" className="block">
      <h2 className="label mono" tabIndex={-1}>
        Projects{' '}
        <span>
          {visible.length} / {order.length}
        </span>
      </h2>
      <div className="work-main">
        <Preview id={preview} />
        {filter && (
          <div className="filter-info">
            <span>Using {filter.name}</span>
            <button type="button" className="u" onClick={clear}>
              Clear filter ×
            </button>
          </div>
        )}

        <ul
          id="projects-list"
          className="rows"
          onMouseLeave={() => setHover(null)}
        >
          {visible.map((p) => (
            <Row
              key={p.id}
              p={p}
              onPreview={setPreview}

              open={open === p.id}
              hovered={hover === p.id}
              onHover={() => setHover(p.id)}
              onToggle={() => setOpen(open === p.id ? null : p.id)}
            />
          ))}
        </ul>

        {!filter && (
          <ViewAll
            label="projects"
            expanded={expanded}
            shown={selections.length}
            total={order.length}
            onChange={(next) => {
              setExpanded(next)
              if (!next && !selections.includes(open)) setOpen(null)
              setHover(null)
            }}
          />
        )}
        <ActivityGraph user={links.github.split('/').pop()} />
      </div>
    </section>
  )
}

const norm = (s) => s.toLowerCase()

function Skills({ filter, onPick }) {
  const [hot, setHot] = useState(null)
  const groups = useMemo(
    () =>
      skillGroups.map((g) => ({
        title: g.title,
        rows: (g.id === 'sys'
          ? ['Python', ...g.skills]
          : g.id === 'tool'
            ? ['Kotlin', ...g.skills]
            : g.skills
        )
          .map((name) => ({
            name,
            users: order.filter((p) =>
              p.tech.some((t) => norm(t) === norm(name)),
            ),
          }))
          .filter((r) => r.users.length)
          .sort((a, b) => b.users.length - a.users.length),
      })),
    [],
  )
  return (
    <section id="skills" className="block">
      <h2 className="label mono">Skills</h2>
      <div className="skills">
        <p className="skills-note mono">
          Select a skill to filter projects. Heavier type means more projects.
        </p>
        {groups.map((g) => (
          <div key={g.title} className="skill-group">
            <h3 className="mono">{g.title}</h3>
            <p>
              {g.rows.map((r) => (
                <button
                  type="button"
                  key={r.name}
                  className="skill"
                  aria-pressed={filter?.name === r.name}
                  onClick={(e) => onPick(r, e.detail === 0)}
                  data-faded={
                    !!hot &&
                    hot !== r &&
                    !hot.users.some((p) => r.users.includes(p))
                  }
                  style={{ '--w': r.users.length }}
                  onMouseEnter={() => setHot(r)}
                  onMouseLeave={() => setHot(null)}
                  onFocus={() => setHot(r)}
                  onBlur={() => setHot(null)}
                >
                  {r.name}
                </button>
              ))}
            </p>
          </div>
        ))}
        <p className="skills-also mono">
          Also working with {alsoWorkingWith.join(', ')}.
        </p>
        <div className="skill-dock glass" aria-live="polite">
          <p>
            {hot ? (
              <>
                <strong>{hot.name}</strong> ·{' '}
                {hot.users.map((u) => u.title).join(', ')}
              </>
            ) : filter ? (
              'Showing projects using ' + filter.name
            ) : (
              'Explore the tools behind my work.'
            )}
          </p>
        </div>
      </div>
    </section>
  )
}

function Achievements() {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded
    ? eventOrder
    : eventOrder.slice(0, featuredEvents.length)
  return (
    <section id="achievements" className="block">
      <h2 className="label mono">
        Achievements{' '}
        <span>
          {visible.length} / {eventOrder.length}
        </span>
      </h2>
      <div>
        <ul id="achievements-list" className="awards">
          {visible.map((a) => (
            <li key={a.event} tabIndex={-1}>
              <div className="award-copy">
                <span className="aw-event">{a.event}</span>
                <p>
                  {a.project && <strong>{a.project} · </strong>}
                  {a.note}
                </p>
              </div>
              <AwardsResult award={a} />
            </li>
          ))}
        </ul>
        <ViewAll
          label="achievements"
          expanded={expanded}
          shown={featuredEvents.length}
          total={eventOrder.length}
          onChange={setExpanded}
        />
      </div>
    </section>
  )
}

function Portrait() {
  const [view, setView] = useState({ on: true, x: 50, y: 50 })
  const click = (e) => {
    if (view.on) {
      setView((v) => ({ ...v, on: false }))
      return
    }
    const r = e.currentTarget.getBoundingClientRect()
    setView({
      on: true,
      x: ((e.clientX - r.left) / r.width) * 100,
      y: ((e.clientY - r.top) / r.height) * 100,
    })
  }
  return (
    <figure className="frame">
      <button
        type="button"
        className="frame-pic"
        aria-pressed={view.on}
        aria-label={
          view.on
            ? 'Portrait of Aashutosh Mahajan in colour. Click for black and white.'
            : 'Portrait of Aashutosh Mahajan in black and white. Click for colour.'
        }
        onClick={click}
      >
        <img
          className="frame-base"
          src="/work/portrait.webp"
          srcSet="/work/portrait-sm.webp 465w, /work/portrait.webp 840w"
          sizes="(max-width:700px) 88vw, 390px"
          decoding="async"
          alt=""
          width="1496"
          height="1496"
          loading="lazy"
        />
        <img
          className="frame-color"
          src="/work/portrait.webp"
          srcSet="/work/portrait-sm.webp 465w, /work/portrait.webp 840w"
          sizes="(max-width:700px) 88vw, 390px"
          decoding="async"
          alt=""
          width="1496"
          height="1496"
          loading="lazy"
          style={{
            clipPath: `circle(${view.on ? 150 : 0}% at ${view.x}% ${view.y}%)`,
          }}
        />
      </button>
      <figcaption className="mono">
        <span>Mumbai</span>
        <span>{view.on ? 'Back to mono' : 'Click for colour'}</span>
      </figcaption>
    </figure>
  )
}

function About() {
  return (
    <section id="about" className="block">
      <h2 className="label mono">About</h2>
      <div className="about">
        <div className="portrait-wrap">
          <Portrait />
          <Signature />
        </div>
        <div>
          <p className="about-lead">
            I’m Aashutosh. I build tools that help developers find their way
            through unfamiliar code.
          </p>
          <p className="currently">
            <span className="mono">Currently</span> I’m exploring how coding
            agents can read less of a repository and still find the right
            function.
          </p>
          <dl className="about-facts">
            <div>
              <dt className="mono">Degree</dt>
              <dd>{education.degree}</dd>
            </div>
            <div>
              <dt className="mono">College</dt>
              <dd>{education.institution}</dd>
            </div>
            <div>
              <dt className="mono">Years</dt>
              <dd>2024 to 2028</dd>
            </div>
            <div>
              <dt className="mono">CGPA</dt>
              <dd>{education.cgpa}</dd>
            </div>
            <div>
              <dt className="mono">Finals</dt>
              <dd>6 national finals</dd>
            </div>
          </dl>
          {resume && (
            <>
              <a
                className="resume-link u"
                href={resume}
                download="Aashutosh-Mahajan-Resume.pdf"
              >
                Download résumé <span>PDF ↓</span>
              </a>
              <a
                className="print-link u"
                href={resume}
                target="_blank"
                rel="noreferrer"
              >
                View &amp; print ↗
              </a>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

const contactRows = [
  { label: 'Email', text: links.email, href: `mailto:${links.email}` },
  { label: 'GitHub', text: 'github.com/Aashutosh-Mahajan', href: links.github },
  {
    label: 'LinkedIn',
    text: 'linkedin.com/in/aashutosh-mahajan',
    href: links.linkedin,
  },
]

function Contact() {
  const [hover, setHover] = useState(null)
  const [time, setTime] = useState(mumbaiTime)
  useEffect(() => {
    const id = setInterval(() => setTime(mumbaiTime()), 20000)
    return () => clearInterval(id)
  }, [])
  return (
    <section id="contact" className="block contact">
      <h2 className="label mono">Contact</h2>
      <div className="contact-body">
        <p className="question">Have something interesting in mind?</p>
        <a className="closing-line" href={'mailto:' + links.email}>
          Let’s build it{' '}
          <em>
            together. <span>↗</span>
          </em>
        </a>

        <ul className="reach" onMouseLeave={() => setHover(null)}>
          {contactRows.map((r) => (
            <li key={r.label} onMouseEnter={() => setHover(r.label)}>
              {hover === r.label && <Pane id="glass-reach" />}

              <a
                href={r.href}
                target={r.label === 'Email' ? undefined : '_blank'}
                rel="noreferrer"
                className="reach-link"
                onFocus={() => setHover(r.label)}
                onBlur={() => setHover(null)}
              >
                <span className="reach-label mono">{r.label}</span>
                <span
                  id={r.label === 'Email' ? 'email-address' : undefined}
                  className="reach-text"
                >
                  {r.text}
                </span>
              </a>
              {r.label === 'Email' && <CopyEmail />}
            </li>
          ))}
        </ul>
      </div>
      <footer className="foot mono">
        <span>© Aashutosh Mahajan</span>
        <span>Mumbai, {time} IST</span>
        <a href="#top" className="u">
          Back to top ↑
        </a>
        <a
          href="https://github.com/Aashutosh-Mahajan/Portfolio"
          target="_blank"
          rel="noreferrer"
          className="u"
        >
          source
        </a>
      </footer>
    </section>
  )
}

export default function Professional({ onExplore }) {
  const [theme, toggle] = useTheme()
  const [filter, setFilter] = useState(null)
  const reduce = useMedia('(prefers-reduced-motion:reduce)')
  useFinishing()
  function select(skill, keyboard) {
    flushSync(() => setFilter(skill))
    const section = document.getElementById('work')
    section.querySelector('h2').focus({ preventScroll: true })
    section.scrollIntoView({
      behavior: reduce || keyboard || lightDevice ? 'instant' : 'smooth',
    })
  }
  return (
    <>
      <style>{styles + polish}</style>
      <a className="jump-link" href="#work">
        Skip to projects
      </a>
      {!lightDevice && <GlassDefs />}
      {!reduce && !lightDevice && <Cursor />}
      <Header theme={theme} onToggle={toggle} />
      <main>
        <Hero theme={theme} onExplore={onExplore} />
        <About />
        <Skills filter={filter} onPick={select} />
        <Work
          key={filter?.name || 'all'}
          filter={filter}
          clear={() => select(null, true)}
        />
        <Achievements />
        <Contact />
      </main>
    </>
  )
}
