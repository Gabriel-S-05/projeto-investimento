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
  IncomeFormValues,
  IncomeSource,
} from '../types/income'

type IncomeSourcesByBankId = Record<string, IncomeSource[]>

interface IncomeContextValue {
  incomeSourcesByBankId: IncomeSourcesByBankId
  getIncomeSources: (bankId: string) => IncomeSource[]
  getIncomeSourceById: (
    bankId: string,
    incomeId: string,
  ) => IncomeSource | null
  getEstimatedMonthlyIncomeInCents: (
    bankId: string,
  ) => number
  addIncomeSource: (
    bankId: string,
    values: IncomeFormValues,
  ) => IncomeSource
  updateIncomeSource: (
    bankId: string,
    incomeId: string,
    values: IncomeFormValues,
  ) => void
  removeIncomeSource: (
    bankId: string,
    incomeId: string,
  ) => void
  removeIncomeSourcesByBank: (bankId: string) => void
}

const IncomeContext =
  createContext<IncomeContextValue | null>(null)

function calculateMonthlyValue(
  incomeSource: IncomeSource,
): number {
  switch (incomeSource.frequency) {
    case 'monthly':
      return incomeSource.amountInCents
    case 'weekly':
      return Math.round(incomeSource.amountInCents * 4.33)
    case 'biweekly':
      return incomeSource.amountInCents * 2
    default:
      return 0
  }
}

export function IncomeProvider({
  children,
}: {
  children: ReactNode
}) {
  const { overview, refreshFinanceData } = useFinanceData()

  const [
    incomeSourcesByBankId,
    setIncomeSourcesByBankId,
  ] = useState<IncomeSourcesByBankId>({})

  useEffect(() => {
    if (!overview) {
      setIncomeSourcesByBankId({})
      return
    }

    const grouped: IncomeSourcesByBankId = {}
    for (const inc of overview.incomes) {
      grouped[inc.bankId] = [
        ...(grouped[inc.bankId] ?? []),
        inc,
      ]
    }
    setIncomeSourcesByBankId(grouped)
  }, [overview])

  const getIncomeSources = useCallback(
    (bankId: string): IncomeSource[] =>
      incomeSourcesByBankId[bankId] ?? [],
    [incomeSourcesByBankId],
  )

  const getIncomeSourceById = useCallback(
    (
      bankId: string,
      incomeId: string,
    ): IncomeSource | null =>
      (incomeSourcesByBankId[bankId] ?? []).find(
        (item) => item.id === incomeId,
      ) ?? null,
    [incomeSourcesByBankId],
  )

  const getEstimatedMonthlyIncomeInCents = useCallback(
    (bankId: string): number =>
      (incomeSourcesByBankId[bankId] ?? []).reduce(
        (sum, item) => sum + calculateMonthlyValue(item),
        0,
      ),
    [incomeSourcesByBankId],
  )

  const addIncomeSource = useCallback(
    (
      bankId: string,
      values: IncomeFormValues,
    ): IncomeSource => {
      const now = new Date().toISOString()
      const optimistic: IncomeSource = {
        id: crypto.randomUUID(),
        bankId,
        description: values.description.trim(),
        type: values.type,
        amountInCents: Math.max(
          0,
          Math.round(values.amountInCents),
        ),
        frequency: values.frequency,
        paymentDay:
          values.frequency === 'monthly'
            ? values.paymentDay
            : null,
        isVariableAmount: values.isVariableAmount,
        createdAt: now,
        updatedAt: now,
      }

      setIncomeSourcesByBankId((current) => ({
        ...current,
        [bankId]: [...(current[bankId] ?? []), optimistic],
      }))

      void financeApi
        .createIncome(bankId, {
          description: optimistic.description,
          type: optimistic.type,
          amountInCents: optimistic.amountInCents,
          frequency: optimistic.frequency,
          paymentDay: optimistic.paymentDay,
          isVariableAmount: optimistic.isVariableAmount,
        })
        .then(() => refreshFinanceData())

      return optimistic
    },
    [refreshFinanceData],
  )

  const updateIncomeSource = useCallback(
    (
      bankId: string,
      incomeId: string,
      values: IncomeFormValues,
    ): void => {
      const normalizedPayload: IncomeFormValues = {
        description: values.description.trim(),
        type: values.type,
        amountInCents: Math.max(
          0,
          Math.round(values.amountInCents),
        ),
        frequency: values.frequency,
        paymentDay:
          values.frequency === 'monthly'
            ? values.paymentDay
            : null,
        isVariableAmount: values.isVariableAmount,
      }

      setIncomeSourcesByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).map((item) =>
          item.id === incomeId
            ? {
                ...item,
                ...normalizedPayload,
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),
      }))

      void financeApi
        .updateIncome(bankId, incomeId, normalizedPayload)
        .then(() => refreshFinanceData())
    },
    [refreshFinanceData],
  )

  const removeIncomeSource = useCallback(
    (bankId: string, incomeId: string): void => {
      setIncomeSourcesByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).filter(
          (item) => item.id !== incomeId,
        ),
      }))

      void financeApi
        .deleteIncome(bankId, incomeId)
        .then(() => refreshFinanceData())
    },
    [refreshFinanceData],
  )

  const removeIncomeSourcesByBank = useCallback(
    (bankId: string): void => {
      setIncomeSourcesByBankId((current) => {
        const next = { ...current }
        delete next[bankId]
        return next
      })
    },
    [],
  )

  const contextValue = useMemo<IncomeContextValue>(
    () => ({
      incomeSourcesByBankId,
      getIncomeSources,
      getIncomeSourceById,
      getEstimatedMonthlyIncomeInCents,
      addIncomeSource,
      updateIncomeSource,
      removeIncomeSource,
      removeIncomeSourcesByBank,
    }),
    [
      incomeSourcesByBankId,
      getIncomeSources,
      getIncomeSourceById,
      getEstimatedMonthlyIncomeInCents,
      addIncomeSource,
      updateIncomeSource,
      removeIncomeSource,
      removeIncomeSourcesByBank,
    ],
  )

  return (
    <IncomeContext.Provider value={contextValue}>
      {children}
    </IncomeContext.Provider>
  )
}

export function useIncome(): IncomeContextValue {
  const context = useContext(IncomeContext)

  if (!context) {
    throw new Error(
      'useIncome must be used inside IncomeProvider',
    )
  }

  return context
}
