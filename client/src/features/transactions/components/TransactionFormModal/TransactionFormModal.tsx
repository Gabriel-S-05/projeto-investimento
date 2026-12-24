import {
  useEffect,
  useState,
  type FormEvent,
} from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  X,
} from 'lucide-react'

import { Button } from '../../../../components/ui/Button/IndexButton'
import type { CreateManualTransactionPayload } from '../../../../services/api'
import type { BankOption } from '../../../banks/data/bank'

import styles from './TransactionFormModal.module.css'

interface TransactionFormModalProps {
  isOpen: boolean
  initialDirection?: 'INCOME' | 'EXPENSE'
  fixedBank?: BankOption
  availableBanks?: BankOption[]
  onClose: () => void
  onSave: (
    payload: CreateManualTransactionPayload,
  ) => Promise<void>
}

const EXPENSE_CATEGORIES = [
  { value: 'groceries', label: 'Mercado & Alimentação' },
  { value: 'eating-out', label: 'Restaurantes & Delivery' },
  { value: 'housing', label: 'Moradia & Contas Fixas' },
  { value: 'transport', label: 'Transporte & Combustível' },
  { value: 'pix-out', label: 'Pix Enviado / Transferência' },
  { value: 'health', label: 'Saúde & Farmácia' },
  { value: 'subscriptions', label: 'Assinaturas & Serviços' },
  { value: 'shopping', label: 'Compras & Lazer' },
  { value: 'education', label: 'Educação' },
  { value: 'other', label: 'Outras saídas' },
] as const

const INCOME_CATEGORIES = [
  { value: 'salary', label: 'Salário' },
  { value: 'freelance', label: 'Freelance / Renda Extra' },
  { value: 'pix-in', label: 'Pix Recebido' },
  { value: 'dividend', label: 'Rendimento / Dividendos' },
  { value: 'refund', label: 'Reembolso' },
  { value: 'other', label: 'Outras entradas' },
] as const

function formatCentsToBrlInput(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100)
}

