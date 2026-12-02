// Use software rendering on macOS: repeated CrGpuMain crashes on Intel Macs
// can briefly blank the entire display while Chromium restarts its GPU process.
// This must run before Electron's ready event and before any window is created.
function configureDisplay (app, platform = process.platform) {
  if (platform === 'darwin') app.disableHardwareAcceleration()
}
module.exports = { configureDisplay }
