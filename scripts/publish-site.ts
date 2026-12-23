/*
 * Puts the built site online at the address in data/project.json (site.url), a GitHub Pages address:
 * https://<account>.github.io/<repository>. It replaces the "gh-pages" branch of that repository.
 * Only the finished pages are sent: no notes, plans or other project files.
 */
import { execFileSync, execSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { project } from '../src/data'

const match = /^https:\/\/([\w-]+)\.github\.io\/([\w.-]+)$/.exec(project.site.url ?? '')
if (!match) {
  console.error('✖ data/project.json → site.url is not a GitHub Pages address, so this command cannot publish the site.')
  process.exit(1)
}
const [, account, repository] = match as unknown as [string, string, string]
const remote = `https://github.com/${account}/${repository}.git`
const out = 'dist-site'

execSync(`npm run validate && npx tsc -b && npx vite build --outDir ${out} --emptyOutDir --logLevel warn`, {
  stdio: 'inherit',
  env: { ...process.env, SITE_BASE: `/${repository}/`, VITE_CONFIG_NATIVE_IGNORE_WARNING: 'true' },
})
if (!existsSync(`${out}/index.html`)) throw new Error('The build left no index.html')
// Without this file GitHub would run the pages through its own site builder.
writeFileSync(`${out}/.nojekyll`, '')
if (process.argv.includes('--build-only')) process.exit(0)

const git = (...args: string[]) => execFileSync('git', ['-C', out, ...args], { stdio: 'inherit' })
git('init', '--quiet', '--initial-branch=gh-pages')
git('add', '--all')
git('-c', `user.name=${account}`, '-c', `user.email=${account}@users.noreply.github.com`, 'commit', '--quiet', '-m', 'Publish site')
git('push', '--force', remote, 'gh-pages')
console.log(`\n✔ Sent. The site is at ${project.site.url}/ in a minute or two.`)
