import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import {
  authApi,
  cleanupLegacyLocalStorage,
  getSessionToken,
  openFinanceApi,
  setSessionToken,
  type ApiUser,
} from '../../../services/api'

interface RegisterInput {
  username: string
  email: string
  password: string
  banks: string[]
}

interface AuthContextValue {
  user: ApiUser | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (
    username: string,
    password: string,
  ) => Promise<void>
  registerAndConnectBanks: (
    input: RegisterInput,
  ) => Promise<void>
  logout: () => void
  refreshSession: () => Promise<void>
}

const AuthContext =
  createContext<AuthContextValue | null>(null)

export function AuthProvider({
  children,
}: {
  children: ReactNode
}) {
  const [user, setUser] = useState<ApiUser | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(
    () => Boolean(getSessionToken()),
  )

  const refreshSession = useCallback(async () => {
    const token = getSessionToken()

    if (!token) {
      setUser(null)
      setIsLoading(false)
      return
    }

    try {
      const meResponse = await authApi.me()
      setUser(meResponse.user)
    } catch {
      setSessionToken(null)
      setUser(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    cleanupLegacyLocalStorage()
    void refreshSession()
  }, [refreshSession])

  const login = useCallback(
    async (
      username: string,
      password: string,
    ): Promise<void> => {
      const response = await authApi.login({
        username,
        password,
      })

      setSessionToken(response.token)
      setUser(response.user)
    },
    [],
  )

  const registerAndConnectBanks = useCallback(
    async (input: RegisterInput): Promise<void> => {
      const response = await authApi.register({
        username: input.username,
        email: input.email,
        password: input.password,
        banks: input.banks,
      })

      setSessionToken(response.token)

      // Check Open Finance mode: in LOCAL_SIMULATOR, auto-sync the selected banks immediately so the dashboard opens populated!
      try {
        const status = await openFinanceApi.getStatus()
        if (
          status.mode === 'LOCAL_SIMULATOR' &&
          input.banks.length > 0
        ) {
          for (const bankCode of input.banks) {
            await openFinanceApi.connectBank({
              bankCode,
              simulate: true,
            })
          }
        }
      } catch {
        // Non-blocking: user can also trigger sync manually on BanksPage
      }

      setUser(response.user)
    },
    [],
  )

  const logout = useCallback(() => {
    setSessionToken(null)
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      registerAndConnectBanks,
      logout,
      refreshSession,
    }),
    [
      user,
      isLoading,
      login,
      registerAndConnectBanks,
      logout,
      refreshSession,
    ],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth must be used inside AuthProvider',
    )
  }

  return context
}
