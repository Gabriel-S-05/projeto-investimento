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
  InstallmentFormValues,
  InstallmentPurchase,
  InstallmentStatus,
} from '../types/installment'

type InstallmentsByBankId = Record<
  string,
  InstallmentPurchase[]
>

interface InstallmentsContextValue {
  installmentsByBankId: InstallmentsByBankId
  getInstallments: (bankId: string) => InstallmentPurchase[]
  getInstallmentsByCard: (
    bankId: string,
    cardId: string,
  ) => InstallmentPurchase[]
  getInstallmentById: (
    bankId: string,
    installmentId: string,
  ) => InstallmentPurchase | null
  getActiveInstallments: (
    bankId: string,
  ) => InstallmentPurchase[]
  getMonthlyCommitmentInCents: (bankId: string) => number
  getMonthlyCommitmentByCardInCents: (
    bankId: string,
    cardId: string,
  ) => number
  addInstallment: (
    bankId: string,
    values: InstallmentFormValues,
  ) => InstallmentPurchase
  updateInstallment: (
    bankId: string,
    installmentId: string,
    values: InstallmentFormValues,
  ) => void
  updateInstallmentProgress: (
    bankId: string,
    installmentId: string,
    currentInstallment: number,
  ) => void
  updateInstallmentStatus: (
    bankId: string,
    installmentId: string,
    status: InstallmentStatus,
  ) => void
  removeInstallment: (
    bankId: string,
    installmentId: string,
  ) => void
  removeInstallmentsByCard: (
    bankId: string,
    cardId: string,
  ) => void
  removeInstallmentsByBank: (bankId: string) => void
}

const InstallmentsContext =
  createContext<InstallmentsContextValue | null>(null)

