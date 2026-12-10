import { describe, expect, it } from 'vitest'
import { normalizeTag, TAG_MAX_LENGTH } from './tags'

const ok = (input: string) => {
  const r = normalizeTag(input)
  if (!r.ok) throw new Error(`expected "${input}" to be accepted: ${r.error}`)
  return r.name
}
const rejected = (input: string) => !normalizeTag(input).ok

describe('normalizeTag (design 02, section 2)', () => {
  it('stores tags lowercase, trimmed, without a leading #', () => {
    expect(ok('  Cost ')).toBe('cost')
    expect(ok('#S3')).toBe('s3')
    expect(ok('aws.s3.lifecycle')).toBe('aws.s3.lifecycle')
  })

  it('allows letters, digits and dots only', () => {
    expect(rejected('cost saving')).toBe(true)
    expect(rejected('cost-saving')).toBe(true)
    expect(rejected('cost_saving')).toBe(true)
    expect(rejected('café')).toBe(true)
  })

  it('rejects a leading or trailing dot, and ".."', () => {
    expect(rejected('.s3')).toBe(true)
    expect(rejected('s3.')).toBe(true)
    expect(rejected('s3..ia')).toBe(true)
  })

  it(`allows at most ${TAG_MAX_LENGTH} characters`, () => {
    expect(ok('a'.repeat(TAG_MAX_LENGTH))).toHaveLength(TAG_MAX_LENGTH)
    expect(rejected('a'.repeat(TAG_MAX_LENGTH + 1))).toBe(true)
  })

  it('rejects empty tags and the reserved "general" filter', () => {
    expect(rejected('')).toBe(true)
    expect(rejected('  #  ')).toBe(true)
    expect(rejected('General')).toBe(true)
  })
})
