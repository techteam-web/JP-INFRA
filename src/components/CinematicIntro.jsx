import { useCallback, useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useFrameScrub } from '../hooks/useFrameScrub'
import Logo from './EndgameLogo'
import LogoDraw from './LogoDraw'

gsap.registerPlugin(ScrollTrigger)

// Frames of /video/Final.mp4, every one of them at its native 24fps, as WebP — built by
// scripts/build-frames.mjs, which is where the sizes and the closing frame are decided.
// Drawn to a canvas instead of seeking a <video>, which lagged. Portrait screens get a
// 1080×1080 centre crop: same sharpness, lighter, since they only show the middle anyway.
// Keep this in step with the count that script prints.
const FRAME_COUNT = 181
const FRAME_SET =
  typeof window !== 'undefined' && window.matchMedia('(max-aspect-ratio: 1/1)').matches ? 'portrait' : 'wide'
const frameSrc = (i) => `/frames/${FRAME_SET}/${String(i).padStart(3, '0')}.webp`

// No-JS fallback picture
const HERO = '/images/jpinfra-hero.webp'

const WORDMARK = 'Codename Endgame — North Garden City'
const VIDEO_END = 10 // timeline units; the footage finishes here
// The footage plays to its very last frame — the street-level shot that IS the Home
// page's hero (same render, same framing) — and Home takes over on that exact frame.
// So the video doesn't cut away to a different-looking picture, and the picture isn't
// shown twice: the intro never holds on it, and its own chrome, captions and grading
// have all faded away by then, leaving only the frame Home continues from.
const CUT = VIDEO_END
const TOTAL = CUT + 0.4 // a short tail so the hand-off fires before the scroll runs out
const CLEAR_FROM = CUT - 1.4 // chrome and grading fade out from here to the last frame

// Captions are timed to the footage — Aerial_Final.mp4 as scripts/build-frames.mjs cuts it,
// without the grey haze inside the cloud bank (timeline units, 10 = end of clip):
// clouds → the clear city (2.2–4.2) → the tower's crowns rise (4.5–6.5) → full tower → street.
// Read together, the two make one line: "Every great story / deserves a grand finale": the
// first over the city, gone before the tower appears; the second as the tower rises. A
// chapter can carry a small `eyebrow` label above its title; these two don't.
const CHAPTERS = [
  { n: '01', title: 'Every\ngreat story', at: 2.2, until: 3.8 },
  { n: '02', title: 'Deserves\na grand finale', at: 4.8, until: 8.4 },
]
const LAST_FRAME = Math.round((CUT / VIDEO_END) * (FRAME_COUNT - 1))
// Enter opens the intro once this many leading frames are in (the opening scroll:
// title lift-off and the first city pass) — the rest keep streaming in behind it,
// well ahead of where the visitor has scrolled to.
const READY_AFTER = 32

