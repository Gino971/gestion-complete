const fs = require('node:fs/promises')
const path = require('node:path')

function pdfBuffer (bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 5 || bytes.byteLength > 20 * 1024 * 1024) throw new Error('PDF invalide ou trop volumineux.')
  const buffer = Buffer.from(bytes)
  if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('Le fichier doit être un PDF.')
  return buffer
}

async function openGeneratedPDF ({ bytes, filename }, { openPath, temporaryDirectory }) {
  const buffer = pdfBuffer(bytes)
  const directory = await fs.mkdtemp(path.join(temporaryDirectory, 'gestion-fiches-'))
  try {
    const file = path.join(directory, path.basename(filename || 'fiches-joueurs.pdf'))
    await fs.writeFile(file, buffer, { mode: 0o600 })
    const error = await openPath(file)
    if (error) throw new Error('Impossible d’ouvrir le PDF : ' + error)
    return { directory, file }
  } catch (error) {
    await fs.rm(directory, { recursive: true, force: true })
    throw error
  }
}
module.exports = { pdfBuffer, openGeneratedPDF }
