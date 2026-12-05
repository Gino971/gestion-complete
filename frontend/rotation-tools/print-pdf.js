import { PDFDocument, StandardFonts, rgb } from './vendor/pdf-lib.esm.min.js'
import { itinerary } from './core.js'

const mm = 72 / 25.4
const pageWidth = 210 * mm
const pageHeight = 297 * mm

// Draw a real A4 document locally: mobile sharing does not need AirPrint,
// a print dialog, a server, or access to the browser's saved session elsewhere.
export async function createTrackingSheetsPdf (plan, playerId = 0) {
  if (!plan || !Number.isInteger(plan.count) || plan.count < 1) throw new Error('Plan indisponible.')
  if (!Number.isInteger(playerId) || playerId < 0 || playerId > plan.count) throw new Error('Joueur introuvable.')
  const document = await PDFDocument.create()
  document.setTitle(playerId ? `Fiche de suivi - ${plan.names[playerId - 1]}` : 'Fiches de suivi - Gestion')
  document.setCreator('Gestion')
  const regular = await document.embedFont(StandardFonts.Helvetica)
  const bold = await document.embedFont(StandardFonts.HelveticaBold)
  const grey = rgb(0.55, 0.55, 0.55)
  let page
  let printed = 0
  for (let id = 1; id <= plan.count; id++) {
    if (playerId && id !== playerId) continue
    const slot = printed % 4
    if (slot === 0) page = document.addPage([pageWidth, pageHeight])
    const left = 10 + (slot % 2) * 97.5
    const top = 15 + Math.floor(slot / 2) * 127.5
    const x = left + 4
    const right = left + 88.5
    const line = (x1, y1, x2, y2) => page.drawLine({
      start: { x: x1 * mm, y: pageHeight - y1 * mm },
      end: { x: x2 * mm, y: pageHeight - y2 * mm },
      thickness: 0.45, color: grey,
    })
    const text = (value, xPos, baseline, size = 12, font = regular) => page.drawText(value, {
      x: xPos * mm, y: pageHeight - baseline * mm, size, font,
    })
    const centered = (value, xPos, middle, size = 12, font = bold) => page.drawText(value, {
      x: xPos * mm - font.widthOfTextAtSize(value, size) / 2,
      y: pageHeight - middle * mm - size * 0.35,
      size, font,
    })
    page.drawRectangle({ x: left * mm, y: pageHeight - (top + 122.5) * mm,
      width: 92.5 * mm, height: 122.5 * mm, borderWidth: 0.5,
      borderColor: grey, borderDashArray: [2, 2] })
    text(`Fiche de suivi`, x, top + 8.5, 11, bold)
    text(`Gestion · ${plan.count} joueurs · ${plan.rounds} manches`, x, top + 13.5, 9)
    const name = plan.names[id - 1].replace(/[^\x20-\x7e\xa0-\xffŒœŸ]/g, '?')
    const nameSize = Math.min(30, (right - x) * mm / Math.max(1, bold.widthOfTextAtSize(name, 1)))
    centered(name, (x + right) / 2, top + 22, nameSize, bold)
    line(x, top + 29, right, top + 29)

    const tableTop = top + 31
    const bodyTop = tableTop + 12
    const bodyBottom = bodyTop + 63
    const tableBottom = bodyBottom + 11
    const columns = [x, x + 14, x + 31, x + 57.75, right]
    page.drawRectangle({ x: x * mm, y: pageHeight - tableBottom * mm,
      width: 84.5 * mm, height: (tableBottom - tableTop) * mm,
      borderColor: grey, borderWidth: 0.45 })
    for (let col = 1; col <= 3; col++) line(columns[col], tableTop, columns[col], col === 3 ? tableBottom : bodyBottom)
    line(x, bodyTop, right, bodyTop)
    centered('Manche', (columns[0] + columns[1]) / 2, tableTop + 6, 9)
    centered('Place', (columns[1] + columns[2]) / 2, tableTop + 6, 10)
    centered('Score de la', (columns[2] + columns[3]) / 2, tableTop + 4.1, 10)
    centered('manche', (columns[2] + columns[3]) / 2, tableTop + 8.1, 10)
    centered('Total', (columns[3] + columns[4]) / 2, tableTop + 6, 10)

    // Four handwriting spaces, separated by three short ticks on the bottom border.
    const scoreGuides = (leftEdge, rightEdge, rowBottom, height) => {
      const inset = 1.2
      const step = (rightEdge - leftEdge - 2 * inset) / 4
      const length = Math.min(2.2, height * 0.3)
      for (let digit = 1; digit < 4; digit++) {
        const guideX = leftEdge + inset + digit * step
        page.drawLine({
          start: { x: guideX * mm, y: pageHeight - (rowBottom - length) * mm },
          end: { x: guideX * mm, y: pageHeight - rowBottom * mm },
          thickness: 0.25, color: grey,
        })
      }
    }

    const positions = itinerary(plan.rotations, plan.names[id - 1], plan.exclusions)
    const rowCount = Math.max(6, positions.length)
    const rowHeight = 63 / rowCount
    for (let row = 0; row < rowCount; row++) {
      const middle = bodyTop + (row + 0.5) * rowHeight
      line(x, bodyTop + (row + 1) * rowHeight, right, bodyTop + (row + 1) * rowHeight)
      scoreGuides(columns[2], columns[3], bodyTop + (row + 1) * rowHeight, rowHeight)
      scoreGuides(columns[3], columns[4], bodyTop + (row + 1) * rowHeight, rowHeight)
      const position = positions[row]
      if (!position) continue
      centered(String(row + 1), (columns[0] + columns[1]) / 2, middle)
      const placeX = (columns[1] + columns[2]) / 2
      if (position.pending || position.excluded) {
        centered(position.pending ? 'À définir' : 'Exclu', placeX, middle, 9)
      } else if (position.seat.startsWith('Exempt')) {
        centered(position.seat, placeX, middle - 1.8, 9)
        centered(`Table ${position.table}`, placeX, middle + 1.8, 9)
      } else centered(`${position.short}${position.table}`, placeX, middle)
    }
    scoreGuides(columns[3], columns[4], tableBottom, 11)
    const total = 'Total général'
    page.drawText(total, { x: columns[3] * mm - 3 * mm - bold.widthOfTextAtSize(total, 12),
      y: pageHeight - (bodyBottom + 5.5) * mm - 12 * 0.35, size: 12, font: bold })
    printed++
  }
  return document.save()
}
