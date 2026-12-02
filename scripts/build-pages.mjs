import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
const base = new URL('../', import.meta.url), source = new URL('frontend/', base), output = new URL('dist-web/', base)
await rm(output, { recursive: true, force: true });await mkdir(output, { recursive: true })
for (const entry of await readdir(source, { withFileTypes: true })) {
  const name = entry.name
  if (entry.isDirectory() && ['lib', 'build', 'rotation-tools'].includes(name)) {
    await cp(new URL(name + '/', source), new URL(name + '/', output), { recursive: true, filter: file=>!file.endsWith('.map') && !file.endsWith('.DS_Store') })
  } else if (entry.isFile() && (/\.(html|css|js)$/.test(name) || name === 'manifest.json') && !['preload.js', 'main.cjs'].includes(name)) {
    await cp(new URL(name, source), new URL(name, output))
  }
}
// Site visitors import their own player lists and backups on their own device.
await writeFile(new URL('build/defaults/joueurs_club.json', output), '[]\n')
await writeFile(new URL('.nojekyll', output), '')
console.log('GitHub Pages site prepared in dist-web/.')
