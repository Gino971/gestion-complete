// A player-list import must never restore tournament data from the same file.
export function selectRestoreData (data, scope = 'general') {
  if (scope === 'players') {
    const joueurs = Array.isArray(data) ? data : data?.joueurs
    if (!Array.isArray(joueurs)) throw new Error('Ce fichier ne contient pas de liste de joueurs.')
    return { joueurs }
  }
  if (!data || Array.isArray(data) || typeof data !== 'object') {
    throw new Error('Pour ce fichier, choisissez « Liste des joueurs » à la restauration.')
  }
  if (data.backupType === 'players' || (!data.recap && !data.classement && !data.joueursTournoi && !data.rotationTools)) {
    throw new Error('Ce fichier contient uniquement les joueurs. Choisissez « Liste des joueurs » à la restauration.')
  }
  if (!data.recap && !data.classement && !data.joueurs) throw new Error('Format de sauvegarde générale invalide.')
  return data
}