function getTodayIso(): string {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

export function TransactionFormModal({
  isOpen,
  initialDirection = 'EXPENSE',
  fixedBank,
  availableBanks = [],
  onClose,
  onSave,
}: TransactionFormModalProps) {
  const [direction, setDirection] = useState<
    'INCOME' | 'EXPENSE'
  >(initialDirection)
  const [description, setDescription] = useState('')
  const [amountInCents, setAmountInCents] = useState(0)
  const [category, setCategory] = useState('groceries')
  const [bankCode, setBankCode] = useState(
    fixedBank?.value ?? '',
  )
  const [occurredOn, setOccurredOn] = useState(getTodayIso)
  const [notes, setNotes] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setDirection(initialDirection)
      setCategory(
        initialDirection === 'EXPENSE'
          ? 'groceries'
          : 'salary',
      )
      setBankCode(
        fixedBank?.value ??
          availableBanks[0]?.value ??
          '',
      )
      setDescription('')
      setAmountInCents(0)
      setOccurredOn(getTodayIso())
      setNotes('')
      setErrorMsg('')
    }
  }, [isOpen, initialDirection, fixedBank, availableBanks])

  if (!isOpen) {
    return null
  }

  function handleDirectionChange(
    next: 'INCOME' | 'EXPENSE',
  ): void {
    setDirection(next)
    setCategory(
      next === 'EXPENSE' ? 'groceries' : 'salary',
    )
  }

  function handleCurrencyChange(raw: string): void {
    const digitsOnly = raw.replace(/\D/g, '')
    const numeric = digitsOnly
      ? Number.parseInt(digitsOnly, 10)
      : 0
    setAmountInCents(
      Number.isSafeInteger(numeric) ? numeric : 0,
    )
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault()
    setErrorMsg('')

    if (description.trim().length < 2) {
      setErrorMsg(
        'Informe uma descrição com pelo menos 2 caracteres.',
      )
      return
    }

    if (amountInCents <= 0) {
      setErrorMsg(
        'Informe um valor maior que R$ 0,00.',
      )
      return
    }

    setIsSaving(true)
    try {
      await onSave({
        bankCode:
          fixedBank?.value || bankCode || undefined,
        direction,
        description: description.trim(),
        category,
        amountInCents,
        occurredOn,
        notes: notes.trim() || null,
      })
      onClose()
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Falha ao salvar movimentação.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const categoryOptions =
    direction === 'EXPENSE'
      ? EXPENSE_CATEGORIES
      : INCOME_CATEGORIES

  return (
    <div
      className={styles.overlay}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-modal-title"
      >
        <header className={styles.header}>
          <div>
            <h2 id="tx-modal-title">
              {direction === 'EXPENSE'
                ? 'Registrar nova saída'
                : 'Registrar nova entrada'}
            </h2>
            <p>
              Adicione despesas ou recebimentos extras ao seu
              extrato no SQL Server.
            </p>
          </div>

          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </header>

        <form
          className={styles.form}
          onSubmit={(e) => {
            void handleSubmit(e)
          }}
        >
          <div className={styles.directionSwitch}>
            <button
              type="button"
              className={[
                styles.directionOption,
                direction === 'EXPENSE'
                  ? styles.directionExpenseActive
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() =>
                handleDirectionChange('EXPENSE')
              }
            >
              <ArrowUpRight size={18} />
              Saída (Despesa)
            </button>

            <button
              type="button"
              className={[
                styles.directionOption,
                direction === 'INCOME'
                  ? styles.directionIncomeActive
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() =>
                handleDirectionChange('INCOME')
              }
            >
              <ArrowDownLeft size={18} />
              Entrada (Receita)
            </button>
          </div>

          <div className={styles.field}>
            <label htmlFor="tx-description">
              Descrição
            </label>
            <input
              id="tx-description"
              className={styles.input}
              type="text"
              placeholder={
                direction === 'EXPENSE'
                  ? 'Ex: Supermercado, Aluguel, Pix enviado...'
                  : 'Ex: Freela, Pix recebido, Bônus...'
              }
              value={description}
              onChange={(e) =>
                setDescription(e.target.value)
              }
              autoFocus
            />
          </div>

          <div className={styles.rowTwo}>
            <div className={styles.field}>
              <label htmlFor="tx-amount">Valor</label>
              <input
                id="tx-amount"
                className={styles.input}
                type="text"
                inputMode="numeric"
                value={formatCentsToBrlInput(
                  amountInCents,
                )}
                onChange={(e) =>
                  handleCurrencyChange(e.target.value)
                }
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="tx-date">Data</label>
              <input
                id="tx-date"
                className={styles.input}
                type="date"
                value={occurredOn}
                onChange={(e) =>
                  setOccurredOn(e.target.value)
                }
              />
            </div>
          </div>

          <div className={styles.rowTwo}>
            <div className={styles.field}>
              <label htmlFor="tx-category">
                Categoria
              </label>
              <select
                id="tx-category"
                className={styles.select}
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value)
                }
              >
                {categoryOptions.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="tx-bank">
                Instituição
              </label>
              {fixedBank ? (
                <input
                  id="tx-bank"
                  className={styles.input}
                  type="text"
                  value={fixedBank.label}
                  disabled
                />
              ) : (
                <select
                  id="tx-bank"
                  className={styles.select}
                  value={bankCode}
                  onChange={(e) =>
                    setBankCode(e.target.value)
                  }
                >
                  <option value="">
                    Carteira / Dinheiro (Sem banco)
                  </option>
                  {availableBanks.map((b) => (
                    <option
                      key={b.value}
                      value={b.value}
                    >
                      {b.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="tx-notes">
              Observação (opcional)
            </label>
            <textarea
              id="tx-notes"
              className={styles.textarea}
              placeholder="Detalhes úteis para organização ou futuro Agente de IA..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {errorMsg ? (
            <div
              className={styles.errorBox}
              role="alert"
            >
              {errorMsg}
            </div>
          ) : null}

          <footer className={styles.footer}>
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              isLoading={isSaving}
            >
              {direction === 'EXPENSE'
                ? 'Salvar saída'
                : 'Salvar entrada'}
            </Button>
          </footer>
        </form>
      </section>
    </div>
  )
}
