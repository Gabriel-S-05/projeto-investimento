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
  Investment,
  InvestmentFormValues,
  InvestmentStatus,
} from '../types/investment'

type InvestmentsByBankId = Record<string, Investment[]>

interface InvestmentSummary {
  investedAmountInCents: number
  currentAmountInCents: number
  resultInCents: number
  returnPercentage: number
}

interface InvestmentsContextValue {
  investmentsByBankId: InvestmentsByBankId
  getInvestments: (bankId: string) => Investment[]
  getActiveInvestments: (bankId: string) => Investment[]
  getInvestmentById: (
    bankId: string,
    investmentId: string,
  ) => Investment | null
  getTotalInvestedInCents: (bankId: string) => number
  getTotalCurrentAmountInCents: (bankId: string) => number
  getTotalResultInCents: (bankId: string) => number
  getInvestmentResultInCents: (
    bankId: string,
    investmentId: string,
  ) => number | null
  getInvestmentReturnPercentage: (
    bankId: string,
    investmentId: string,
  ) => number | null
  getInvestmentSummary: (
    bankId: string,
  ) => InvestmentSummary
  addInvestment: (
    bankId: string,
    values: InvestmentFormValues,
  ) => Investment
  updateInvestment: (
    bankId: string,
    investmentId: string,
    values: InvestmentFormValues,
  ) => void
  updateInvestmentStatus: (
    bankId: string,
    investmentId: string,
    status: InvestmentStatus,
  ) => void
  removeInvestment: (
    bankId: string,
    investmentId: string,
  ) => void
  removeInvestmentsByBank: (bankId: string) => void
}

const InvestmentsContext =
  createContext<InvestmentsContextValue | null>(null)

function calculateReturnPercentage(
  investedAmountInCents: number,
  currentAmountInCents: number,
): number {
  if (investedAmountInCents <= 0) {
    return 0
  }

  return (
    ((currentAmountInCents - investedAmountInCents) /
      investedAmountInCents) *
    100
  )
}

