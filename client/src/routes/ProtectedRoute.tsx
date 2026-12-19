import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'

import { useAuth } from '../features/auth/context/AuthContext'
import { routePaths } from './route-paths'

export function ProtectedRoute({
  children,
}: {
  children: ReactNode
}) {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          color: 'var(--color-text-secondary)',
          fontWeight: 600,
        }}
      >
        Carregando sua sessão financeira...
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to={routePaths.login}
        replace
      />
    )
  }

  return <>{children}</>
}

export function PublicOnlyRoute({
  children,
}: {
  children: ReactNode
}) {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return null
  }

  if (isAuthenticated) {
    return (
      <Navigate
        to={routePaths.banks}
        replace
      />
    )
  }

  return <>{children}</>
}
