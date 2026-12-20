import { describe, expect, it } from 'vitest'
import { ilikeTerm } from './searchTerm'

describe('ilikeTerm', () => {
  it('wraps a plain search', () => {
    expect(ilikeTerm('Chez Fatou')).toBe('%Chez Fatou%')
  })
  it('drops the characters that would add filter conditions', () => {
    expect(ilikeTerm('x,is_verified.eq.false')).toBe('%x is verified.eq.false%')
    expect(ilikeTerm('a),or(b')).toBe('%a or b%')
    expect(ilikeTerm(`"quote'\\`)).toBe('%quote%')
  })
  it('returns null when nothing is left', () => {
    expect(ilikeTerm(' %_, ')).toBeNull()
  })
})
