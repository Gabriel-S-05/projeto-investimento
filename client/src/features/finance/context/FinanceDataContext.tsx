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
  financeApi,
  MAX_CONNECTED_BANKS,
  openFinanceApi,
  type CreateManualTransactionPayload,
  type FinanceOverviewResponse,
  type FixedExpensePayload,
} from '../../../services/api'
import { openPluggyConnectWidget } from '../../../services/pluggy-connect-loader'
import { useAuth } from '../../auth/context/AuthContext'

interface FinanceDataContextValue {
  overview: FinanceOverviewResponse | null
  openFinanceMode: 'PLUGGY_LIVE' | 'LOCAL_SIMULATOR'
  passportAvailableBanks: string[]
  maxBanks: number
  isLoadingData: boolean
  syncingBankCode: string | null
  errorMessage: string | null
  refreshFinanceData: () => Promise<void>
  connectBanks: (bankCodes: string[]) => Promise<void>
  connectByItemId: (pluggyItemId: string) => Promise<void>
  syncPassportWallet: () => Promise<void>
  openLivePluggyWidget: (
    preferredBankCode?: string,
  ) => Promise<boolean>
  syncBank: (bankCode: string) => Promise<void>
  disconnectBank: (bankCode: string) => Promise<void>
  addManualTransaction: (
    payload: CreateManualTransactionPayload,
  ) => Promise<void>
  removeManualTransaction: (
    transactionId: string,
  ) => Promise<void>
  addFixedExpense: (
    payload: FixedExpensePayload,
  ) => Promise<void>
  editFixedExpense: (
    id: string,
    payload: FixedExpensePayload,
  ) => Promise<void>
  toggleFixedExpenseStatus: (
    id: string,
    status: 'active' | 'completed',
  ) => Promise<void>
  removeFixedExpense: (id: string) => Promise<void>
}

const FinanceDataContext =
  createContext<FinanceDataContextValue | null>(null)

