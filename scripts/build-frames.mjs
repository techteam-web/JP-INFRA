// Builds the intro's scroll-scrubbed image sequence from public/video/Aerial_Final.mp4 into
// public/frames/wide and public/frames/portrait. Re-run after replacing the clip or the
// closing render:
//   node scripts/build-frames.mjs
//
// Why frames and not the video: seeking a <video> costs 15–40 ms a frame and judders, so
// CinematicIntro draws a decoded still to a canvas instead (see src/hooks/useFrameScrub.js).
//
// Wide screens get the full 1920×1080 frame. Portrait screens get a 1080×1080 centre crop —
// same sharpness, a third less weight, and all they ever show is the middle anyway.
//
// The last frame is not taken from the clip: it is public/images/last render.webp, the
// finished render of that same shot. The intro hands off to Home on that exact frame, so it
// has to be the picture Home itself shows — anything else cuts away to a different image.
// After changing it, set FRAME_COUNT in src/components/CinematicIntro.jsx to the count
// printed at the end.
//
// The clip is the client's Aerial_Final.mp4, made for the new Elevation render: it ends on
// that render's own framing, and the closing frame is the render itself (also Home's
// picture, src/assets/home-hero.webp). Needs ffmpeg on the PATH.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs'

const VIDEO = 'public/video/Aerial_Final.mp4'
const CLOSER = 'public/images/last render.webp'
const WIDE = 'public/frames/wide'
const PORTRAIT = 'public/frames/portrait'

const WIDE_SIZE = [1920, 1080]
const PORTRAIT_SIZE = [1080, 1080]
const QUALITY = 80 // webp; the sequence streams in while the visitor scrolls, so weight counts

// Left out of the clip: frames SKIP.from up to (not including) SKIP.to, where the camera is
// inside the cloud bank and the picture is a featureless grey haze. Either side is joined by
// a dissolve of SKIP.fade frames, from the clouds closing in to the clear shot after them.
const SKIP = { from: 42, to: 52, fade: 6 }

const run = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' })

// scale up until the frame covers the box, then take the middle of it
const cover = ([w, h]) => `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`

// the clip with the haze cut out and the two sides dissolved together, then sized: the
// frames before the dissolve, the dissolve itself (the last SKIP.fade frames before the cut
// blended step by step into the first SKIP.fade after it), and the rest. Built from trim /
// blend / concat rather than xfade, so older ffmpeg builds manage it too.
const clip = (size) => {
  const { from, to, fade } = SKIP
  const cut = (a, b) => `trim=start_frame=${a}${b ? `:end_frame=${b}` : ''},setpts=PTS-STARTPTS`
  return (
    `[0:v]split=4[s1][s2][s3][s4];` +
    `[s1]${cut(0, from - fade)}[a];[s2]${cut(from - fade, from)}[x1];` +
    `[s3]${cut(to, to + fade)}[x2];[s4]${cut(to + fade)}[b];` +
    `[x1][x2]blend=all_expr='A*(1-(N+1)/${fade + 1})+B*((N+1)/${fade + 1})'[x];` +
    `[a][x][b]concat=n=3:v=1:a=0,${cover(size)}[v]`
  )
}

function build(dir, size) {
  if (existsSync(dir)) rmSync(dir, { recursive: true })
  mkdirSync(dir, { recursive: true })
  run(['-i', VIDEO, '-filter_complex', clip(size), '-map', '[v]', '-c:v', 'libwebp', '-quality', String(QUALITY),
    '-compression_level', '6', '-start_number', '0', `${dir}/%03d.webp`])

  // the closing frame comes from the render, at a little more quality: it is the one frame
  // that is held on screen while the intro hands over
  const count = readdirSync(dir).length
  const last = String(count - 1).padStart(3, '0')
  run(['-i', CLOSER, '-vf', cover(size), '-c:v', 'libwebp', '-quality', '88',
    '-compression_level', '6', `${dir}/${last}.webp`])
  return count
}

for (const [dir, size] of [[WIDE, WIDE_SIZE], [PORTRAIT, PORTRAIT_SIZE]]) {
  const count = build(dir, size)
  console.log(`${dir}: ${count} frames, ${size.join('×')}, closing frame from ${CLOSER}`)
}
