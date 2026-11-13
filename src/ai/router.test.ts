import { describe, expect, it } from 'vitest'
import { decideRoute } from './router.ts'

describe('decideRoute', () => {
  it('prefers the on-device model when it is available and enabled', () => {
    expect(decideRoute({ online: true, onDeviceAvailable: true, onDeviceEnabled: true })).toBe(
      'ON_DEVICE',
    )
  })

  it('still uses the on-device model with no network', () => {
    expect(decideRoute({ online: false, onDeviceAvailable: true, onDeviceEnabled: true })).toBe(
      'ON_DEVICE',
    )
  })

  it('falls back to the cloud when the kill switch is on', () => {
    expect(decideRoute({ online: true, onDeviceAvailable: true, onDeviceEnabled: false })).toBe(
      'CLOUD',
    )
  })

  it('falls back to the cloud when no on-device model is present', () => {
    expect(decideRoute({ online: true, onDeviceAvailable: false, onDeviceEnabled: true })).toBe(
      'CLOUD',
    )
  })

  it('uses rules only when offline with no on-device model', () => {
    expect(decideRoute({ online: false, onDeviceAvailable: false, onDeviceEnabled: true })).toBe(
      'RULES_ONLY',
    )
  })

  it('uses rules only when offline and the kill switch is on', () => {
    expect(decideRoute({ online: false, onDeviceAvailable: true, onDeviceEnabled: false })).toBe(
      'RULES_ONLY',
    )
  })
})
