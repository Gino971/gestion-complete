import { copyFile, cp } from 'node:fs/promises'
const base = new URL('../', import.meta.url)
for (const [source, target] of [['legacy/build/pdf.min.mjs', 'pdf.mjs'], ['legacy/build/pdf.worker.min.mjs', 'pdf.worker.mjs'], ['LICENSE', 'PDFJS-LICENSE']]) {
  await copyFile(new URL(`node_modules/pdfjs-dist/${source}`, base), new URL(`frontend/rotation-tools/vendor/${target}`, base))
}

for (const directory of ['cmaps', 'standard_fonts', 'wasm']) {
  await cp(new URL(`node_modules/pdfjs-dist/${directory}/`, base), new URL(`frontend/rotation-tools/vendor/${directory}/`, base), { recursive: true })
}
