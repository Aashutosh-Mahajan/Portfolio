// Crossfade the resonant air and sustained partials under each shot.
// One transient bus carries both the chapter changes and the four-note reply.
export function soundtrack() {
  const ctx = new AudioContext()
  const out = ctx.createGain()
  out.gain.value = 0
  out.connect(ctx.destination)
  const tones = []
  let score = -1,
    lastBeat = -1,
    echo = null
  const bed = ctx.createGain()
  bed.connect(out)
  const scenes = [
    // air cutoff, resonance, wind, bed
    [390, 0.55, 0.044, 0.88],
    [670, 1.54, 0.018, 0.78],
    [210, 0.66, 0.025, 0.63],
    [1040, 0.9, 0.032, 0.74],
    [520, 1.03, 0.055, 0.88],
    [186, 0.43, 0.009, 0.42],
    [1480, 2.4, 0.014, 0.61],
    [285, 0.83, 0.012, 0.39],
  ]
  const spatial = ctx.createStereoPanner()
  spatial.connect(bed)
  let sampled = -1
  const steps = [
    [0, 7, 12, 15, 26],
    [0, 5, 12, 20, 24],
    [-2, 5, 10, 17, 26],
    [-5, 2, 7, 14, 19],
    [-4, 3, 8, 15, 24],
    [0, 7, 12, 19, 26],
    [-3, 4, 11, 16, 23],
    [-5, 2, 7, 14, 22],
  ]
  function oscillator(freq, vol, pan, bus = out) {
    const voice = ctx.createOscillator(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    voice.frequency.value = freq
    gain.gain.value = vol
    voice.connect(gain).connect(stereo).connect(bus)
    voice.start()
    return { voice, gain }
  }
  for (let i = 0; i < 5; i++) {
    const layer = []
    for (const side of [-1, 1]) {
      const { voice, gain } = oscillator(
        55 * 2 ** (steps[0][i] / 12),
        0.057 / (1 + i * 0.4),
        side * 0.55,
        bed,
      )
      voice.detune.value = side * (2 + i)
      const breath = ctx.createOscillator(),
        depth = ctx.createGain()
      breath.frequency.value = 0.06 + i * 0.024
      depth.gain.value = gain.gain.value * 0.65
      breath.connect(depth).connect(gain.gain)
      breath.start()
      layer.push(voice)
    }
    tones.push(layer)
  }
  const wind = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate)
  const samples = wind.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource(),
    level = ctx.createGain()
  src.buffer = wind
  src.loop = true
  // Two filtered paths share the same noise source. Fade the outgoing air
  // while opening the incoming one, including during rapid direction changes.
  let current = 0
  const air = [0, 1].map(() => {
    const filter = ctx.createBiquadFilter(),
      mix = ctx.createGain()
    mix.gain.value = 0
    src.connect(filter).connect(mix).connect(level)
    return { filter, mix }
  })
  level.connect(spatial)
  level.gain.value = 0.034
  src.start()
  function strike(t, frequency, volume, duration) {
    const { voice, gain } = oscillator(frequency, 0.0001, 0, spatial)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + duration * 0.18)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    voice.frequency.exponentialRampToValueAtTime(
      frequency * 0.49,
      t + duration * 0.74,
    )
    voice.stop(t + duration + 0.01)
  }
  function phrase(count, start) {
    const bus = ctx.createGain()
    bus.connect(out)
    echo = bus
    for (let i = 0; i < count; i++) {
      const hz = [293.66, 440, 392, 587.33][i]
      for (const [partial, amp, pan] of [
        [1, 0.122, -0.22],
        [2, 0.035, 0.3],
        [3, 0.011, 0.1],
      ]) {
        const { voice, gain } = oscillator(hz * partial, 0.0001, pan, bus)
        const t = start + i * 0.53
        gain.gain.setValueAtTime(0.0001, t)
        gain.gain.exponentialRampToValueAtTime(amp, t + 0.034)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.7 / partial)
        voice.stop(t + 2.88)
      }
    }
  }
  function change(i) {
    if (score === i) return
    const first = score < 0
    score = i
    lastBeat = -1
    const t = ctx.currentTime
    tones.forEach((layer, k) =>
      layer.forEach((v) =>
        v.frequency.setTargetAtTime(55 * 2 ** (steps[i][k] / 12), t, 0.36),
      ),
    )
    const [cutoff, q, windLevel, volume] = scenes[i]
    air[current].mix.gain.setTargetAtTime(0, t, 0.24)
    current = 1 - current
    const { mix, filter } = air[current]
    mix.gain.setTargetAtTime(1, t, 0.24)
    level.gain.setTargetAtTime(windLevel, t, 0.32)
    const finale = i === 5
    echo?.gain.setTargetAtTime(0, t, 0.06)
    echo = null
    bed.gain.cancelScheduledValues(t)
    bed.gain.setTargetAtTime(finale ? 0.035 : volume * 0.5, t, 0.13)
    bed.gain.setTargetAtTime(volume, t + (finale ? 1.7 : 0.33), 0.54)
    filter.Q.setTargetAtTime(q, t, 0.31)
    filter.frequency.cancelScheduledValues(t)
    filter.frequency.setTargetAtTime(cutoff * 1.75, t, 0.21)
    filter.frequency.setTargetAtTime(cutoff, t + 0.56, 0.54)
    if (!first) strike(t, 82, 0.079, 1.94)
    if (i === 0 || finale)
      phrase(finale ? 4 : 3, t + (first ? 0.28 : finale ? 0.85 : 0.53))
  }
  return {
    change,
    move(angle, rush, depth, clock, still) {
      const t = ctx.currentTime
      if (t - sampled < 0.045) return
      sampled = t
      if (score < 0) return
      // Track the ventricular motion even after a pause or a reverse crossing.
      if (score === 7 && !still && rush < 0.14) {
        const beat = Math.floor(clock * 1.12 - 0.3)
        if (beat !== lastBeat && lastBeat >= 0) {
          strike(t, 98, 0.092, 0.18)
          strike(t + 0.235, 122, 0.056, 0.135)
        }
        lastBeat = beat
      }
      spatial.pan.setTargetAtTime(
        0.64 * Math.sin(angle + depth * 0.66),
        t,
        0.12,
      )
      level.gain.setTargetAtTime(scenes[score][2] + 0.105 * rush, t, 0.11)
    },
    play() {
      ctx.resume()
      out.gain.setTargetAtTime(0.69, ctx.currentTime, 0.35)
    },
    close() {
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.04)
      setTimeout(() => ctx.close(), 280)
    },
  }
}
