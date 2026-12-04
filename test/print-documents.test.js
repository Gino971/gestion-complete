import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
const { createPrintDocumentStore } = createRequire(import.meta.url)('../print-documents.cjs')
const bytes = new TextEncoder().encode('%PDF-1.7\noriginal PDF content')
test('native PDF library copies original bytes, renames, restores and safely deletes documents', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'gestion-documents-'))
  try {
    const store = createPrintDocumentStore(path.join(directory, 'Documents impressions'))
    const doc = await store.add({ bytes, title: 'Règlement', filename: '../../reglement.pdf' })
    assert.equal(doc.filename, 'reglement.pdf')
    assert.deepEqual(await store.read(doc.id), bytes)
    assert.equal(await store.filePath(doc.id), path.join(directory, 'Documents impressions', doc.id + '.pdf'))
    await assert.rejects(store.filePath('../documents.json'))
    assert.deepEqual(new Uint8Array(await fs.readFile(path.join(directory, 'Documents impressions', doc.id + '.pdf'))), bytes)
    await store.rename({ id: doc.id, title: 'Feuille de tournoi' })
    assert.equal((await store.list())[0].title, 'Feuille de tournoi')
    await assert.rejects(store.read('../documents.json'))
    await assert.rejects(store.restore([{ title: 'Invalide', source: 'not-pdf' }]))
    assert.equal((await store.list()).length, 1)
    await store.restore([{ title: 'Restauré', filename: 'original.pdf', source: Buffer.from(bytes).toString('base64') }])
    const restored = (await store.list())[0]
    assert.equal(restored.title, 'Restauré')
    assert.deepEqual(await store.read(restored.id), bytes)
    await store.remove(restored.id)
    assert.deepEqual(await store.list(), [])
    await assert.rejects(fs.readFile(path.join(directory, 'Documents impressions', restored.id + '.pdf')))
  } finally { await fs.rm(directory, { recursive: true, force: true }) }
})
