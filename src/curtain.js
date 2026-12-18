// Run outside the React tree so the two pages never share styles or render loops.
// The aperture starts and ends at the small orbit on the professional page.
export function curtain() {
  const reduced =
    !Element.prototype.animate ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  const mask = document.createElement('div')
  const disc = document.createElement('div')
  mask.setAttribute('aria-hidden', 'true')
  mask.style.cssText =
    'position:fixed;inset:0;overflow:hidden;z-index:2147483646;touch-action:none;overscroll-behavior:none;cursor:wait'
  disc.style.cssText = `position:absolute;width:240px;height:240px;border-radius:50%;
    background:#000;box-shadow:0 0 0 .8px #fff1ce,0 0 4px #ff6449,0 0 16px #ff232290,0 0 45px #ff3c292d`
  mask.appendChild(disc)
  document.body.appendChild(mask)
  const prevent = (e) => e.preventDefault()
  mask.addEventListener('wheel', prevent, { passive: false })

  let dolly
  function aperture(reverse) {
    const rect = document.querySelector('.orbit-icon')?.getBoundingClientRect()
    const x = rect ? rect.x + rect.width / 2 : innerWidth * 0.5
    const y = rect ? rect.y + rect.height / 2 : innerHeight * 0.5
    disc.style.left = x - 120 + 'px'
    disc.style.top = y - 120 + 'px'
    const reach =
      Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) /
      120
    const stage = document.querySelector('.hero')
    if (stage) {
      const bounds = stage.getBoundingClientRect()
      const origin = x - bounds.x + 'px ' + (y - bounds.y) + 'px'
      dolly = stage.animate(
        [
          { transform: 'scale(1)', transformOrigin: origin, opacity: 1 },
          { transform: 'scale(1.13)', transformOrigin: origin, opacity: 0.42 },
        ],
        {
          duration: reverse ? 780 : 690,
          easing: 'cubic-bezier(.46,0,.64,.68)',
          fill: 'both',
          direction: reverse ? 'reverse' : 'normal',
        },
      )
    }
    return disc.animate(
      [
        { transform: 'scale(.075)', opacity: 0 },
        { transform: 'scale(.18)', opacity: 1, offset: 0.11 },
        { transform: 'scale(' + reach * 1.1 + ')', opacity: 1 },
      ],
      {
        duration: reverse ? 780 : 690,
        fill: 'both',
        direction: reverse ? 'reverse' : 'normal',
        easing: 'cubic-bezier(.54,.08,.76,.58)',
      },
    ).finished
  }

  return {
    async close(entering) {
      if (!reduced && entering) await aperture(false)
      mask.style.background = 'black'
      disc.style.display = 'none'
      if (!reduced && !entering)
        await mask.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 410,
          easing: 'ease-in',
        }).finished
    },
    async open(entering) {
      if (reduced) return
      if (entering) {
        await mask.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 215 })
          .finished
      } else {
        mask.style.background = 'transparent'
        disc.style.display = 'block'
        await aperture(true)
      }
    },
    remove: () => {
      dolly?.cancel()
      mask.remove()
    },
  }
}
