const KEY = 'tagline.handsFree.v1'

/** The medic's hands-free choice. Storage can throw (private mode), so it is optional. */
export function getHandsFree(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function setHandsFree(on: boolean): void {
  try {
    window.localStorage.setItem(KEY, on ? '1' : '0')
  } catch {
    // The setting only lasts for this page.
  }
}
