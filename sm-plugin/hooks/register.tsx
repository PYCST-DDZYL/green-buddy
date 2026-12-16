// SM plugin: /SM brings up SM (绿色小人), the green desktop buddy in ../v2.
// /sm, /Sm, /sM: a command has one spelling, so the others are caught at
// prompt.submit and answered the same way, without reaching the model.
import type { EngineInterface, Register } from 'claude-code'

const HERE = 'SM 来了：左键拖动，滚轮缩放，右键或齿轮打开设置。'

async function launch($: EngineInterface): Promise<string | undefined> {
  const vbs = `${$.plugin.root}/../v2/start.vbs`
  if (!(await $.fs.exists(vbs))) return `找不到 SM：${vbs}`
  const env = await $.process.hookEnv().catch(() => ({}) as Record<string, string | undefined>)
  const args: string[] = []
  // follow this conversation, like DA does
  if (env.CLAUDE_PID) args.push(`--claude-pid=${env.CLAUDE_PID}`)
  if (env.CLAUDE_CONFIG_DIR) args.push(`--claude-dir=${env.CLAUDE_CONFIG_DIR}`)
  const transcript = await $.session
    .info()
    .then(i => i.transcriptPath)
    .catch(() => '')
  if (transcript && env.CLAUDE_PID) args.push(`--session=${transcript}`)
  const r = await $.process
    .run(['wscript.exe', '//nologo', vbs, ...args], { cwd: `${$.plugin.root}/../v2`, timeoutMs: 15000 })
    .catch(e => ({ exitCode: -1, stdout: '', stderr: String(e) }))
  return r.exitCode === 0 ? undefined : `SM 没能启动：${(r.stderr || r.stdout || '').slice(0, 300)}`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'SM', description: '把 SM（绿色小人）叫出来' }).catch(() => {})
    return next(e)
  })
  on('command.run', { command: 'SM' }, async $ => {
    const err = await launch($)
    return { text: err ?? HERE }
  })
  on('prompt.submit', async ($, e, next) => {
    // only the person's own message, not one a plugin, a schedule or another session sent
    const own = !e.origin || ['composer', 'bridge', 'sdk', 'unclassified'].includes(e.origin.kind)
    if (own && !e.command && /^\s*\/sm\s*$/i.test(e.text)) {
      const err = await launch($)
      return { drop: err ?? HERE }
    }
    return next(e)
  }).catch(($, e, next) => next(e)) // never in the way of a prompt
}
