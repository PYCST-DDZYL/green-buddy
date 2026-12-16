// Stand-in for the orange app's own preload: the same window.buddy calls, but
// fed by the recorder. The clock is replaced so frames step at a fixed 30 fps.
const { ipcRenderer } = require('electron')
const realNow = performance.now.bind(performance)
window.__realNow = realNow
performance.now = () => (window.__fake ? window.__T : realNow())
window.buddy = {
  onLevel: fn => ipcRenderer.on('level', (_, lv) => fn(lv)),
  dragStart() {}, dragMove() {}, dragEnd() {}, zoom() {}, menu() {}, hover() {},
  onLeave() {},
  onFx: fn => ipcRenderer.on('fx', (_, fx) => fn(fx)),
  onDemo() {}, onAct() {},
  onPause() {},
}
