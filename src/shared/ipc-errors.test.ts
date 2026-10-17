import { describe, expect, it } from 'vitest'
import { cleanIpcError } from './ipc-errors'

describe('cleanIpcError', () => {
  it("strips Electron's remote method prefix", () => {
    const err = new Error(
      'Error invoking remote method \'lineup:save\': Error: Landing spot "x" does not exist'
    )
    expect(cleanIpcError(err)).toBe('Landing spot "x" does not exist')
  })
  it('passes other messages through', () => {
    expect(cleanIpcError(new Error('plain'))).toBe('plain')
    expect(cleanIpcError('text')).toBe('text')
  })
})
