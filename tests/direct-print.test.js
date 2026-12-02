import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { createRequire } from 'node:module'
const { createDirectPrinter, jobIdentifier } = createRequire(import.meta.url)('../printing.cjs')
const bytes = new TextEncoder().encode('%PDF-1.7\nSynthetic test document')
const printers = async () => [{ name: 'Canon_MG3000_series', displayName: 'Canon MG3000', isDefault: true }]

test('direct printing submits the original PDF to the chosen printer without a print panel', async () => {
  let temporary, calls = 0
  const print = createDirectPrinter({ platform: 'darwin', listPrinters: printers, run: async (command, args, options)=>{
    if (command === '/usr/bin/lpoptions') return { stdout: 'CNIJMediaType/Media Type: 0 *50 68 8\n' }
    calls++
    assert.equal(command, '/usr/bin/lp')
    assert.deepEqual(args.slice(0, 4), ['-d', 'Canon_MG3000_series', '-n', '2'])
    for (const option of ['media=A4', 'PageSize=A4', 'sides=one-sided', 'number-up=1', 'print-scaling=none', 'orientation-requested=3', 'media-type=stationery', 'CNIJMediaType=0']) assert.ok(args.includes(option))
    assert.equal(options.env.LC_ALL, 'C')
    temporary = args.at(-1)
    assert.deepEqual(await fs.readFile(temporary), Buffer.from(bytes))
    return { stdout: 'request id is Canon_MG3000_series-42 (1 file(s))\n' }
  } })
  assert.deepEqual(await print({ bytes, printer: 'Canon_MG3000_series', copies: 2 }), { submitted: true, job: 'Canon_MG3000_series-42' })
  assert.equal(calls, 1)
  await assert.rejects(fs.access(temporary), { code: 'ENOENT' })
})
test('invalid PDFs, unknown printers and invalid copy counts never submit a job', async () => {
  let called = false
  const print = createDirectPrinter({ platform: 'darwin', listPrinters: printers, run: async ()=>{called = true} })
  for (const payload of [
    { bytes: new Uint8Array([0, 1, 2]), printer: 'Canon_MG3000_series', copies: 1 },
    { bytes, printer: 'unknown', copies: 1 },
    { bytes, printer: 'Canon_MG3000_series', copies: 0 },
    { bytes, printer: 'Canon_MG3000_series', copies: 1.5 },
    { bytes, printer: 'Canon_MG3000_series', copies: 100 }
  ]) await assert.rejects(print(payload))
  assert.equal(called, false)
})
test('failed submission reports the problem and removes the temporary file without retrying', async () => {
  let temporary, calls = 0
  const print = createDirectPrinter({ platform: 'darwin', listPrinters: printers, run: async (_command, args)=>{
    if (_command === '/usr/bin/lpoptions') return { stdout: '' }
    calls++;temporary = args.at(-1)
    throw Object.assign(new Error('lp failed'), { stderr: 'Printer unavailable' })
  } })
  await assert.rejects(print({ bytes, printer: 'Canon_MG3000_series' }), /Printer unavailable/)
  assert.equal(calls, 1)
  await assert.rejects(fs.access(temporary), { code: 'ENOENT' })
})

test('queue identifiers are recognized independently of the macOS display language', ()=>{
  assert.equal(jobIdentifier('l’identifiant de la requête est Canon_MG3000_series-356 (1 fichier(s))', 'Canon_MG3000_series'), 'Canon_MG3000_series-356')
  assert.equal(jobIdentifier('request id is Canon_MG3000_series-42 (1 file(s))', 'Canon_MG3000_series'), 'Canon_MG3000_series-42')
})
