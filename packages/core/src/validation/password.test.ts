import { describe, expect, it } from 'vitest'
import { isStrongPassword } from './password'

describe('isStrongPassword', () => {
  it('needs 8 characters, a letter and a digit', () => {
    expect(isStrongPassword('abc12345')).toBe(true)
    expect(isStrongPassword('Diatable2027')).toBe(true)
    expect(isStrongPassword('abc123')).toBe(false)
    expect(isStrongPassword('abcdefgh')).toBe(false)
    expect(isStrongPassword('12345678')).toBe(false)
  })
})
