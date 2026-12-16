// The only file that touches localStorage. Everything else asks these helpers,
// so if we ever store tokens somewhere else, this is the one file to change.

const ACCESS_KEY = 'dwelltrack_access'
const REFRESH_KEY = 'dwelltrack_refresh'

export function getAccess() {
  return localStorage.getItem(ACCESS_KEY)
}

export function getRefresh() {
  return localStorage.getItem(REFRESH_KEY)
}

// Login gives us both tokens. A refresh only gives a new access token,
// so the refresh argument is optional.
export function setTokens(access, refresh) {
  localStorage.setItem(ACCESS_KEY, access)
  if (refresh) {
    localStorage.setItem(REFRESH_KEY, refresh)
  }
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}
