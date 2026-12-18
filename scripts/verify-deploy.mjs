import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { env } from 'node:process'

// The page loads its styles from a JS string. A detached CSS asset can exist
// on disk yet never be requested when arriving directly at /experience/.
for (const page of ['index.html', 'experience/index.html']) {
  const html = readFileSync('dist/' + page, 'utf8')
  if (!html.includes('type="module"')) throw new Error('Missing entry for ' + page)
}

const hasIntro = readdirSync('dist/assets').some((file) => {
  if (!file.endsWith('.js')) return false
  const script = readFileSync('dist/assets/' + file, 'utf8')
  return ['.entry-mark', '.opening-status', '.type-card', '@keyframes scan-edge'].every(
    (selector) => script.includes(selector),
  )
})
if (!hasIntro) throw new Error('The immersive opening styles were not bundled')

const commit = /^[a-f0-9]{40}$/i.test(env.COMMIT_REF ?? '') ? env.COMMIT_REF : null
writeFileSync('dist/version.json', JSON.stringify({ commit }) + '\n')
console.log('Portfolio and opening styles verified', commit ?? '(local build)')
