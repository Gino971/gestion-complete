const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  printDocuments: (action, payload) => ipcRenderer.invoke('print-documents', { action, payload }),
  readData: (key) => ipcRenderer.invoke('read-data', key),
  writeData: (key, data) => ipcRenderer.invoke('write-data', { key, data }),
  quitApp: () => ipcRenderer.invoke('quit-app'),
  getTrackingPrinters: () => ipcRenderer.invoke('tracking-printers'),
  printTrackingPDF: (bytes, printer, copies) => ipcRenderer.invoke('print-tracking-pdf', { bytes, printer, copies }),
  saveTrackingPDF: (bytes, filename, open = false) => ipcRenderer.invoke('save-tracking-pdf', { bytes, filename, open }),
  exportPDF: (options) => ipcRenderer.invoke('print-to-pdf', options),
  confirm: (message) => ipcRenderer.invoke('show-confirm-dialog', message),
  alert: (message) => ipcRenderer.invoke('show-alert-dialog', message),
  choice: (message, buttons) => ipcRenderer.invoke('show-choice-dialog', { message, buttons }),
  saveBackup: (filename, content) => ipcRenderer.invoke('save-backup', { filename, content }),
  listBackups: () => ipcRenderer.invoke('list-backups'),
  readBackup: (filename) => ipcRenderer.invoke('read-backup', filename),
  deleteBackup: (filename) => ipcRenderer.invoke('delete-backup', filename),
  getPaths: () => ipcRenderer.invoke('get-paths'),
  platform: process.platform
})
