// Short contact, resonant key bed, then the softer release of the switch.
// Generate a few variations once, on the visitor's first gesture.
function switchSample(context, pitch, heavy) {
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, Math.ceil(rate * 0.114), rate)
  const pcm = buffer.getChannelData(0)
  const body = 2 * Math.PI * (heavy ? 132 : 248) * pitch
  let noise = 0
  for (let i = 0; i < pcm.length; i++) {
    const t = i / rate
    const up = t - (heavy ? 0.064 : 0.041)
    const attack = Math.min(1, t * 1900)
    noise = noise * 0.44 + Math.random() - 0.5
    const knock = Math.sin(body * t) * 0.14 + Math.sin(body * 1.69 * t) * 0.074
    const chirp =
      Math.sin(
        2 * Math.PI * (heavy ? 486 : 1160) * pitch * t +
          2.1 * Math.exp(-t * 85),
      ) * 0.062
    const click = noise * 0.45 + Math.sin(body * 6.8 * t) * 0.1
    pcm[i] =
      attack *
      (knock * Math.exp(-t * 67) +
        click * Math.exp(-t * 295) +
        chirp * Math.exp(-t * 41))
    if (up > 0)
      pcm[i] +=
        (noise * 0.25 + 0.071 * Math.sin(body * 3.16 * up)) *
        Math.exp(-up * 182)
  }
  return buffer
}

export function keyboardSound() {
  let context
  try {
    context = new AudioContext({ latencyHint: 'interactive' })
    context.resume().catch(() => {})
    const keys = [0.94, 1.04, 0.87, 1.13, 1].map((pitch, i) =>
      switchSample(context, pitch, i === 4),
    )
    const output = context.createGain()
    output.gain.value = 0.44
    output.connect(context.destination)
    let count = 0
    return {
      play(heavy = false) {
        if (document.hidden || context.state === 'closed') return
        const source = context.createBufferSource()
        source.buffer = keys[heavy ? 4 : count++ % 4]
        source.playbackRate.value = 0.964 + Math.random() * 0.075
        source.connect(output)
        source.start()
      },
      close() {
        output.gain.setTargetAtTime(0, context.currentTime, 0.006)
        setTimeout(() => context.close().catch(() => {}), 40)
      },
    }
  } catch {
    // An audio policy or an unavailable device must never block entry.
    context?.close().catch(() => {})
    return null
  }
}