// `onEndChange(true)` fires once the scroll reaches the hero frame (and false when
// scrolling back up) — the page shows its navigation only there.
export default function CinematicIntro({ onEndChange }) {
  const rootRef = useRef(null)
  const onEndRef = useRef(onEndChange)
  useEffect(() => {
    onEndRef.current = onEndChange
  }, [onEndChange])
  const canvasRef = useRef(null)
  const gate = useRef({ revealed: false })

  // Opens the intro once the frames are loaded, the logo has drawn AND the visitor
  // has pressed Enter, whichever comes last.
  const tryReveal = useCallback(() => {
    const g = gate.current
    const root = rootRef.current
    if (g.revealed || !g.ready || !g.drawn || !g.entered || !root) return
    g.revealed = true

    const q = gsap.utils.selector(root)
    const unlock = () => {
      document.documentElement.classList.remove('jp-lock')
      ScrollTrigger.refresh()
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // no scroll journey: the composed end frame is shown at once, navigation with it
      const done = () => {
        unlock()
        onEndRef.current?.(true)
      }
      gsap.to(q('.js-loader'), { autoAlpha: 0, duration: 0.6, onComplete: done })
      gsap.set(q('.js-letter, .js-title-rule, .js-cue-in'), { opacity: 1, scaleX: 1 })
      return
    }

    // The footage opens out of the middle of the screen: a small rounded window
    // grows to full bleed, starting the instant Enter is pressed. Around it, the navy
    // preloader gives way to a dimmed, blurred still of the footage's first frame, so
    // the window opens out of the same dusk sky rather than a flat colour.
    const stage = q('.js-stage')
    const finish = () => {
      gsap.set(q('.js-loader'), { autoAlpha: 0 })
      gsap.set(stage, { clearProps: 'clipPath,zIndex' })
      g.open = true
      unlock()
    }
    gsap.set(stage, { zIndex: 20 })
    gsap
      .timeline()
      // fade only — no movement, so nothing shifts while the screen goes full screen
      .to(q('.js-load-inner'), { opacity: 0, duration: 0.4, ease: 'power1.in' }, 0)
      .to(q('.js-loader-sky'), { opacity: 1, duration: 0.7, ease: 'power1.out' }, 0)
      // explicit from/to: the browser shortens a computed inset() value, which GSAP
      // would then mis-pair against the end value
      .fromTo(
        stage,
        { clipPath: 'inset(50% 50% 50% 50% round 28px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1.5, ease: 'expo.inOut', immediateRender: true },
        0.05,
      )
      // scrolling unlocks as soon as the window is fully open; the title finishes in its own time
      .call(finish, null, 1.6)
      .fromTo(q('.js-settle'), { scale: 1.22 }, { scale: 1, duration: 2.6, ease: 'expo.out' }, 0.05)
      .fromTo(
        q('.js-letter'),
        { opacity: 0, yPercent: 60, filter: 'blur(14px)' },
        { opacity: 1, yPercent: 0, filter: 'blur(0px)', duration: 1.8, ease: 'expo.out', stagger: 0.07 },
        0.85,
      )
      .fromTo(q('.js-title-rule'), { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: 'expo.inOut' }, '<0.6')
      .fromTo(q('.js-cue-in'), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, '<0.5')
  }, [])

  const onReady = useCallback(() => {
    gate.current.ready = true
    tryReveal()
  }, [tryReveal])

  // Logo drawn: the Enter button appears
  const onDrawn = useCallback(() => {
    gate.current.drawn = true
    const btn = rootRef.current?.querySelector('.js-enter')
    if (btn) gsap.to(btn, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out' })
    tryReveal()
  }, [tryReveal])

  // Enter: full screen where the browser allows it (it needs this click), then open the intro.
  // If the footage is still downloading, the button pulses quietly until it's ready.
  const onEnter = useCallback((e) => {
    const g = gate.current
    if (g.entered) return
    g.entered = true
    e.currentTarget.setAttribute('aria-busy', 'true')
    const el = document.documentElement
    const request = el.requestFullscreen || el.webkitRequestFullscreen
    try {
      request?.call(el, { navigationUI: 'hide' })?.catch?.(() => {})
    } catch {
      /* full screen refused or unsupported (iPhone Safari): carry on without it */
    }
    tryReveal()
  }, [tryReveal])

  const scrub = useFrameScrub(canvasRef, { count: LAST_FRAME + 1, src: frameSrc, readyAfter: READY_AFTER, onReady })

  // Hold the page at the top, scroll locked, until the visitor enters.
  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    document.documentElement.classList.add('jp-lock')
    return () => {
      document.documentElement.classList.remove('jp-lock')
    }
  }, [])

  // ScrollTrigger ignores resizes while in full screen, so the pinned intro would keep its
  // pre-full-screen height (a black band below). Re-measure on entering/leaving full screen
  // and on any resize made while in it.
  useEffect(() => {
    const inFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement)
    // Not while the preloader is still on screen or opening: re-measuring the pin then
    // makes the picture jump. Opening re-measures once it's done (unlock).
    const refresh = gsap
      .delayedCall(0.15, () => gate.current.open && ScrollTrigger.refresh())
      .pause()
    const onFullscreenChange = () => refresh.restart(true)
    // While the preloader is up, a taller/shorter screen (going full screen) would snap
    // the centred logo and button to the new centre; glide them there instead.
    let lastHeight = window.innerHeight
    const onResize = () => {
      const delta = window.innerHeight - lastHeight
      lastHeight = window.innerHeight
      const inner = rootRef.current?.querySelector('.js-load-inner')
      if (delta && inner && !gate.current.open) {
        gsap.fromTo(
          inner,
          { y: gsap.getProperty(inner, 'y') - delta / 2 },
          { y: 0, duration: 0.7, ease: 'power3.out', overwrite: 'auto' },
        )
      }
      if (inFullscreen()) refresh.restart(true)
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    document.addEventListener('webkitfullscreenchange', onFullscreenChange)
    window.addEventListener('resize', onResize)
    return () => {
      refresh.kill()
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  // Scroll choreography
  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined

    ScrollTrigger.config({ ignoreMobileResize: true })
    ScrollTrigger.clearScrollMemory('manual') // ScrollTrigger keeps its own scroll memory too
    const mm = gsap.matchMedia(root)

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const proxy = { p: 0 }
      let ended = false
      let atEnd = false

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root,
          start: 'top top',
          // same scroll pace as the full 12-unit journey, for the shorter cut
          end: () => `+=${window.innerHeight * (window.innerWidth < 768 ? 4.4 : 5.2) * (TOTAL / 12)}`,
          pin: true,
          scrub: 1,
          invalidateOnRefresh: true,
        },
        onUpdate() {
          // After the end, ScrollTrigger's resize refresh briefly replays the timeline from
          // 0; the final state must not follow it.
          if (ended) return
          const t = this.time()
          if (t >= CUT !== atEnd) {
            atEnd = !atEnd
            onEndRef.current?.(atEnd)
          }
          // One-way journey: once the scrub has settled on the last frame, scrolling
          // is locked for good. Only a reload starts the intro again.
          if (!ended && this.progress() >= 0.999) {
            ended = true
            document.documentElement.classList.add('jp-end-lock')
          }
        },
      })
      // If the viewport changes while locked (resize, full screen), stay on the final frame.
      const holdEnd = () => {
        if (ended && tl.scrollTrigger) window.scrollTo(0, tl.scrollTrigger.end)
      }
      ScrollTrigger.addEventListener('refresh', holdEnd)
      tl.set({}, {}, TOTAL)

      // Footage
      tl.to(proxy, { p: 1, duration: CUT, onUpdate: () => scrub.setProgress(ended ? 1 : proxy.p) }, 0)

      // Opening: wordmark lifts away
      tl.to('.js-cue', { opacity: 0, duration: 0.4 }, 0)
      tl.to('.js-title', { yPercent: -40, opacity: 0, duration: 1.7, ease: 'power2.in' }, 0.15)
      tl.to('.js-title-shade', { opacity: 0, duration: 1.7 }, 0.15)
      tl.fromTo('.js-chrome', { opacity: 0 }, { opacity: 1, duration: 0.8 }, 1.4)

      // Chapters
      CHAPTERS.forEach((c, i) => {
        const el = `.js-ch-${i}`
        tl.fromTo(
          `${el} .js-line`,
          { opacity: 0, yPercent: 110 },
          { opacity: 1, yPercent: 0, duration: 0.8, ease: 'power3.out', stagger: 0.12 },
          c.at,
        )
        if (c.eyebrow) tl.fromTo(`${el} .js-ch-rule`, { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: 'power2.out' }, c.at)
        tl.to(el, { opacity: 0, y: -24, duration: 0.7, ease: 'power2.in' }, c.until)
      })
      tl.fromTo('.js-floor', { opacity: 0.35 }, { opacity: 1, duration: 1.2 }, CHAPTERS[0].at - 0.4)

      // Closing: the intro's own chrome and colour grading clear away, so the last
      // frame on screen is the plain footage — exactly the picture Home continues with.
      tl.to('.js-chrome, .js-floor, .js-grade', { opacity: 0, duration: CUT - CLEAR_FROM, ease: 'power1.inOut' }, CLEAR_FROM)

      return () => {
        ScrollTrigger.removeEventListener('refresh', holdEnd)
        document.documentElement.classList.remove('jp-end-lock')
        tl.scrollTrigger?.kill()
        tl.kill()
      }
    })

    // Reduced motion: no pin, no scrub — the last frame, handed straight on to the page.
    mm.add('(prefers-reduced-motion: reduce)', () => {
      scrub.setProgress(1)
      gsap.set('.js-title, .js-title-shade, .js-cue', { autoAlpha: 0 })
      gsap.set('.js-chrome, .js-floor', { opacity: 1 })
    })

    return () => mm.revert()
  }, [scrub])

  return (
    <section ref={rootRef} id="home" aria-label="JP INFRA" className="relative h-svh w-full overflow-hidden bg-[#171713]">
      {/* Stage: everything the visitor sees once inside. On Enter it opens out of the
          middle of the screen (clip-path), over the preloader. */}
      <div className="js-stage absolute inset-0">
      {/* Footage — frame sequence scrubbed by scroll */}
      <div className="absolute inset-0">
        <canvas ref={canvasRef} className="js-settle block h-full w-full will-change-transform" aria-hidden="true" />
      </div>

      {/* Grade: warm vignette, legibility floor */}
      <div
        className="js-grade pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 130% 105% at 50% 45%, transparent 60%, rgba(23,23,19,.38) 100%)' }}
      />
      <div
        className="js-title-shade pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 55% 38% at 50% 50%, rgba(23,23,19,.42), transparent 75%)' }}
      />
      <div
        className="js-floor pointer-events-none absolute inset-x-0 bottom-0 h-[55svh] opacity-35"
        style={{ background: 'linear-gradient(to top, rgba(23,23,19,.78) 0%, rgba(23,23,19,.38) 45%, transparent 100%)' }}
      />
      <div
        className="js-grade pointer-events-none absolute inset-x-0 top-0 h-[22svh]"
        style={{ background: 'linear-gradient(to bottom, rgba(23,23,19,.45), transparent)' }}
      />

      {/* Persistent chrome: brand */}
      <div className="js-chrome pointer-events-none absolute left-[clamp(20px,5vw,72px)] top-[clamp(20px,4svh,40px)] opacity-0">
        <div className="jp-logo-shadow">
          <Logo className="w-[clamp(112px,9vw,150px)]" />
        </div>
      </div>

      {/* Scene 1 — the project's logo over the clouds (rises in on Enter, lifts away on scroll) */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="js-title flex flex-col items-center will-change-transform">
          <h1 className="m-0" aria-label={WORDMARK}>
            <span className="js-letter jp-logo-shadow block opacity-0" aria-hidden="true">
              <Logo className="w-[clamp(260px,40vw,680px)]" />
            </span>
          </h1>
          <span className="js-title-rule mt-[clamp(18px,3svh,32px)] block h-px w-[clamp(64px,10vw,140px)] origin-center scale-x-0 bg-[#C6A46A]/80" />
        </div>
      </div>

      <div className="js-cue pointer-events-none absolute inset-x-0 bottom-[clamp(24px,4.5svh,48px)] flex justify-center" aria-hidden="true">
        <div className="js-cue-in flex flex-col items-center gap-3 opacity-0">
          <span className="jp-meta">Scroll to discover</span>
          <span className="jp-cue" />
        </div>
      </div>

      {/* Chapters */}
      {CHAPTERS.map((c, i) => (
        <Caption key={c.n} className={`js-ch-${i}`} eyebrow={c.eyebrow && `${c.n} — ${c.eyebrow}`} title={c.title} />
      ))}
      </div>

      {/* Preloader */}
      <div className="js-loader absolute inset-0 z-10 flex items-center justify-center overflow-hidden bg-navy-950">
        {/* dusk backdrop for the opening (see tryReveal); the frame is already cached */}
        <img
          src={frameSrc(0)}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="js-loader-sky pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-0 [filter:blur(28px)_brightness(0.5)_saturate(1.15)]"
        />
        {/* logo and button share one width, so their edges line up */}
        <div className="js-load-inner relative flex w-[clamp(260px,20vw,300px)] flex-col items-center gap-6">
          <LogoDraw className="w-full text-[#F3EBDD]" onDone={onDrawn} />
          <button type="button" onClick={onEnter} className="js-enter jp-enter btn-fill invisible mt-4 w-full opacity-0" style={{ transform: 'translateY(10px)', '--btn-fill-color': '#ffffff' }}>
            Enter Full Screen
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <noscript>
        <img src={HERO} alt="" className="absolute inset-0 h-full w-full object-cover" />
      </noscript>
    </section>
  )
}

function Caption({ className, eyebrow, title, large = false }) {
  return (
    <div
      className={`${className} pointer-events-none absolute left-[clamp(20px,6vw,96px)] right-[clamp(20px,6vw,96px)] bottom-[clamp(116px,17svh,180px)] max-w-[40rem]`}
    >
      {eyebrow && (
        <div className="mb-5 flex items-center gap-4 overflow-hidden">
          <span className="js-ch-rule block h-px w-10 origin-left scale-x-0 bg-[#C6A46A]" />
          <span className="js-line jp-meta inline-block opacity-0">{eyebrow}</span>
        </div>
      )}
      <h2 className={large ? 'jp-headline jp-headline--lg' : 'jp-headline'}>
        {title.split('\n').map((line) => (
          <span key={line} className="block overflow-hidden pb-[0.08em]">
            <span className="js-line inline-block opacity-0">{line}</span>
          </span>
        ))}
      </h2>
    </div>
  )
}
