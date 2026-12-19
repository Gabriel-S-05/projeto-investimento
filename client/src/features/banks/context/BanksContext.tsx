import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from 'react'

import { MAX_CONNECTED_BANKS } from '../../../services/api'
import { useFinanceData } from '../../finance/context/FinanceDataContext'
import {
  banks,
  type BankOption,
} from '../data/bank'

interface BanksContextValue {
  selectedBankIds: string[]
  selectedBanks: BankOption[]
  availableBanks: BankOption[]
  maxBanks: number
  remainingSlots: number
  isLimitReached: boolean
  setSelectedBanks: (bankIds: string[]) => void
  addBanks: (bankIds: string[]) => void
  removeBank: (bankId: string) => void
  hasBank: (bankId: string) => boolean
}

const BanksContext =
  createContext<BanksContextValue | null>(null)

export function BanksProvider({
  children,
}: {
  children: ReactNode
}) {
  const {
    overview,
    maxBanks,
    connectBanks,
    disconnectBank,
  } = useFinanceData()

  const selectedBankIds = useMemo(() => {
    if (!overview?.banks) {
      return []
    }

    return overview.banks.map((b) => b.bankCode)
  }, [overview])

  const effectiveMaxBanks =
    maxBanks || MAX_CONNECTED_BANKS
  const remainingSlots = Math.max(
    0,
    effectiveMaxBanks - selectedBankIds.length,
  )
  const isLimitReached = remainingSlots === 0

  const setSelectedBanks = useCallback(
    (bankIds: string[]) => {
      const toAdd = bankIds
        .filter((id) => !selectedBankIds.includes(id))
        .slice(0, remainingSlots)
      if (toAdd.length > 0) {
        void connectBanks(toAdd)
      }
    },
    [connectBanks, remainingSlots, selectedBankIds],
  )

  const addBanks = useCallback(
    (bankIds: string[]) => {
      const uniqueToAdd = [
        ...new Set(
          bankIds.filter(
            (id) => !selectedBankIds.includes(id),
          ),
        ),
      ].slice(0, remainingSlots)

      if (uniqueToAdd.length > 0) {
        void connectBanks(uniqueToAdd)
      }
    },
    [connectBanks, remainingSlots, selectedBankIds],
  )

  const removeBank = useCallback(
    (bankId: string) => {
      void disconnectBank(bankId)
    },
    [disconnectBank],
  )

  const hasBank = useCallback(
    (bankId: string) => selectedBankIds.includes(bankId),
    [selectedBankIds],
  )

  const selectedBanks = useMemo(
    () =>
      banks.filter((bank) =>
        selectedBankIds.includes(bank.value),
      ),
    [selectedBankIds],
  )

  const availableBanks = useMemo(
    () =>
      banks.filter(
        (bank) => !selectedBankIds.includes(bank.value),
      ),
    [selectedBankIds],
  )

  const contextValue = useMemo<BanksContextValue>(
    () => ({
      selectedBankIds,
      selectedBanks,
      availableBanks,
      maxBanks: effectiveMaxBanks,
      remainingSlots,
      isLimitReached,
      setSelectedBanks,
      addBanks,
      removeBank,
      hasBank,
    }),
    [
      selectedBankIds,
      selectedBanks,
      availableBanks,
      effectiveMaxBanks,
      remainingSlots,
      isLimitReached,
      setSelectedBanks,
      addBanks,
      removeBank,
      hasBank,
    ],
  )

  return (
    <BanksContext.Provider value={contextValue}>
      {children}
    </BanksContext.Provider>
  )
}

export function useBanks(): BanksContextValue {
  const context = useContext(BanksContext)

  if (!context) {
    throw new Error(
      'useBanks must be used inside BanksProvider',
    )
  }

  return context
}
