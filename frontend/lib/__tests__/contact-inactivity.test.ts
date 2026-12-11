// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readInactivityRange, contactInactivity } from '../contact-inactivity'
import { inactivityLabel, inactivityParams } from '../inactivity-range'

describe('inactivity range contract', () => {
  it('accepts either bound, zero, and the previous minimum parameter', () => {
    expect(readInactivityRange(new URLSearchParams('inactividad_hasta=0'))).toEqual({ min: '', max: '0' })
    expect(readInactivityRange(new URLSearchParams('inactividad_dias=15'))).toEqual({ min: '15', max: '' })
    expect(contactInactivity({ min: '', max: '' }, '', 10).cte).toBe('')
    expect(inactivityLabel({ min: '15', max: '180' })).toBe('Más de 15 y hasta 180 días sin movimientos')
  })
  it('round-trips period mode and rejects unknown modes', () => {
    const range = { min: '15', max: '180', mode: 'period' as const }
    expect(readInactivityRange(new URLSearchParams(inactivityParams(range)))).toEqual(range)
    expect(inactivityLabel(range)).toBe('Con movimientos hace más de 15 y hasta 180 días')
    expect(inactivityParams({ min: '', max: '', mode: 'period' })).toEqual({})
    expect(() => readInactivityRange(new URLSearchParams('movimiento_modo=unknown'))).toThrow()
  })
  it.each(['-1','1.5','Infinity','999999999999999','1;SELECT 1','36501'])('rejects invalid days %s', value => {
    expect(() => readInactivityRange(new URLSearchParams({ inactividad_desde: value }))).toThrow()
  })
  it('rejects reversed and empty intervals', () => {
    for (const max of ['14','15']) expect(() => readInactivityRange(new URLSearchParams({ inactividad_desde: '15', inactividad_hasta: max }))).toThrow()
  })
})
