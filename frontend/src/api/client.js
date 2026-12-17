import axios from 'axios'
import { clearTokens, getAccess, getRefresh, setTokens } from './tokens'

// Dev: http://localhost:8000 (set in docker-compose.yml). Production build: not set, so '' and
// every call goes to /api/... on the same host the page came from (Nginx forwards it to Django).
const baseURL = import.meta.env.VITE_API_URL ?? ''

// The instance every page uses. It carries our interceptors.
const client = axios.create({ baseURL })

// Paths where a 401 means "wrong email/password" or "bad refresh token",
// not "your access token expired", so we must not try to refresh for them.
const AUTH_PATHS = ['/api/auth/login/', '/api/auth/token/refresh/']

// The AuthContext registers a function here that clears the user from React state.
// (A callback avoids this file importing the context, which would be a circular import.)
let onLogout = () => {}
export function setLogoutHandler(fn) {
  onLogout = fn
}

// While a refresh is in progress, this holds its promise so other 401s can wait for it.
let refreshPromise = null

function refreshAccessToken() {
  if (!refreshPromise) {
    // Plain axios, NOT `client`: a failure here must not run our interceptor again (infinite loop).
    refreshPromise = axios
      .post(`${baseURL}/api/auth/token/refresh/`, { refresh: getRefresh() })
      .then((response) => {
        setTokens(response.data.access)
        return response.data.access
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

// Runs before every request: attach the access token if we have one.
client.interceptors.request.use((config) => {
  const access = getAccess()
  if (access) {
    config.headers.Authorization = `Bearer ${access}`
  }
  return config
})

// Runs on every response. Successes pass through; failures land in the second function.
client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const isExpired =
      error.response?.status === 401 &&
      !original._retry &&
      !AUTH_PATHS.some((path) => original.url.includes(path))

    if (!isExpired) {
      return Promise.reject(error)
    }

    original._retry = true // so this request can only be retried once

    // No refresh token means nothing to refresh with: log out right away.
    if (!getRefresh()) {
      clearTokens()
      onLogout()
      return Promise.reject(error)
    }

    try {
      const newAccess = await refreshAccessToken()
      original.headers.Authorization = `Bearer ${newAccess}`
      return client(original) // send the same request again with the new token
    } catch (refreshError) {
      clearTokens()
      onLogout()
      return Promise.reject(refreshError)
    }
  },
)

export default client
