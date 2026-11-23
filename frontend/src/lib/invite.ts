/** Beta invite codes: an invite link (/?invite=CODE or #/?invite=CODE) is remembered until sign-up. */
const KEY = 'gp.invite'

export function captureInvite() {
  try {
    const m = `${location.search}&${location.hash}`.match(/[?&]invite=([A-Za-z0-9-]{4,20})/)
    if (m) localStorage.setItem(KEY, m[1].toUpperCase())
  } catch {
    /* private mode: the owner types the code instead */
  }
}

export function storedInvite() {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function clearInvite() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nothing stored */
  }
}
