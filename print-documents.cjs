const fs = require('node:fs/promises')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { pdfBuffer } = require('./printing.cjs')

function createPrintDocumentStore (directory) {
  const index = path.join(directory, 'documents.json')
  const validId = id => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)
  const titleOf = title => {
    if (typeof title !== 'string' || !title.trim() || title.length > 200) throw new Error('Choisissez un nom de 1 à 200 caractères.')
    return title.trim()
  }
  async function list () {
    try { return JSON.parse(await fs.readFile(index, 'utf8')) } catch (error) { if (error.code === 'ENOENT') return [];throw error }
  }
  async function saveIndex (documents) {
    await fs.mkdir(directory, { recursive: true })
    const temporary = index + '.' + randomUUID() + '.tmp'
    await fs.writeFile(temporary, JSON.stringify(documents, null, 2))
    await fs.rename(temporary, index)
  }
  async function find (id) {
    if (!validId(id)) throw new Error('Document introuvable.')
    const document = (await list()).find(d => d.id === id)
    if (!document) throw new Error('Document introuvable.')
    return document
  }
  return {
    list,
    async filePath (id) {
      await find(id)
      const filename = path.join(directory, id + '.pdf')
      await fs.access(filename)
      return filename
    },
    async add ({ bytes, filename, title }) {
      const buffer = pdfBuffer(bytes)
      const document = { id: randomUUID(), title: titleOf(title), filename: path.basename(String(filename || 'document.pdf')), size: buffer.length, added: new Date().toISOString() }
      await fs.mkdir(directory, { recursive: true })
      const file = path.join(directory, document.id + '.pdf')
      await fs.writeFile(file, buffer, { flag: 'wx' })
      try { await saveIndex([...(await list()), document]) } catch (error) { await fs.unlink(file);throw error }
      return document
    },
    async read (id) { await find(id);return new Uint8Array(await fs.readFile(path.join(directory, id + '.pdf'))) },
    async rename ({ id, title }) {
      await find(id)
      const documents = await list()
      documents.find(d => d.id === id).title = titleOf(title)
      await saveIndex(documents)
    },
    async remove (id) {
      await find(id)
      await saveIndex((await list()).filter(d => d.id !== id))
      await fs.unlink(path.join(directory, id + '.pdf'))
    },
    async restore (documents) {
      if (!Array.isArray(documents)) throw new Error('Bibliothèque de PDF invalide.')
      const prepared = documents.map(d => ({ title: titleOf(d.title), filename: path.basename(String(d.filename || 'document.pdf')), buffer: pdfBuffer(new Uint8Array(Buffer.from(String(d.source || ''), 'base64'))) }))
      const stage = directory + '-restore-' + randomUUID(), previous = directory + '-previous-' + randomUUID()
      await fs.mkdir(stage, { recursive: true })
      try {
        const metadata = []
        for (const d of prepared) {
          const id = randomUUID()
          await fs.writeFile(path.join(stage, id + '.pdf'), d.buffer)
          metadata.push({ id, title: d.title, filename: d.filename, size: d.buffer.length, added: new Date().toISOString() })
        }
        await fs.writeFile(path.join(stage, 'documents.json'), JSON.stringify(metadata, null, 2))
        let moved = false
        try { await fs.rename(directory, previous);moved = true } catch (error) { if (error.code !== 'ENOENT') throw error }
        try { await fs.rename(stage, directory) } catch (error) { if (moved) await fs.rename(previous, directory);throw error }
        if (moved) await fs.rm(previous, { recursive: true, force: true })
      } finally { await fs.rm(stage, { recursive: true, force: true }) }
    }
  }
}
module.exports = { createPrintDocumentStore }
