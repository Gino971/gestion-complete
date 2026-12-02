// Real CUPS check: submit a synthetic PDF ON HOLD, verify it, then cancel it.
// This never releases the job to the printer.
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { createTrackingSheetsPdf } from '../frontend/rotation-tools/print-pdf.js'
const { createDirectPrinter, jobIdentifier } = createRequire(import.meta.url)('../printing.cjs')
const execute = promisify(execFile)
const printer = process.argv[2]
if (!printer) throw new Error('Specify the configured printer name.')
const env = { ...process.env, LC_ALL: 'C', LANG: 'C' }
const { stdout: available } = await execute('/usr/bin/lpstat', ['-e'], { env, timeout: 10000 })
const names = available.trim().split(/\s+/)
if (!names.includes(printer)) throw new Error('Printer not configured.')
const players = Array.from({ length: 4 }, (_, i)=>({ nom: `TEST GESTION ${i + 1}`, numero: i + 1 }))
const bytes = await createTrackingSheetsPdf({ count: 4, names: players.map(p=>p.nom), rounds: 1, exclusions: [], rotations: { 'Manche 1': [{ table: 1, joueurs: players }] } }, 1)
let job
try {
  const print = createDirectPrinter({ listPrinters: async ()=>names.map(name=>({ name })), run: async (command, args, options)=>{
    if (command !== '/usr/bin/lp') return execute(command, args, options)
    const result = await execute(command, ['-H', 'hold', ...args], options)
    job = jobIdentifier(result.stdout, printer)
    if (!job) throw new Error('Missing CUPS job identifier: ' + result.stdout)
    return result
  } })
  const result = await print({ bytes, printer, copies: 1 })
  const { stdout: status } = await execute('/usr/bin/lpstat', ['-l', '-o', printer], { env, timeout: 10000 })
  if (!status.includes(job)) throw new Error('Submitted job not found in queue.')
  if (!/held|job-hold|hold-until|attente|retenu/i.test(status)) throw new Error('Expected the test job to remain on hold: ' + status)
  console.log('PASS: original PDF accepted by Canon queue and held without printing:', result.job)
} finally {
  if (job) {
    await execute('/usr/bin/cancel', [job], { env, timeout: 10000 })
    console.log('PASS: held test job canceled.')
  }
}
