// Sauvegarde et restauration : choix, fichiers et fenêtres partagés par le web et Electron.
export function initBackups ({ collectBackupData, applyRestore, showAlert, askConfirm, _showCustomDialog }) {
  const inputBackupFile = document.getElementById('input-backup-file')
  const btnSauvegardeNav = document.getElementById('btn-sauvegarde')
  const btnRestaurationNav = document.getElementById('btn-restauration')

  /* --- LOGIQUE MODAL SAUVEGARDE & RESTAURATION --- */
  const modalBackup = document.getElementById('modal-backup')
  const listBackupsContainer = document.getElementById('list-backups-container')
  const btnCloseModalBackup = document.getElementById('btn-close-modal-backup')
  let restoreScope = 'general'

  async function chooseBackupScope (restoring = false) {
    const choice = await _showCustomDialog(restoring
      ? 'Que souhaitez-vous restaurer ?\n\nLa liste des joueurs seule remplace uniquement la liste générale. Les scores et le tournoi en cours sont conservés.'
      : 'Que souhaitez-vous sauvegarder ?\n\nLa sauvegarde générale comprend les joueurs, les résultats, le tournoi et ses réglages.', [
      { label: restoring ? 'Restauration générale' : 'Sauvegarde générale', cls: 'custom-dialog-btn-primary' },
      { label: 'Liste des joueurs', cls: 'custom-dialog-btn-primary' },
      { label: 'Annuler', cls: 'custom-dialog-btn-secondary' }
    ])
    return choice === 0 ? 'general' : choice === 1 ? 'players' : null
  }

  function restoreWarning () {
    return restoreScope === 'players'
      ? 'Cela remplacera uniquement la liste générale des joueurs. Les scores et le tournoi en cours seront conservés.'
      : 'Cela REMPLACERA les données actuelles de la sauvegarde générale.'
  }

  async function openRestoreModal () {
    let backups = []

    // Récupérer la liste des sauvegardes (Electron ou API web)
    if (window.electronAPI && window.electronAPI.listBackups) {
      backups = await window.electronAPI.listBackups() || []
    } else {
      try {
        const res = await fetch('/api/backups')
        const data = await res.json()
        backups = Array.isArray(data) ? data : []
      } catch (_e) { backups = [] }
    }

    if (backups && backups.length > 0) {
      listBackupsContainer.innerHTML = ''
      backups.forEach(backup => {
        const li = document.createElement('li')
        const dateStr = new Date(backup.date).toLocaleString('fr-FR')
        const escapedName = backup.name.replace(/</g, '&lt;').replace(/>/g, '&gt;')
        li.innerHTML = `
          <div class="backup-info" style="flex:1; cursor:pointer;">
            <span class="backup-name">${escapedName}</span>
            <br>
            <span class="backup-date" style="font-size:0.8em; color:#aaa;">${dateStr}</span>
          </div>
          <button class="btn-trash btn-delete-backup" title="Supprimer cette sauvegarde" style="margin-left:10px;">🗑︎</button>
        `

        // Clic sur text => Restore
        li.querySelector('.backup-info').onclick = () => performRestoreFromFile(backup.name)

        // Clic sur la corbeille => Supprimer
        li.querySelector('.btn-delete-backup').onclick = async (e) => {
          e.stopPropagation()
          if (await askConfirm(`Supprimer définitivement la sauvegarde "${backup.name}" ?`)) {
            let res
            if (window.electronAPI && window.electronAPI.deleteBackup) {
              res = await window.electronAPI.deleteBackup(backup.name)
            } else {
              try {
                const r = await fetch(`/api/backups/${encodeURIComponent(backup.name)}`, { method: 'DELETE' })
                res = await r.json()
              } catch (_e) { res = { success: false, error: 'Erreur réseau' } }
            }
            if (res.success) {
              openRestoreModal() // Refresh list
            } else {
              showAlert('Erreur suppression: ' + (res.error || 'inconnue'))
            }
          }
        }

        listBackupsContainer.appendChild(li)
      })
      modalBackup.classList.remove('hidden')
      return
    }

    // Fallback: file input
    inputBackupFile.value = ''
    inputBackupFile.click()
  }

  async function performRestoreFromFile (filename) {
    if (!await askConfirm(`Restaurer la sauvegarde "${filename}" ?\n\n${restoreWarning()}`)) return

    try {
      let json
      if (window.electronAPI && window.electronAPI.readBackup) {
        json = await window.electronAPI.readBackup(filename)
      } else {
        const res = await fetch(`/api/backups/${encodeURIComponent(filename)}`)
        json = await res.json()
      }
      await applyRestore(json, restoreScope)
      modalBackup.classList.add('hidden')
    } catch (e) {
      console.error(e)
      showAlert('Erreur restauration: ' + e.message)
    }
  }

  document.getElementById('btn-import-backup-file')?.addEventListener('click', () => {
    modalBackup.classList.add('hidden')
    inputBackupFile.value = ''
    inputBackupFile.click()
  })

  if (btnCloseModalBackup) {
    btnCloseModalBackup.addEventListener('click', () => {
      modalBackup.classList.add('hidden')
    })
  }

  if (btnSauvegardeNav) {
    btnSauvegardeNav.addEventListener('click', async () => {
      const scope = await chooseBackupScope()
      if (scope) await exportBackupJSON(scope)
    })
  }

  if (btnRestaurationNav) {
    btnRestaurationNav.addEventListener('click', async () => {
      const scope = await chooseBackupScope(true)
      if (!scope) return
      restoreScope = scope
      openRestoreModal()
    })
  }

  async function exportBackupJSON (scope = 'general') {
    try {
      const backupData = await collectBackupData(scope)

      const now = new Date()
      const jj = String(now.getDate()).padStart(2, '0')
      const mm = String(now.getMonth() + 1).padStart(2, '0')
      const aaaa = now.getFullYear()
      const hh = String(now.getHours()).padStart(2, '0')
      const min = String(now.getMinutes()).padStart(2, '0')

      const jsonStr = JSON.stringify(backupData, null, 2)
      const filename = `${scope === 'players' ? 'liste_joueurs' : 'sauvegarde_tarot'}_${jj}-${mm}-${aaaa}_${hh}h${min}.json`

      // Sauvegarde automatique via Electron
      if (window.electronAPI && window.electronAPI.saveBackup) {
        const res = await window.electronAPI.saveBackup(filename, jsonStr)
        if (res.success) {
          showAlert(`Sauvegarde réussie !\n\nDossier : Documents/Sauvegardes tournois de tarot\nFichier : ${filename}`)
          return
        } else {
          console.error(res.error)
        }
      }

      // Mode web : sauvegarder via l'API backend
      if (!window.electronAPI) {
        try {
          const res = await fetch('/api/backups', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filename, content: jsonStr })
          })
          const data = await res.json()
          if (data.success) {
            showAlert(`Sauvegarde réussie !\n\nFichier : ${filename}`)
            return
          }
        } catch (_e) { /* fallback au téléchargement */ }
      }

      // Fallback : téléchargement direct
      const blob = new Blob([jsonStr], { type: 'application/json' })
      const a = document.createElement('a')
      const downloadUrl = URL.createObjectURL(blob)
      a.href = downloadUrl
      a.download = filename

      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)

      // Pause pour laisser le temps au téléchargement
      await new Promise(resolve => setTimeout(resolve, 1500))
      URL.revokeObjectURL(downloadUrl)
    } catch (e) {
      console.error('Erreur sauvegarde', e)
      showAlert('Erreur lors de la tentative de sauvegarde.')
    }
  }

  if (inputBackupFile) {
    inputBackupFile.addEventListener('change', (e) => {
      const file = e.target.files[0]
      if (!file) return

      const reader = new FileReader()
      reader.onload = async (evt) => {
        try {
          const json = JSON.parse(evt.target.result)

          if (await askConfirm(`Restaurer les données depuis la sauvegarde du ${json.dateExport ? new Date(json.dateExport).toLocaleDateString() : 'date inconnue'} ?\n\n${restoreWarning()}`)) {
            await applyRestore(json, restoreScope)
          }
        } catch (err) {
          console.error(err)
          showAlert('Erreur lors de la lecture du fichier : ' + err.message)
        } finally {
          inputBackupFile.value = '' // Reset pour permettre de recharger le même fichier si besoin
        }
      }
      reader.readAsText(file)
    })
  }

  return { exportBackupJSON }
}
