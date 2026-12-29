import { describe, expect, it } from 'vitest'
import { parseRegValue, StartWithWindows, type RunReg } from './start-with-windows'

/** A registry holding "key|name" values, answering like reg.exe. */
function fakeReg(): { values: Map<string, string>; reg: RunReg } {
  const values = new Map<string, string>()
  const reg: RunReg = async ([verb, key, , name, ...rest]) => {
    const id = `${key.endsWith('StartupApproved\\Run') ? 'approved' : 'run'}|${name}`
    if (verb === 'add') {
      values.set(id, rest[rest.indexOf('/d') + 1])
      return ''
    }
    if (!values.has(id)) throw new Error('not found')
    if (verb === 'delete') values.delete(id)
    return `\r\n${key}\r\n    ${name}    REG_SZ    ${values.get(id)}\r\n\r\n`
  }
  return { values, reg }
}

const EXE = 'C:\\Games\\Line It Up\\line-it-up.exe'
const COMMAND = `"${EXE}" --hidden`
const RUN = 'run|Line It Up'
const APPROVED = 'approved|Line It Up'

describe('StartWithWindows', () => {
  it('is off by default and turns on and off', async () => {
    const { values, reg } = fakeReg()
    const s = new StartWithWindows(EXE, undefined, reg)
    expect(await s.isOn()).toBe(false)
    await s.set(true)
    expect(values.get(RUN)).toBe(COMMAND)
    expect(await s.isOn()).toBe(true)
    await s.set(false)
    expect(values.size).toBe(0)
    await s.set(false)
    expect(await s.isOn()).toBe(false)
  })

  it('follows Task Manager, and turning it on again wins', async () => {
    const { values, reg } = fakeReg()
    const s = new StartWithWindows(EXE, undefined, reg)
    await s.set(true)
    values.set(APPROVED, '020000000000000000000000')
    expect(await s.isOn()).toBe(true)
    values.set(APPROVED, '030000001122334455667788')
    expect(await s.isOn()).toBe(false)
    await s.set(true)
    expect(await s.isOn()).toBe(true)
  })

  it('repairs a moved entry without turning anything on', async () => {
    const { values, reg } = fakeReg()
    const s = new StartWithWindows(EXE, undefined, reg)
    await s.repair()
    expect(values.size).toBe(0)
    values.set(RUN, '"D:\\Old\\line-it-up.exe" --hidden')
    values.set(APPROVED, '030000001122334455667788')
    await s.repair()
    expect(values.get(RUN)).toBe(COMMAND)
    expect(await s.isOn()).toBe(false)
  })
})

it('parseRegValue reads the named value only', () => {
  const out =
    '\r\nHKEY_CURRENT_USER\\X\r\n    Line It Up Two    REG_SZ    a\r\n    Line It Up    REG_SZ    "C:\\a b.exe" --hidden\r\n'
  expect(parseRegValue(out, 'Line It Up')).toBe('"C:\\a b.exe" --hidden')
  expect(parseRegValue(out, 'Other')).toBeNull()
})
