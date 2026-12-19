import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { financeApi } from '../../../services/api'
import { useFinanceData } from '../../finance/context/FinanceDataContext'
import type { BankAccountDetails } from '../types/bank-details'

type BankAccountDetailsByBankId = Record<
  string,
  BankAccountDetails
>

interface BankDetailsContextValue {
  accountDetailsByBankId: BankAccountDetailsByBankId
  getAccountDetails: (
    bankId: string,
  ) => BankAccountDetails | null
  saveAccountDetails: (
    accountDetails: BankAccountDetails,
  ) => void
  removeAccountDetails: (bankId: string) => void
  hasAccountDetails: (bankId: string) => boolean
}

const BankDetailsContext =
  createContext<BankDetailsContextValue | null>(null)

export function BankDetailsProvider({
  children,
}: {
  children: ReactNode
}) {
  const { overview, refreshFinanceData } = useFinanceData()

  const [
    accountDetailsByBankId,
    setAccountDetailsByBankId,
  ] = useState<BankAccountDetailsByBankId>({})

  useEffect(() => {
    if (!overview) {
      setAccountDetailsByBankId({})
      return
    }

    const mapped: BankAccountDetailsByBankId = {}

    for (const acc of overview.accounts) {
      const existing = mapped[acc.bankId]
      if (existing) {
        mapped[acc.bankId] = {
          ...existing,
          currentBalanceInCents:
            existing.currentBalanceInCents +
            acc.currentBalanceInCents,
        }
      } else {
        mapped[acc.bankId] = {
          bankId: acc.bankId,
          accountType: acc.accountType,
          nickname: acc.nickname,
          currentBalanceInCents: acc.currentBalanceInCents,
          referenceDate: acc.referenceDate,
          updatedAt: acc.updatedAt,
        }
      }
    }

    setAccountDetailsByBankId(mapped)
  }, [overview])

  const getAccountDetails = useCallback(
    (bankId: string): BankAccountDetails | null =>
      accountDetailsByBankId[bankId] ?? null,
    [accountDetailsByBankId],
  )

  const saveAccountDetails = useCallback(
    (accountDetails: BankAccountDetails): void => {
      setAccountDetailsByBankId((current) => ({
        ...current,
        [accountDetails.bankId]: accountDetails,
      }))

      void financeApi
        .upsertAccount(accountDetails.bankId, {
          accountType: accountDetails.accountType,
          nickname: accountDetails.nickname,
          currentBalanceInCents:
            accountDetails.currentBalanceInCents,
          referenceDate: accountDetails.referenceDate,
        })
        .then(() => refreshFinanceData())
    },
    [refreshFinanceData],
  )

  const removeAccountDetails = useCallback(
    (bankId: string): void => {
      setAccountDetailsByBankId((current) => {
        const next = { ...current }
        delete next[bankId]
        return next
      })
    },
    [],
  )

  const hasAccountDetails = useCallback(
    (bankId: string): boolean =>
      Boolean(accountDetailsByBankId[bankId]),
    [accountDetailsByBankId],
  )

  const contextValue = useMemo<BankDetailsContextValue>(
    () => ({
      accountDetailsByBankId,
      getAccountDetails,
      saveAccountDetails,
      removeAccountDetails,
      hasAccountDetails,
    }),
    [
      accountDetailsByBankId,
      getAccountDetails,
      saveAccountDetails,
      removeAccountDetails,
      hasAccountDetails,
    ],
  )

  return (
    <BankDetailsContext.Provider value={contextValue}>
      {children}
    </BankDetailsContext.Provider>
  )
}

export function useBankDetails(): BankDetailsContextValue {
  const context = useContext(BankDetailsContext)

  if (!context) {
    throw new Error(
      'useBankDetails must be used inside BankDetailsProvider',
    )
  }

  return context
}
