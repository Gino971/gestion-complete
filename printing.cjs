const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')
const execFile = promisify(require('node:child_process').execFile)

function pdfBuffer (bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 5 || bytes.byteLength > 20 * 1024 * 1024) throw new Error('PDF invalide ou trop volumineux.')
  const buffer = Buffer.from(bytes)
  if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('Le fichier doit être un PDF.')
  return buffer
}

function jobIdentifier (stdout, printer) {
  // macOS may localize lp output using system preferences even with LC_ALL=C.
  return String(stdout || '').split(/\s+/).find(token => token.startsWith(printer + '-') && /^\d+$/.test(token.slice(printer.length + 1))) || null
}

// CUPS accepts the original PDF directly. No print panel, embedded PDF viewer,
// conversion to images or application-specific paper-size calculation is involved.
function createDirectPrinter ({ listPrinters, run = execFile, platform = process.platform }) {
  return async ({ bytes, printer, copies = 1 }) => {
    if (!['darwin', 'linux'].includes(platform)) throw new Error('Impression directe indisponible sur ce système.')
    const buffer = pdfBuffer(bytes)
    if (!Number.isInteger(copies) || copies < 1 || copies > 99) throw new Error('Choisissez de 1 à 99 copies.')
    const printers = await listPrinters()
    if (typeof printer !== 'string' || !printers.some(p => p.name === printer)) throw new Error('Cette imprimante n’est plus disponible. Actualisez la liste des imprimantes.')
    const paperOptions = ['-o', 'media-type=stationery']
    // Canon's driver can inherit a glossy-photo preset independently of A4.
    // Apply its plain-paper setting only when the installed driver advertises it.
    try {
      const { stdout } = await run('/usr/bin/lpoptions', ['-p', printer, '-l'], { timeout: 10000, maxBuffer: 128 * 1024 })
      const media = String(stdout).split(/\r?\n/).find(line => line.startsWith('CNIJMediaType/'))
      if (media && media.slice(media.indexOf(':') + 1).trim().split(/\s+/).some(value => value.replace(/^\*/, '') === '0')) paperOptions.push('-o', 'CNIJMediaType=0')
    } catch { /* Standard plain-paper option remains available on other drivers. */ }
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'gestion-print-'))
    try {
      const filename = path.join(directory, 'fiches.pdf')
      await fs.writeFile(filename, buffer, { mode: 0o600 })
      const { stdout } = await run('/usr/bin/lp', [
        '-d', printer, '-n', String(copies), '-t', 'Gestion - Fiches de suivi',
        '-o', 'media=A4', '-o', 'PageSize=A4', '-o', 'sides=one-sided', '-o', 'number-up=1',
        '-o', 'print-scaling=none', '-o', 'orientation-requested=3', ...paperOptions, '--', filename
      ], { timeout: 30000, maxBuffer: 128 * 1024, env: { ...process.env, LC_ALL: 'C', LANG: 'C' } })
      return { submitted: true, job: jobIdentifier(stdout, printer) }
    } catch (error) {
      if (error.code === 'ENOENT') throw new Error('Le service d’impression de cet ordinateur est indisponible.')
      throw new Error('L’envoi à l’imprimante a échoué. Vérifiez sa connexion et sa file d’attente. ' + (error.stderr?.trim() || error.message))
    } finally {
      // lp copies the document into the system spool before returning.
      await fs.rm(directory, { recursive: true, force: true }).catch(() => {})
    }
  }
}
module.exports = { createDirectPrinter, pdfBuffer, jobIdentifier }
