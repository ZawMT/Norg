import { describe, expect, it } from 'vitest'
import { APP_VERSIONS, compareVersions, CURRENT_VERSION, parseVersions, versionFromFileName, versionHtml } from './versions'

const order = (names: string[]) => parseVersions(Object.fromEntries(names.map((n) => [`../../versions/${n}`, `# ${n}`]))).map((v) => v.version)

describe('version files', () => {
  it('reads the version from the file name', () => {
    expect(versionFromFileName('../../versions/v0.0.1.md')).toEqual([0, 0, 1])
    expect(versionFromFileName('v10.2.33.md')).toEqual([10, 2, 33])
  })

  it('ignores files that are not named like v1.2.3.md', () => {
    for (const bad of ['README.md', 'v1.2.md', 'v1.2.3.txt', '1.2.3.md', 'v1.2.3-beta.md', 'notes-v1.2.3.md']) {
      expect(versionFromFileName(bad)).toBeNull()
    }
    expect(order(['v0.0.1.md', 'README.md'])).toEqual(['0.0.1'])
  })

  it('orders newest first, comparing numbers rather than text', () => {
    expect(order(['v0.0.1.md', 'v0.0.2.md'])).toEqual(['0.0.2', '0.0.1'])
    expect(order(['v9.0.0.md', 'v10.0.0.md'])).toEqual(['10.0.0', '9.0.0'])
    expect(order(['v0.0.9.md', 'v0.0.10.md', 'v0.1.0.md', 'v1.0.0.md'])).toEqual(['1.0.0', '0.1.0', '0.0.10', '0.0.9'])
    expect(compareVersions([1, 2, 3], [1, 2, 3])).toBe(0)
  })

  it('has no versions when the folder is empty', () => {
    expect(parseVersions({})).toEqual([])
  })

  it('turns the notes into HTML', () => {
    const [v] = parseVersions({ 'v1.0.0.md': '## New\n\n- **Back up** button' })
    expect(versionHtml(v)).toContain('<strong>Back up</strong>')
  })
})

describe('the app’s own version files', () => {
  it('exist, and the current version is the highest', () => {
    expect(APP_VERSIONS.length).toBeGreaterThan(0)
    expect(CURRENT_VERSION).toBe(APP_VERSIONS[0])
  })
})
