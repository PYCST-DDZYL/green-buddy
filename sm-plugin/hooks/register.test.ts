// claude plugin test .  — /SM and its other spellings, with the machine mocked.
import { expect, test } from 'claude-code/testing'

function machine(on: any, opts: { failWscript?: boolean; missing?: boolean } = {}) {
  const runs: { argv: readonly string[]; cwd?: string }[] = []
  on('session.info', () => ({ value: { platform: 'windows', transcriptPath: 'C:/t/abc.jsonl' } as any }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PID: '4242' } }))
  on('command.register', () => ({ value: { command: 'SM' } }))
  on('fs.exists', (_: any, e: { path: string }) => ({ value: !opts.missing && /v2[\\/]start\.vbs$/.test(e.path) }))
  on('process.run', (_: any, e: { argv: readonly string[]; init?: { cwd?: string } }) => {
    runs.push({ argv: e.argv, cwd: e.init?.cwd })
    if (opts.failWscript) return { value: { exitCode: 1, stdout: '', stderr: 'Windows Script Host is disabled' } }
    return { value: { exitCode: 0, stdout: '', stderr: '' } }
  })
  return { runs }
}

test('/SM starts SM following this conversation', async ($, on) => {
  const m = machine(on)
  const { text } = await $.command.run({ command: 'SM' })
  expect(text).toContain('SM 来了')
  expect(m.runs.length).toBe(1)
  expect(m.runs[0].argv[0]).toBe('wscript.exe')
  expect(m.runs[0].argv.join(' ')).toMatch(/v2[\\/]start\.vbs/)
  expect(m.runs[0].argv).toContain('--claude-pid=4242')
  expect(m.runs[0].argv).toContain('--session=C:/t/abc.jsonl')
})

test('/sm, /Sm, /sM call SM up like /SM, without reaching the model', async ($, on) => {
  const m = machine(on)
  let reached = 0
  on('prompt.submit', (_: any, e: any) => {
    reached += 1
    return { text: e.text }
  })
  for (const text of ['/sm', '/Sm', ' /sM ', '/SM']) {
    const r: any = await $.prompt.submit({ text, origin: { kind: 'composer' } } as any)
    expect(r.drop).toContain('SM 来了')
  }
  expect(reached).toBe(0)
  expect(m.runs.length).toBe(4)
  // anything else goes on to the model
  await $.prompt.submit({ text: '/smile please' } as any)
  await $.prompt.submit({ text: 'what is /sm for' } as any)
  await $.prompt.submit({ text: '/sm', origin: { kind: 'plugin', plugin: 'x' } } as any)
  expect(reached).toBe(3)
  expect(m.runs.length).toBe(4)
})

test('a failure is said plainly', async ($, on) => {
  machine(on, { failWscript: true })
  expect((await $.command.run({ command: 'SM' })).text).toContain('SM 没能启动')
})

test('SM folder missing', async ($, on) => {
  const m = machine(on, { missing: true })
  expect((await $.command.run({ command: 'SM' })).text).toContain('找不到 SM')
  expect(m.runs.length).toBe(0)
})