export function InstallmentsProvider({
  children,
}: {
  children: ReactNode
}) {
  const { overview, refreshFinanceData } = useFinanceData()

  const [installmentsByBankId, setInstallmentsByBankId] =
    useState<InstallmentsByBankId>({})

  useEffect(() => {
    if (!overview) {
      setInstallmentsByBankId({})
      return
    }

    const grouped: InstallmentsByBankId = {}
    for (const item of overview.installments) {
      grouped[item.bankId] = [
        ...(grouped[item.bankId] ?? []),
        item,
      ]
    }
    setInstallmentsByBankId(grouped)
  }, [overview])

  const getInstallments = useCallback(
    (bankId: string): InstallmentPurchase[] =>
      installmentsByBankId[bankId] ?? [],
    [installmentsByBankId],
  )

  const getInstallmentsByCard = useCallback(
    (
      bankId: string,
      cardId: string,
    ): InstallmentPurchase[] =>
      (installmentsByBankId[bankId] ?? []).filter(
        (i) => i.cardId === cardId,
      ),
    [installmentsByBankId],
  )

  const getInstallmentById = useCallback(
    (
      bankId: string,
      installmentId: string,
    ): InstallmentPurchase | null =>
      (installmentsByBankId[bankId] ?? []).find(
        (i) => i.id === installmentId,
      ) ?? null,
    [installmentsByBankId],
  )

  const getActiveInstallments = useCallback(
    (bankId: string): InstallmentPurchase[] =>
      (installmentsByBankId[bankId] ?? []).filter(
        (i) => i.status === 'active',
      ),
    [installmentsByBankId],
  )

  const getMonthlyCommitmentInCents = useCallback(
    (bankId: string): number =>
      (installmentsByBankId[bankId] ?? []).reduce(
        (sum, i) =>
          i.status === 'active'
            ? sum + i.installmentAmountInCents
            : sum,
        0,
      ),
    [installmentsByBankId],
  )

  const getMonthlyCommitmentByCardInCents = useCallback(
    (bankId: string, cardId: string): number =>
      (installmentsByBankId[bankId] ?? []).reduce(
        (sum, i) =>
          i.cardId === cardId && i.status === 'active'
            ? sum + i.installmentAmountInCents
            : sum,
        0,
      ),
    [installmentsByBankId],
  )

  const addInstallment = useCallback(
    (
      bankId: string,
      values: InstallmentFormValues,
    ): InstallmentPurchase => {
      const now = new Date().toISOString()
      const totalInst = Math.max(
        2,
        Math.round(values.totalInstallments),
      )
      const currentInst = Math.min(
        totalInst,
        Math.max(1, Math.round(values.currentInstallment)),
      )
      const status: InstallmentStatus =
        currentInst >= totalInst ? 'completed' : 'active'

      const optimistic: InstallmentPurchase = {
        id: crypto.randomUUID(),
        bankId,
        cardId: values.cardId,
        description: values.description.trim(),
        category: values.category,
        status,
        totalAmountInCents: values.totalAmountInCents,
        installmentAmountInCents: Math.round(
          values.totalAmountInCents / totalInst,
        ),
        totalInstallments: totalInst,
        currentInstallment: currentInst,
        purchaseDate: values.purchaseDate,
        nextDueDate:
          status === 'completed'
            ? null
            : values.nextDueDate,
        createdAt: now,
        updatedAt: now,
      }

      setInstallmentsByBankId((current) => ({
        ...current,
        [bankId]: [...(current[bankId] ?? []), optimistic],
      }))

      void financeApi
        .createInstallment(bankId, {
          ...values,
          description: optimistic.description,
          totalInstallments: totalInst,
          currentInstallment: currentInst,
        })
        .then(() => refreshFinanceData())

      return optimistic
    },
    [refreshFinanceData],
  )

  const updateInstallment = useCallback(
    (
      bankId: string,
      installmentId: string,
      values: InstallmentFormValues,
    ): void => {
      setInstallmentsByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).map((item) =>
          item.id === installmentId
            ? {
                ...item,
                ...values,
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),
      }))
    },
    [],
  )

  const updateInstallmentProgress = useCallback(
    (
      bankId: string,
      installmentId: string,
      currentInstallment: number,
    ): void => {
      setInstallmentsByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).map((item) => {
          if (item.id !== installmentId) {
            return item
          }

          const nextCurrent = Math.min(
            item.totalInstallments,
            currentInstallment,
          )
          const nextStatus: InstallmentStatus =
            nextCurrent >= item.totalInstallments
              ? 'completed'
              : 'active'

          return {
            ...item,
            currentInstallment: nextCurrent,
            status: nextStatus,
            updatedAt: new Date().toISOString(),
          }
        }),
      }))

      void financeApi
        .advanceInstallment(
          bankId,
          installmentId,
          currentInstallment,
        )
        .then(() => refreshFinanceData())
    },
    [refreshFinanceData],
  )

  const updateInstallmentStatus = useCallback(
    (
      bankId: string,
      installmentId: string,
      status: InstallmentStatus,
    ): void => {
      setInstallmentsByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).map((item) =>
          item.id === installmentId
            ? {
                ...item,
                status,
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),
      }))
    },
    [],
  )

  const removeInstallment = useCallback(
    (bankId: string, installmentId: string): void => {
      setInstallmentsByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).filter(
          (i) => i.id !== installmentId,
        ),
      }))
    },
    [],
  )

  const removeInstallmentsByCard = useCallback(
    (bankId: string, cardId: string): void => {
      setInstallmentsByBankId((current) => ({
        ...current,
        [bankId]: (current[bankId] ?? []).filter(
          (i) => i.cardId !== cardId,
        ),
      }))
    },
    [],
  )

  const removeInstallmentsByBank = useCallback(
    (bankId: string): void => {
      setInstallmentsByBankId((current) => {
        const next = { ...current }
        delete next[bankId]
        return next
      })
    },
    [],
  )

  const contextValue = useMemo<InstallmentsContextValue>(
    () => ({
      installmentsByBankId,
      getInstallments,
      getInstallmentsByCard,
      getInstallmentById,
      getActiveInstallments,
      getMonthlyCommitmentInCents,
      getMonthlyCommitmentByCardInCents,
      addInstallment,
      updateInstallment,
      updateInstallmentProgress,
      updateInstallmentStatus,
      removeInstallment,
      removeInstallmentsByCard,
      removeInstallmentsByBank,
    }),
    [
      installmentsByBankId,
      getInstallments,
      getInstallmentsByCard,
      getInstallmentById,
      getActiveInstallments,
      getMonthlyCommitmentInCents,
      getMonthlyCommitmentByCardInCents,
      addInstallment,
      updateInstallment,
      updateInstallmentProgress,
      updateInstallmentStatus,
      removeInstallment,
      removeInstallmentsByCard,
      removeInstallmentsByBank,
    ],
  )

  return (
    <InstallmentsContext.Provider value={contextValue}>
      {children}
    </InstallmentsContext.Provider>
  )
}

export function useInstallments(): InstallmentsContextValue {
  const context = useContext(InstallmentsContext)

  if (!context) {
    throw new Error(
      'useInstallments must be used inside InstallmentsProvider',
    )
  }

  return context
}