export function FinanceDataProvider({
  children,
}: {
  children: ReactNode
}) {
  const { isAuthenticated, user } = useAuth()

  const [overview, setOverview] =
    useState<FinanceOverviewResponse | null>(null)
  const [openFinanceMode, setOpenFinanceMode] = useState<
    'PLUGGY_LIVE' | 'LOCAL_SIMULATOR'
  >('LOCAL_SIMULATOR')
  const [
    passportAvailableBanks,
    setPassportAvailableBanks,
  ] = useState<string[]>([])
  const [maxBanks, setMaxBanks] = useState<number>(
    MAX_CONNECTED_BANKS,
  )
  const [isLoadingData, setIsLoadingData] =
    useState<boolean>(false)
  const [syncingBankCode, setSyncingBankCode] = useState<
    string | null
  >(null)
  const [errorMessage, setErrorMessage] = useState<
    string | null
  >(null)

  const refreshFinanceData = useCallback(async () => {
    if (!isAuthenticated) {
      setOverview(null)
      return
    }

    setIsLoadingData(true)
    setErrorMessage(null)

    try {
      const [statusData, overviewData] = await Promise.all([
        openFinanceApi.getStatus(),
        financeApi.getOverview(),
      ])

      setOpenFinanceMode(statusData.mode)
      setPassportAvailableBanks(
        statusData.passportAvailableBanks ?? [],
      )
      setMaxBanks(statusData.maxBanks)
      setOverview(overviewData)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Falha ao carregar dados financeiros.',
      )
    } finally {
      setIsLoadingData(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (isAuthenticated && user) {
      void refreshFinanceData()
    } else {
      setOverview(null)
    }
  }, [isAuthenticated, user, refreshFinanceData])

  const openLivePluggyWidget = useCallback(
    async (
      preferredBankCode?: string,
    ): Promise<boolean> => {
      setErrorMessage(null)
      const tokenRes =
        await openFinanceApi.createConnectToken({
          bankCode: preferredBankCode,
        })

      if (tokenRes.mode === 'LOCAL_SIMULATOR') {
        if (preferredBankCode) {
          setSyncingBankCode(preferredBankCode)
          try {
            await openFinanceApi.connectBank({
              bankCode: preferredBankCode,
              simulate: true,
            })
            await refreshFinanceData()
            return true
          } finally {
            setSyncingBankCode(null)
          }
        }
        return false
      }

      const pluggyItemId = await openPluggyConnectWidget(
        tokenRes.accessToken,
      )

      if (!pluggyItemId) {
        return false
      }

      setSyncingBankCode(preferredBankCode ?? 'pluggy')
      try {
        await openFinanceApi.connectBank({
          pluggyItemId,
          bankCode: preferredBankCode,
        })
        await refreshFinanceData()
        return true
      } finally {
        setSyncingBankCode(null)
      }
    },
    [refreshFinanceData],
  )

  const connectByItemId = useCallback(
    async (pluggyItemId: string): Promise<void> => {
      const trimmed = pluggyItemId.trim()
      if (!trimmed) return

      setErrorMessage(null)
      setSyncingBankCode('passport')
      try {
        await openFinanceApi.connectBank({
          pluggyItemId: trimmed,
        })
        await refreshFinanceData()
      } finally {
        setSyncingBankCode(null)
      }
    },
    [refreshFinanceData],
  )

  const syncPassportWallet = useCallback(async (): Promise<void> => {
    setErrorMessage(null)
    setSyncingBankCode('passport')
    try {
      await openFinanceApi.syncPassportBanks()
      await refreshFinanceData()
    } finally {
      setSyncingBankCode(null)
    }
  }, [refreshFinanceData])

  const connectBanks = useCallback(
    async (bankCodes: string[]): Promise<void> => {
      if (bankCodes.length === 0) {
        return
      }

      setErrorMessage(null)

      for (const code of bankCodes) {
        const isPassportBank =
          passportAvailableBanks.includes(code.toLowerCase())

        if (
          openFinanceMode === 'PLUGGY_LIVE' &&
          !isPassportBank
        ) {
          await openLivePluggyWidget(code)
          continue
        }

        setSyncingBankCode(code)
        try {
          await openFinanceApi.connectBank({
            bankCode: code,
            simulate: openFinanceMode !== 'PLUGGY_LIVE',
          })
        } finally {
          setSyncingBankCode(null)
        }
      }

      await refreshFinanceData()
    },
    [
      openFinanceMode,
      openLivePluggyWidget,
      passportAvailableBanks,
      refreshFinanceData,
    ],
  )

  const syncBank = useCallback(
    async (bankCode: string): Promise<void> => {
      setErrorMessage(null)
      setSyncingBankCode(bankCode)

      try {
        await openFinanceApi.syncBank(bankCode)
        await refreshFinanceData()
      } finally {
        setSyncingBankCode(null)
      }
    },
    [refreshFinanceData],
  )

  const disconnectBank = useCallback(
    async (bankCode: string): Promise<void> => {
      setErrorMessage(null)
      setSyncingBankCode(bankCode)

      try {
        await openFinanceApi.disconnectBank(bankCode)
        await refreshFinanceData()
      } finally {
        setSyncingBankCode(null)
      }
    },
    [refreshFinanceData],
  )

  const addManualTransaction = useCallback(
    async (
      payload: CreateManualTransactionPayload,
    ): Promise<void> => {
      setErrorMessage(null)
      await financeApi.createTransaction(payload)
      await refreshFinanceData()
    },
    [refreshFinanceData],
  )

  const removeManualTransaction = useCallback(
    async (transactionId: string): Promise<void> => {
      setErrorMessage(null)
      await financeApi.deleteTransaction(transactionId)
      await refreshFinanceData()
    },
    [refreshFinanceData],
  )

  const addFixedExpense = useCallback(
    async (payload: FixedExpensePayload): Promise<void> => {
      setErrorMessage(null)
      await financeApi.createFixedExpense(payload)
      await refreshFinanceData()
    },
    [refreshFinanceData],
  )

  const editFixedExpense = useCallback(
    async (
      id: string,
      payload: FixedExpensePayload,
    ): Promise<void> => {
      setErrorMessage(null)
      await financeApi.updateFixedExpense(id, payload)
      await refreshFinanceData()
    },
    [refreshFinanceData],
  )

  const toggleFixedExpenseStatus = useCallback(
    async (
      id: string,
      status: 'active' | 'completed',
    ): Promise<void> => {
      setErrorMessage(null)
      await financeApi.setFixedExpenseStatus(id, status)
      await refreshFinanceData()
    },
    [refreshFinanceData],
  )

  const removeFixedExpense = useCallback(
    async (id: string): Promise<void> => {
      setErrorMessage(null)
      await financeApi.deleteFixedExpense(id)
      await refreshFinanceData()
    },
    [refreshFinanceData],
  )

  const value = useMemo<FinanceDataContextValue>(
    () => ({
      overview,
      openFinanceMode,
      passportAvailableBanks,
      maxBanks,
      isLoadingData,
      syncingBankCode,
      errorMessage,
      refreshFinanceData,
      connectBanks,
      connectByItemId,
      syncPassportWallet,
      openLivePluggyWidget,
      syncBank,
      disconnectBank,
      addManualTransaction,
      removeManualTransaction,
      addFixedExpense,
      editFixedExpense,
      toggleFixedExpenseStatus,
      removeFixedExpense,
    }),
    [
      overview,
      openFinanceMode,
      passportAvailableBanks,
      maxBanks,
      isLoadingData,
      syncingBankCode,
      errorMessage,
      refreshFinanceData,
      connectBanks,
      connectByItemId,
      syncPassportWallet,
      openLivePluggyWidget,
      syncBank,
      disconnectBank,
      addManualTransaction,
      removeManualTransaction,
      addFixedExpense,
      editFixedExpense,
      toggleFixedExpenseStatus,
      removeFixedExpense,
    ],
  )

  return (
    <FinanceDataContext.Provider value={value}>
      {children}
    </FinanceDataContext.Provider>
  )
}

export function useFinanceData(): FinanceDataContextValue {
  const context = useContext(FinanceDataContext)

  if (!context) {
    throw new Error(
      'useFinanceData must be used inside FinanceDataProvider',
    )
  }

  return context
}
