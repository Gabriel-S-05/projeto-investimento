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
import type {
  CreditCard,
  CreditCardFormValues,
} from '../types/credit-card'

type CreditCardsByBankId = Record<string, CreditCard[]>

interface CreditCardsContextValue {
  creditCardsByBankId: CreditCardsByBankId
  getCreditCards: (bankId: string) => CreditCard[]
  getCreditCardById: (
    bankId: string,
    cardId: string,
  ) => CreditCard | null
  getCurrentInvoiceInCents: (bankId: string) => number
  getTotalLimitInCents: (bankId: string) => number
  getUsedLimitInCents: (bankId: string) => number
  getAvailableLimitInCents: (bankId: string) => number
  addCreditCard: (
    bankId: string,
    values: CreditCardFormValues,
  ) => CreditCard
  updateCreditCard: (
    bankId: string,
    cardId: string,
    values: CreditCardFormValues,
  ) => void
  removeCreditCard: (bankId: string, cardId: string) => void
  removeCreditCardsByBank: (bankId: string) => void
}

const CreditCardsContext =
  createContext<CreditCardsContextValue | null>(null)

export function CreditCardsProvider({
  children,
}: {
  children: ReactNode
}) {
  const { overview, refreshFinanceData } = useFinanceData()

  const [creditCardsByBankId, setCreditCardsByBankId] =
    useState<CreditCardsByBankId>({})

  useEffect(() => {
    if (!overview) {
      setCreditCardsByBankId({})
      return
    }

    const grouped: CreditCardsByBankId = {}
    for (const card of overview.cards) {
      grouped[card.bankId] = [
        ...(grouped[card.bankId] ?? []),
        card,
      ]
    }
    setCreditCardsByBankId(grouped)
  }, [overview])

  const getCreditCards = useCallback(
    (bankId: string): CreditCard[] =>
      creditCardsByBankId[bankId] ?? [],
    [creditCardsByBankId],
  )

  const getCreditCardById = useCallback(
    (bankId: string, cardId: string): CreditCard | null =>
      (creditCardsByBankId[bankId] ?? []).find(
        (c) => c.id === cardId,
      ) ?? null,
    [creditCardsByBankId],
  )

  const getCurrentInvoiceInCents = useCallback(
    (bankId: string): number =>
      (creditCardsByBankId[bankId] ?? []).reduce(
        (sum, c) => sum + (c.currentInvoiceInCents ?? 0),
        0,
      ),
    [creditCardsByBankId],
  )

  const getTotalLimitInCents = useCallback(
    (bankId: string): number =>
      (creditCardsByBankId[bankId] ?? []).reduce(
        (sum, c) => sum + (c.totalLimitInCents ?? 0),
        0,
      ),
    [creditCardsByBankId],
  )

  const getUsedLimitInCents = useCallback(
    (bankId: string): number =>
      (creditCardsByBankId[bankId] ?? []).reduce(
        (sum, c) => sum + (c.usedLimitInCents ?? 0),
        0,
      ),
    [creditCardsByBankId],
  )

  const getAvailableLimitInCents = useCallback(
    (bankId: string): number =>
      (creditCardsByBankId[bankId] ?? []).reduce(
        (sum, c) =>
          sum +
          Math.max(
            0,
            (c.totalLimitInCents ?? 0) -
              (c.usedLimitInCents ?? 0),
          ),
        0,
      ),
    [creditCardsByBankId],
  )

  const addCreditCard = useCallback(
    (
      bankId: string,
      values: CreditCardFormValues,
    ): CreditCard => {
      const now = new Date().toISOString()
      const optimistic: CreditCard = {
        id: crypto.randomUUID(),
        bankId,
        nickname: values.nickname.trim(),
        type: values.type,
        category: values.category,
        kind: values.kind,
        totalLimitInCents: values.totalLimitInCents,
        usedLimitInCents: values.usedLimitInCents,
        currentInvoiceInCents: values.currentInvoiceInCents,
        closingDay: values.closingDay,
        dueDay: values.dueDay,
        createdAt: now,
        updatedAt: now,
      }

      setCreditCardsByBankId((current) => ({
        ...current,
        [bankId]: [...(current[bankId] ?? []), optimistic],
      }))

      void financeApi
        .createCard(bankId, {
          nickname: optimistic.nickname,
          type: optimistic.type,
          category: optimistic.category,
          kind: optimistic.kind,
          totalLimitInCents: optimistic.totalLimitInCents,
          usedLimitInCents: optimistic.usedLimitInCents,
          currentInvoiceInCents:
            optimistic.currentInvoiceInCents,
          closingDay: optimistic.closingDay,
          dueDay: optimistic.dueDay,
        })
        .then(() => refreshFinanceData())

      return optimistic
    },
    [refreshFinanceData],
  )

  const updateCreditCard = useCallback(
    (
      bankId: string,
      cardId: string,
      values: CreditCardFormValues,
    ): void => {
      const payload: CreditCardFormValues = {
        ...values,
        nickname: values.nickname.trim(),
      }

      setCreditCardsByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).map((c) =>
          c.id === cardId
            ? {
                ...c,
                ...payload,
                updatedAt: new Date().toISOString(),
              }
            : c,
        ),
      }))

      void financeApi
        .updateCard(bankId, cardId, payload)
        .then(() => refreshFinanceData())
    },
    [refreshFinanceData],
  )

  const removeCreditCard = useCallback(
    (bankId: string, cardId: string): void => {
      setCreditCardsByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).filter(
          (c) => c.id !== cardId,
        ),
      }))

      void financeApi
        .deleteCard(bankId, cardId)
        .then(() => refreshFinanceData())
    },
    [refreshFinanceData],
  )

  const removeCreditCardsByBank = useCallback(
    (bankId: string): void => {
      setCreditCardsByBankId((current) => {
        const next = { ...current }
        delete next[bankId]
        return next
      })
    },
    [],
  )

  const contextValue = useMemo<CreditCardsContextValue>(
    () => ({
      creditCardsByBankId,
      getCreditCards,
      getCreditCardById,
      getCurrentInvoiceInCents,
      getTotalLimitInCents,
      getUsedLimitInCents,
      getAvailableLimitInCents,
      addCreditCard,
      updateCreditCard,
      removeCreditCard,
      removeCreditCardsByBank,
    }),
    [
      creditCardsByBankId,
      getCreditCards,
      getCreditCardById,
      getCurrentInvoiceInCents,
      getTotalLimitInCents,
      getUsedLimitInCents,
      getAvailableLimitInCents,
      addCreditCard,
      updateCreditCard,
      removeCreditCard,
      removeCreditCardsByBank,
    ],
  )

  return (
    <CreditCardsContext.Provider value={contextValue}>
      {children}
    </CreditCardsContext.Provider>
  )
}

export function useCreditCards(): CreditCardsContextValue {
  const context = useContext(CreditCardsContext)

  if (!context) {
    throw new Error(
      'useCreditCards must be used inside CreditCardsProvider',
    )
  }

  return context
}
