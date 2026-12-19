import {
  createBrowserRouter,
  Navigate,
} from 'react-router-dom'

import { LoginPage } from '../features/auth/pages/LoginPage'
import { RegisterPage } from '../features/auth/pages/RegisterPage'
import { BanksPage } from '../features/banks/pages/BankPage'
import { BankDetailsPage } from '../features/banks/pages/BankDetailsPage'

import {
  ProtectedRoute,
  PublicOnlyRoute,
} from './ProtectedRoute'
import { routePaths } from './route-paths'

export const appRouter = createBrowserRouter([
  {
    path: routePaths.home,
    element: (
      <Navigate
        to={routePaths.banks}
        replace
      />
    ),
  },
  {
    path: routePaths.login,
    element: (
      <PublicOnlyRoute>
        <LoginPage />
      </PublicOnlyRoute>
    ),
  },
  {
    path: routePaths.register,
    element: (
      <PublicOnlyRoute>
        <RegisterPage />
      </PublicOnlyRoute>
    ),
  },
  {
    path: routePaths.banks,
    element: (
      <ProtectedRoute>
        <BanksPage />
      </ProtectedRoute>
    ),
  },
  {
    path: routePaths.bankDetails,
    element: (
      <ProtectedRoute>
        <BankDetailsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '*',
    element: (
      <Navigate
        to={routePaths.banks}
        replace
      />
    ),
  },
])
