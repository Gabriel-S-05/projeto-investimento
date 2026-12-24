import { useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'

import { Button } from '../../../../components/ui/Button/IndexButton'
import type {
  ApiFixedExpenseItem,
  FixedExpensePayload,
} from '../../../../services/api'

import styles from './FixedExpensesModal.module.css'

interface FixedExpensesModalProps {
  isOpen: boolean
  expenses: ApiFixedExpenseItem[]
  onClose: () => void
  onCreate: (payload: FixedExpensePayload) => Promise<void>
  onUpdate: (
    id: string,
    payload: FixedExpensePayload,
  ) => Promise<void>
  onToggleStatus: (
    id: string,
    status: 'active' | 'completed',
  ) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

const CATEGORIES = [
  { value: 'education', label: 'Educação & Cursos' },
  { value: 'utilities', label: 'Internet, Luz & Contas' },
  { value: 'housing', label: 'Moradia & Aluguel' },
  { value: 'subscriptions', label: 'Assinaturas Mensais' },
  { value: 'health', label: 'Saúde & Academia' },
  { value: 'transport', label: 'Transporte Fixo' },
  { value: 'other', label: 'Outra Despesa Fixa' },
] as const

function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100)
}

function getCatLabel(cat: string): string {
  return (
    CATEGORIES.find((c) => c.value === cat)?.label ?? cat
  )
}

