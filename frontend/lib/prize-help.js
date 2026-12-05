import { getNonThursdayPlaces, getRedistributionRate, getThursdayPlaces } from '../redistrib-helper.js'

export function renderPrizeHelp () {
  const body = document.getElementById('aide-prize-rows')
  if (!body) return
  const money = value => value.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
  const rank = index => index === 0 ? '1er' : `${index + 1}e`
  body.replaceChildren()
  for (let tables = 8; tables <= 22; tables++) {
    const players = tables * 4, prizes = getNonThursdayPlaces(tables, players)
    const row = document.createElement('tr');row.dataset.tables = String(tables)
    for (const value of [tables, players, money(players * 2.5), `${getRedistributionRate(tables)} %`, money(prizes.reduce((a, b) => a + b, 0))]) {
      const cell = document.createElement('td');cell.textContent = String(value);row.append(cell)
    }
    const gains = document.createElement('td');gains.className = 'aide-prize-gains'
    for (let first = 0; first < prizes.length;) {
      let last = first
      while (last + 1 < prizes.length && prizes[last + 1] === prizes[first]) last++
      const span = document.createElement('span')
      span.textContent = `${rank(first)}${last > first ? '–' + rank(last) : ''} : ${money(prizes[first])}`
      gains.append(span);first = last + 1
    }
    row.append(gains);body.append(row)
  }
  const thursday = document.getElementById('aide-thursday-rows')
  if (!thursday) return
  thursday.replaceChildren()
  for (let players = 3; players <= 16; players++) {
    const prizes = getThursdayPlaces(players), row = document.createElement('tr');row.dataset.players = String(players)
    const values = [players, money(players * 2.5), money(players * .5), money(prizes.reduce((a, b) => a + b, 0)), ...Array.from({ length: 9 }, (_, rank) => prizes[rank] === undefined ? '—' : money(prizes[rank]))]
    for (const value of values) { const cell = document.createElement('td');cell.textContent = String(value);row.append(cell) }
    thursday.append(row)
  }

}
