// Records the orange DA's motion: runs its own page (read only, from its folder)
// on a fixed 30 fps clock at one level, and saves every mesh vertex each frame.
// Usage: electron tools/orange_rec <outDir> <level> [seconds]
// Writes <outDir>/lv<level>.json: { meshes: [{id, order, uv, idx}], frames: [{phase, amp, v: [[x,y,...] per mesh]}] }
// and a few PNGs to check by eye. Nothing of the orange project is written to.
const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const fs = require('fs')

const ORANGE = 'D:\\Download\\Github project\\wobble-buddy\\app'
const out = process.argv[2]
const level = Number(process.argv[3] || 4)
const secs = Number(process.argv[4] || 6)
const strength = process.argv[5] == null ? 1 : Number(process.argv[5])
const tag = process.argv[6] || 'lv' + level
app.disableHardwareAcceleration = app.disableHardwareAcceleration // (GPU kept: Live2D needs WebGL)

app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true })
  const win = new BrowserWindow({
    width: 782, height: 888, show: true, frame: false, transparent: true, x: 40, y: 40,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: false, nodeIntegration: false, backgroundThrottling: false },
  })
  await win.loadFile(path.join(ORANGE, 'index.html'))
  const wait = ms => new Promise(r => setTimeout(r, ms))
  const js = s => win.webContents.executeJavaScript(s)
  // wait for the model
  for (let i = 0; i < 100; i++) { if (await js('!!(window.app && app.stage.children.length > 1)')) break; await wait(100) }
  await wait(500)
  win.webContents.send('fx', { sweat: false, tongue: false, mouth: false, blink: false, eyes: false, smile: false, tilt: false, hop: false, strength })
  win.webContents.send('level', level)
  await js(`
    for (const t of [app.ticker, PIXI.Ticker.shared]) t.stop()
    window.__T = __realNow() + 50; window.__fake = true
    window.__step = () => { __T += 1000 / 30; PIXI.Ticker.shared.update(__T); app.ticker.update(__T) }
    window.__model = app.stage.children.find(c => c.internalModel)
    window.__dump = () => {
      const im = __model.internalModel, n = im.getDrawableIDs().length, v = []
      for (let i = 0; i < n; i++) {
        const a = im.getDrawableVertices(i), o = []
        for (let j = 0; j < a.length; j += 2) { const p = im.localTransform.apply(new PIXI.Point(a[j], a[j + 1])); o.push(+p.x.toFixed(2), +p.y.toFixed(2)) }
        v.push(o)
      }
      return { phase, amp, v }
    }
    true`)
  // the meshes: ids, draw order, texture coords, triangles
  const meshes = await js(`(() => {
    const im = __model.internalModel, c = im.coreModel, ids = im.getDrawableIDs()
    const ord = c.getDrawableRenderOrders ? Array.from(c.getDrawableRenderOrders()) : ids.map((_, i) => i)
    return ids.map((id, i) => ({ id, order: ord[i], opacity: c.getDrawableOpacity(i), uv: Array.from(c.getDrawableVertexUvs(i)).map(x => +x.toFixed(5)), idx: Array.from(c.getDrawableVertexIndices(i)) }))
  })()`)
  // settle: ease into the level
  for (let i = 0; i < 30 * 6; i++) await js('__step(), 0')
  const frames = []
  for (let i = 0; i < Math.round(secs * 30); i++) {
    await js('__step(), 0')
    frames.push(await js('__dump()'))
    if (i % Number(process.argv[7] || 10) === 0) {
      const img = await win.webContents.capturePage()
      fs.writeFileSync(path.join(out, `${tag}_${String(i).padStart(4, '0')}.png`), img.toPNG())
    }
  }
  fs.writeFileSync(path.join(out, `${tag}.json`), JSON.stringify({ level, size: [782, 888], meshes, frames }))
  console.log('saved', frames.length, 'frames,', meshes.length, 'meshes')
  app.quit()
})