export function FixedExpensesModal({
  isOpen,
  expenses,
  onClose,
  onCreate,
  onUpdate,
  onToggleStatus,
  onDelete,
}: FixedExpensesModalProps) {
  const [editingId, setEditingId] = useState<string | null>(
    null,
  )
  const [title, setTitle] = useState('')
  const [amountInCents, setAmountInCents] = useState(0)
  const [category, setCategory] = useState('education')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!isOpen) return null

  const activeExpenses = expenses.filter(
    (e) => e.status === 'active',
  )
  const completedExpenses = expenses.filter(
    (e) => e.status === 'completed',
  )
  const totalActiveCents = activeExpenses.reduce(
    (sum, e) => sum + e.amountInCents,
    0,
  )

  function handleAmountInput(raw: string): void {
    const digits = raw.replace(/\D/g, '')
    const parsed = digits ? Number.parseInt(digits, 10) : 0
    setAmountInCents(
      Number.isSafeInteger(parsed) ? parsed : 0,
    )
  }

  function startEditing(item: ApiFixedExpenseItem): void {
    setEditingId(item.id)
    setTitle(item.title)
    setAmountInCents(item.amountInCents)
    setCategory(item.category)
  }

  function resetForm(): void {
    setEditingId(null)
    setTitle('')
    setAmountInCents(0)
    setCategory('education')
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault()
    if (title.trim().length < 2 || amountInCents <= 0) {
      return
    }

    setIsSubmitting(true)
    try {
      const payload: FixedExpensePayload = {
        title: title.trim(),
        category,
        amountInCents,
      }
      if (editingId) {
        await onUpdate(editingId, payload)
      } else {
        await onCreate(payload)
      }
      resetForm()
    } finally {
      setIsSubmitting(false)
    }
  }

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
        aria-labelledby="fixed-exp-title"
      >
        <header className={styles.header}>
          <div>
            <h2 id="fixed-exp-title">
              Minhas Despesas Fixas Mensais
            </h2>
            <p>
              Ajuste valores quando subirem/caírem ou marque
              como concluída quando terminar um curso ou
              contrato.
            </p>
          </div>

          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </header>

        <div className={styles.body}>
          <div className={styles.summaryBanner}>
            <div>
              <span>Compromisso fixo mensal ativo</span>
              <strong>
                {formatCurrency(totalActiveCents)}/mês
              </strong>
            </div>

            <div style={{ textAlign: 'right' }}>
              <span>Status</span>
              <strong style={{ fontSize: '1rem' }}>
                {activeExpenses.length} ativas •{' '}
                {completedExpenses.length} concluídas
              </strong>
            </div>
          </div>

          <form
            className={styles.formBox}
            onSubmit={(e) => {
              void handleSubmit(e)
            }}
          >
            <h3 className={styles.formTitle}>
              {editingId
                ? 'Editar valor ou nome da despesa'
                : 'Adicionar nova despesa fixa'}
            </h3>

            <div className={styles.formGrid}>
              <input
                type="text"
                className={styles.input}
                placeholder="Ex: Mensalidade Faculdade, Internet..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <input
                type="text"
                inputMode="numeric"
                className={styles.input}
                placeholder="Valor mensal"
                value={formatCurrency(amountInCents)}
                onChange={(e) =>
                  handleAmountInput(e.target.value)
                }
              />

              <select
                className={styles.select}
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value)
                }
              >
                {CATEGORIES.map((c) => (
                  <option
                    key={c.value}
                    value={c.value}
                  >
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.formActions}>
              {editingId ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={resetForm}
                >
                  Cancelar edição
                </Button>
              ) : null}

              <Button
                type="submit"
                isLoading={isSubmitting}
                disabled={
                  title.trim().length < 2 ||
                  amountInCents <= 0
                }
              >
                <Plus size={17} />
                {editingId
                  ? 'Salvar alteração'
                  : 'Adicionar despesa'}
              </Button>
            </div>
          </form>

          <div>
            <h4 className={styles.sectionHeading}>
              Ativas no orçamento ({activeExpenses.length})
            </h4>

            <div className={styles.list}>
              {activeExpenses.length === 0 ? (
                <p
                  style={{
                    margin: 0,
                    color: 'var(--color-text-secondary)',
                    fontSize: '0.88rem',
                  }}
                >
                  Nenhuma despesa fixa ativa no momento.
                </p>
              ) : (
                activeExpenses.map((item) => (
                  <article
                    key={item.id}
                    className={styles.itemRow}
                  >
                    <div className={styles.itemInfo}>
                      <strong>{item.title}</strong>
                      <span>
                        {getCatLabel(item.category)} • Fixa
                        mensal
                      </span>
                    </div>

                    <div className={styles.itemRight}>
                      <strong className={styles.amount}>
                        {formatCurrency(item.amountInCents)}
                      </strong>

                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => startEditing(item)}
                        title="Alterar valor ou nome"
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        className={styles.completeBtn}
                        onClick={() => {
                          void onToggleStatus(
                            item.id,
                            'completed',
                          )
                        }}
                        title="Marcar despesa como concluída"
                      >
                        <CheckCircle2 size={15} />
                        Concluir
                      </button>

                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Excluir "${item.title}"?`,
                            )
                          ) {
                            void onDelete(item.id)
                          }
                        }}
                        title="Excluir despesa"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>

          {completedExpenses.length > 0 ? (
            <div>
              <h4 className={styles.sectionHeading}>
                Concluídas / Finalizadas (
                {completedExpenses.length})
              </h4>

              <div className={styles.list}>
                {completedExpenses.map((item) => (
                  <article
                    key={item.id}
                    className={[
                      styles.itemRow,
                      styles.itemCompleted,
                    ].join(' ')}
                  >
                    <div className={styles.itemInfo}>
                      <strong>{item.title}</strong>
                      <span>
                        Concluída (não desconta mais do seu
                        salário)
                      </span>
                    </div>

                    <div className={styles.itemRight}>
                      <strong className={styles.amount}>
                        {formatCurrency(item.amountInCents)}
                      </strong>

                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => {
                          void onToggleStatus(
                            item.id,
                            'active',
                          )
                        }}
                        title="Reativar despesa"
                      >
                        <RotateCcw size={15} />
                      </button>

                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => {
                          void onDelete(item.id)
                        }}
                        title="Excluir do histórico"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  )
}