export function InvestmentsProvider({
  children,
}: {
  children: ReactNode
}) {
  const { overview, refreshFinanceData } = useFinanceData()

  const [investmentsByBankId, setInvestmentsByBankId] =
    useState<InvestmentsByBankId>({})

  useEffect(() => {
    if (!overview) {
      setInvestmentsByBankId({})
      return
    }

    const grouped: InvestmentsByBankId = {}
    for (const inv of overview.investments) {
      grouped[inv.bankId] = [
        ...(grouped[inv.bankId] ?? []),
        inv,
      ]
    }
    setInvestmentsByBankId(grouped)
  }, [overview])

  const getInvestments = useCallback(
    (bankId: string): Investment[] =>
      investmentsByBankId[bankId] ?? [],
    [investmentsByBankId],
  )

  const getActiveInvestments = useCallback(
    (bankId: string): Investment[] =>
      (investmentsByBankId[bankId] ?? []).filter(
        (inv) => inv.status === 'active',
      ),
    [investmentsByBankId],
  )

  const getInvestmentById = useCallback(
    (
      bankId: string,
      investmentId: string,
    ): Investment | null =>
      (investmentsByBankId[bankId] ?? []).find(
        (inv) => inv.id === investmentId,
      ) ?? null,
    [investmentsByBankId],
  )

  const getTotalInvestedInCents = useCallback(
    (bankId: string): number =>
      (investmentsByBankId[bankId] ?? []).reduce(
        (sum, inv) =>
          inv.status === 'active'
            ? sum + inv.investedAmountInCents
            : sum,
        0,
      ),
    [investmentsByBankId],
  )

  const getTotalCurrentAmountInCents = useCallback(
    (bankId: string): number =>
      (investmentsByBankId[bankId] ?? []).reduce(
        (sum, inv) =>
          inv.status === 'active'
            ? sum + inv.currentAmountInCents
            : sum,
        0,
      ),
    [investmentsByBankId],
  )

  const getTotalResultInCents = useCallback(
    (bankId: string): number =>
      (investmentsByBankId[bankId] ?? []).reduce(
        (sum, inv) =>
          inv.status === 'active'
            ? sum +
              (inv.currentAmountInCents -
                inv.investedAmountInCents)
            : sum,
        0,
      ),
    [investmentsByBankId],
  )

  const getInvestmentResultInCents = useCallback(
    (
      bankId: string,
      investmentId: string,
    ): number | null => {
      const inv = (
        investmentsByBankId[bankId] ?? []
      ).find((item) => item.id === investmentId)

      return inv
        ? inv.currentAmountInCents -
            inv.investedAmountInCents
        : null
    },
    [investmentsByBankId],
  )

  const getInvestmentReturnPercentage = useCallback(
    (
      bankId: string,
      investmentId: string,
    ): number | null => {
      const inv = (
        investmentsByBankId[bankId] ?? []
      ).find((item) => item.id === investmentId)

      return inv
        ? calculateReturnPercentage(
            inv.investedAmountInCents,
            inv.currentAmountInCents,
          )
        : null
    },
    [investmentsByBankId],
  )

  const getInvestmentSummary = useCallback(
    (bankId: string): InvestmentSummary => {
      const active = (
        investmentsByBankId[bankId] ?? []
      ).filter((inv) => inv.status === 'active')

      const investedAmountInCents = active.reduce(
        (sum, inv) => sum + inv.investedAmountInCents,
        0,
      )
      const currentAmountInCents = active.reduce(
        (sum, inv) => sum + inv.currentAmountInCents,
        0,
      )
      const resultInCents =
        currentAmountInCents - investedAmountInCents

      return {
        investedAmountInCents,
        currentAmountInCents,
        resultInCents,
        returnPercentage: calculateReturnPercentage(
          investedAmountInCents,
          currentAmountInCents,
        ),
      }
    },
    [investmentsByBankId],
  )

  const addInvestment = useCallback(
    (
      bankId: string,
      values: InvestmentFormValues,
    ): Investment => {
      const now = new Date().toISOString()
      const optimistic: Investment = {
        id: crypto.randomUUID(),
        bankId,
        name: values.name.trim(),
        category: values.category,
        liquidity: values.liquidity,
        status: 'active',
        investedAmountInCents: values.investedAmountInCents,
        currentAmountInCents: values.currentAmountInCents,
        applicationDate: values.applicationDate,
        referenceDate: values.referenceDate,
        maturityDate: values.maturityDate || null,
        notes: values.notes?.trim() || null,
        createdAt: now,
        updatedAt: now,
      }

      setInvestmentsByBankId((current) => ({
        ...current,
        [bankId]: [...(current[bankId] ?? []), optimistic],
      }))

      void financeApi
        .createInvestment(bankId, {
          name: optimistic.name,
          category: optimistic.category,
          liquidity: optimistic.liquidity,
          investedAmountInCents:
            optimistic.investedAmountInCents,
          currentAmountInCents:
            optimistic.currentAmountInCents,
          applicationDate: optimistic.applicationDate,
          referenceDate: optimistic.referenceDate,
          maturityDate: optimistic.maturityDate,
          notes: optimistic.notes,
        })
        .then(() => refreshFinanceData())

      return optimistic
    },
    [refreshFinanceData],
  )

  const updateInvestment = useCallback(
    (
      bankId: string,
      investmentId: string,
      values: InvestmentFormValues,
    ): void => {
      setInvestmentsByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).map((inv) =>
          inv.id === investmentId
            ? {
                ...inv,
                ...values,
                name: values.name.trim(),
                updatedAt: new Date().toISOString(),
              }
            : inv,
        ),
      }))
    },
    [],
  )

  const updateInvestmentStatus = useCallback(
    (
      bankId: string,
      investmentId: string,
      status: InvestmentStatus,
    ): void => {
      setInvestmentsByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).map((inv) =>
          inv.id === investmentId
            ? {
                ...inv,
                status,
                updatedAt: new Date().toISOString(),
              }
            : inv,
        ),
      }))
    },
    [],
  )

  const removeInvestment = useCallback(
    (bankId: string, investmentId: string): void => {
      setInvestmentsByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).filter(
          (inv) => inv.id !== investmentId,
        ),
      }))
    },
    [],
  )

  const removeInvestmentsByBank = useCallback(
    (bankId: string): void => {
      setInvestmentsByBankId((current) => {
        const next = { ...current }
        delete next[bankId]
        return next
      })
    },
    [],
  )

  const contextValue = useMemo<InvestmentsContextValue>(
    () => ({
      investmentsByBankId,
      getInvestments,
      getActiveInvestments,
      getInvestmentById,
      getTotalInvestedInCents,
      getTotalCurrentAmountInCents,
      getTotalResultInCents,
      getInvestmentResultInCents,
      getInvestmentReturnPercentage,
      getInvestmentSummary,
      addInvestment,
      updateInvestment,
      updateInvestmentStatus,
      removeInvestment,
      removeInvestmentsByBank,
    }),
    [
      investmentsByBankId,
      getInvestments,
      getActiveInvestments,
      getInvestmentById,
      getTotalInvestedInCents,
      getTotalCurrentAmountInCents,
      getTotalResultInCents,
      getInvestmentResultInCents,
      getInvestmentReturnPercentage,
      getInvestmentSummary,
      addInvestment,
      updateInvestment,
      updateInvestmentStatus,
      removeInvestment,
      removeInvestmentsByBank,
    ],
  )

  return (
    <InvestmentsContext.Provider value={contextValue}>
      {children}
    </InvestmentsContext.Provider>
  )
}

export function useInvestments(): InvestmentsContextValue {
  const context = useContext(InvestmentsContext)

  if (!context) {
    throw new Error(
      'useInvestments must be used inside InvestmentsProvider',
    )
  }

  return context
}
