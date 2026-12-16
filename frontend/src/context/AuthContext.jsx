import { createContext, useContext, useEffect, useState } from 'react'
import client, { setLogoutHandler } from '../api/client'
import { clearTokens, getAccess, getRefresh, setTokens } from '../api/tokens'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // user: null means logged out. loading: true until we know which one it is.
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // If the interceptor gives up on refreshing, it calls this to log us out in React.
    setLogoutHandler(() => setUser(null))

    // On page load: if tokens survived in localStorage, ask the API who we are.
    async function loadUser() {
      if (!getAccess()) {
        setLoading(false)
        return
      }
      try {
        const response = await client.get('/api/auth/me/')
        setUser(response.data)
      } catch {
        setUser(null) // the interceptor already cleared the tokens if refreshing failed
      } finally {
        setLoading(false)
      }
    }
    loadUser()
  }, [])

  async function login(email, password) {
    const tokenResponse = await client.post('/api/auth/login/', { email, password })
    setTokens(tokenResponse.data.access, tokenResponse.data.refresh)
    const meResponse = await client.get('/api/auth/me/')
    setUser(meResponse.data)
    return meResponse.data // the caller uses the role to pick where to navigate
  }

  async function register(data) {
    await client.post('/api/auth/register/', data)
    // Register returns no tokens, so log in with the details they just typed.
    return login(data.email, data.password)
  }

  async function logout() {
    try {
      // Tells the server to blacklist the refresh token so it can never be used again.
      await client.post('/api/auth/logout/', { refresh: getRefresh() })
    } catch {
      // Even if the server call fails, the user asked to log out, so we still do it locally.
    } finally {
      clearTokens()
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

// Components call useAuth() instead of importing the context themselves.
export function useAuth() {
  return useContext(AuthContext)
}
