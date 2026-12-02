import { readFile, writeFile } from 'node:fs/promises'

const version = process.argv[2]
if (!/^\d+\.\d+\.\d+$/.test(version || '')) {
  throw new Error('Usage : npm run version:set -- 1.1.5')
}
const root = new URL('../', import.meta.url)
for (const name of ['package.json', 'frontend/package.json', 'package-lock.json']) {
  const file = new URL(name, root)
  const data = JSON.parse(await readFile(file, 'utf8'))
  data.version = version
  if (data.packages?.['']) data.packages[''].version = version
  await writeFile(file, JSON.stringify(data, null, 2) + '\n')
}
const appFile = new URL('frontend/app.js', root)
let app = await readFile(appFile, 'utf8')
app = app.replace(/const APP_VERSION = '[^']+'/, `const APP_VERSION = '${version}'`)
app = app.replace(/(from '\.[^']+\?v=)[^']+/g, (_, prefix) => prefix + version)
await writeFile(appFile, app)
const indexFile = new URL('frontend/index.html', root)
const index = (await readFile(indexFile, 'utf8')).replace(/\?v=[\d.]+/g, `?v=${version}`)
await writeFile(indexFile, index)
console.log(`Version ${version} synchronisée dans les paquets et les ressources web.`)
