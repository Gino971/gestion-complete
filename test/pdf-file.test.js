import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
const { openGeneratedPDF } = createRequire(import.meta.url)('../pdf-file.cjs')
test('tracking sheets open original PDF externally without printer or save dialog', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'gestion-open-test-'))
  const bytes = Buffer.from('%PDF-1.7\noriginal PDF content')
  try {
    let opened
    const result = await openGeneratedPDF({ bytes, filename: '../fiches.pdf' }, { temporaryDirectory: root, openPath: async filename=>{opened = filename;return ''} })
    assert.equal(opened, result.file)
    assert.equal(path.basename(result.file), 'fiches.pdf')
    assert.deepEqual(await fs.readFile(opened), bytes)
    await assert.rejects(openGeneratedPDF({ bytes: Buffer.from('bad') }, { temporaryDirectory: root, openPath: ()=>assert.fail('Invalid PDF opened') }))
    await assert.rejects(openGeneratedPDF({ bytes }, { temporaryDirectory: root, openPath: async ()=>'No reader' }), /No reader/)
    assert.equal((await fs.readdir(root)).length, 1)
  } finally { await fs.rm(root, { recursive: true, force: true }) }
})
