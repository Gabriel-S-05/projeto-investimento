import { useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  Landmark,
  ReceiptText,
  Search,
  Trash2,
} from 'lucide-react'

import { Button } from '../../../../components/ui/Button/IndexButton'
import type {
  ApiTransactionItem,
  CreateManualTransactionPayload,
} from '../../../../services/api'
import {
  banks,
  type BankOption,
} from '../../../banks/data/bank'
import { TransactionFormModal } from '../TransactionFormModal/TransactionFormModal'

import styles from './BankStatementSection.module.css'

interface BankStatementSectionProps {
  title?: string
  subtitle?: string
  transactions: ApiTransactionItem[]
  fixedBank?: BankOption
  availableBanks?: BankOption[]
  showBankFilter?: boolean
  onCreateTransaction: (
    payload: CreateManualTransactionPayload,
  ) => Promise<void>
  onDeleteManualTransaction?: (
    transactionId: string,
  ) => Promise<void>
}

const CATEGORY_TRANSLATIONS: Record<string, string> = {
  salary: 'Salário',
  freelance: 'Freelance / Extra',
  'pix-in': 'Pix Recebido',
  'pix-out': 'Pix / Transferência',
  dividend: 'Rendimentos',
  refund: 'Reembolso',
  groceries: 'Supermercado',
  supermarkets: 'Supermercado',
  'eating-out': 'Restaurantes & Delivery',
  'eating out': 'Restaurantes & Delivery',
  'food and drinks': 'Alimentação',
  housing: 'Moradia & Contas',
  transport: 'Transporte',
  transportation: 'Transporte',
  'taxi and ride-hailing': 'App de Transporte',
  health: 'Saúde & Farmácia',
  healthcare: 'Saúde & Farmácia',
  pharmacy: 'Farmácia',
  subscriptions: 'Assinaturas',
  'digital services': 'Serviços Digitais',
  telecommunications: 'Internet & Telefonia',
  shopping: 'Compras',
  education: 'Educação',
  services: 'Serviços',
  transfers: 'Transferência',
  'transfer - pix': 'Pix',
  'same person transfer': 'Transferência própria',
  'credit card payment': 'Pagamento de fatura',
  investments: 'Investimentos',
  entertainment: 'Lazer',
  other: 'Outros',
}

function translateCategory(raw: string): string {
  const key = raw.trim().toLowerCase()
  return (
    CATEGORY_TRANSLATIONS[key] ??
    (raw.charAt(0).toUpperCase() + raw.slice(1))
  )
}

function formatCurrency(valueInCents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valueInCents / 100)
}

function formatDayHeading(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate

  const date = new Date(y, m - 1, d)
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

function formatMonthLabel(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-').map(Number)
  if (!y || !m) return yyyyMm
  const date = new Date(y, m - 1, 1)
  const label = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(date)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function getBankName(bankId: string | null): string {
  if (!bankId) return 'Carteira / Manual'
  return (
    banks.find((b) => b.value === bankId)?.label ?? bankId
  )
}

export function BankStatementSection({
  title = 'Extrato de Movimentações',
  subtitle = 'Acompanhe tudo o que entrou e saiu via Open Finance e lançamentos manuais.',
  transactions,
  fixedBank,
  availableBanks = [],
  showBankFilter = false,
  onCreateTransaction,
  onDeleteManualTransaction,
}: BankStatementSectionProps) {
  const [directionFilter, setDirectionFilter] = useState<
    'ALL' | 'INCOME' | 'EXPENSE'
  >('ALL')
  const [sourceFilter, setSourceFilter] = useState<
    'ALL' | 'ACCOUNT' | 'CARD' | 'MANUAL'
  >('ALL')
  const [bankFilter, setBankFilter] = useState<string>('ALL')
  const [monthFilter, setMonthFilter] =
    useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [visibleCount, setVisibleCount] = useState(25)

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalDirection, setModalDirection] = useState<
    'INCOME' | 'EXPENSE'
  >('EXPENSE')

  const availableMonths = useMemo(() => {
    const set = new Set<string>()
    for (const tx of transactions) {
      if (tx.occurredOn && tx.occurredOn.length >= 7) {
        set.add(tx.occurredOn.slice(0, 7))
      }
    }
    return Array.from(set).sort((a, b) =>
      b.localeCompare(a),
    )
  }, [transactions])

  const filteredTransactions = useMemo(() => {
    const normalizedSearch = searchQuery
      .trim()
      .toLowerCase()

    return transactions.filter((tx) => {
      if (
        directionFilter !== 'ALL' &&
        tx.direction !== directionFilter
      ) {
        return false
      }

      if (sourceFilter === 'MANUAL') {
        if (tx.origin !== 'MANUAL') return false
      } else if (sourceFilter === 'CARD') {
        if (tx.sourceType !== 'CARD') return false
      } else if (sourceFilter === 'ACCOUNT') {
        if (tx.sourceType === 'CARD') return false
      }

      if (showBankFilter && bankFilter !== 'ALL') {
        if (bankFilter === 'NONE') {
          if (tx.bankId !== null) return false
        } else if (tx.bankId !== bankFilter) {
          return false
        }
      }

      if (
        monthFilter !== 'ALL' &&
        !tx.occurredOn.startsWith(monthFilter)
      ) {
        return false
      }

      if (normalizedSearch) {
        const translatedCat = translateCategory(
          tx.category,
        ).toLowerCase()
        const matchesDesc = tx.description
          .toLowerCase()
          .includes(normalizedSearch)
        const matchesCat =
          tx.category
            .toLowerCase()
            .includes(normalizedSearch) ||
          translatedCat.includes(normalizedSearch)
        const matchesNotes = (tx.notes ?? '')
          .toLowerCase()
          .includes(normalizedSearch)

        if (!matchesDesc && !matchesCat && !matchesNotes) {
          return false
        }
      }

      return true
    })
  }, [
    transactions,
    directionFilter,
    sourceFilter,
    showBankFilter,
    bankFilter,
    monthFilter,
    searchQuery,
  ])

  const totals = useMemo(() => {
    let incomeCents = 0
    let incomeCount = 0
    let expenseCents = 0
    let expenseCount = 0

    for (const tx of filteredTransactions) {
      if (tx.direction === 'INCOME') {
        incomeCents += tx.amountInCents
        incomeCount += 1
      } else {
        expenseCents += tx.amountInCents
        expenseCount += 1
      }
    }

    return {
      incomeCents,
      incomeCount,
      expenseCents,
      expenseCount,
      netCents: incomeCents - expenseCents,
    }
  }, [filteredTransactions])

  const slicedTransactions = useMemo(
    () => filteredTransactions.slice(0, visibleCount),
    [filteredTransactions, visibleCount],
  )

  const groupedByDay = useMemo(() => {
    const groups: Array<{
      date: string
      items: ApiTransactionItem[]
    }> = []

    for (const tx of slicedTransactions) {
      const lastGroup = groups[groups.length - 1]
      if (lastGroup && lastGroup.date === tx.occurredOn) {
        lastGroup.items.push(tx)
      } else {
        groups.push({
          date: tx.occurredOn,
          items: [tx],
        })
      }
    }

    return groups
  }, [slicedTransactions])

  function openModal(dir: 'INCOME' | 'EXPENSE'): void {
    setModalDirection(dir)
    setIsModalOpen(true)
  }

  async function handleDelete(
    tx: ApiTransactionItem,
  ): Promise<void> {
    if (!onDeleteManualTransaction) return
    const confirmed = window.confirm(
      `Deseja excluir o lançamento manual "${tx.description}"?`,
    )
    if (!confirmed) return
    await onDeleteManualTransaction(tx.id)
  }

  return (
    <section
      className={styles.section}
      aria-label={title}
    >
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <div className={styles.headerIcon}>
            <ReceiptText
              size={22}
              aria-hidden="true"
            />
          </div>

          <div>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.expenseActionBtn}
            onClick={() => openModal('EXPENSE')}
          >
            <ArrowUpRight size={17} />
            Registrar saída
          </button>

          <button
            type="button"
            className={styles.incomeActionBtn}
            onClick={() => openModal('INCOME')}
          >
            <ArrowDownLeft size={17} />
            Registrar entrada
          </button>
        </div>
      </header>

      <div className={styles.summaryBar}>
        <article className={styles.summaryCard}>
          <span className={styles.summaryLabel}>
            <ArrowDownLeft
              size={15}
              color="#15803d"
            />
            Entradas
          </span>
          <strong
            className={[
              styles.summaryValue,
              styles.valueIncome,
            ].join(' ')}
          >
            +{formatCurrency(totals.incomeCents)}
          </strong>
          <span className={styles.summaryMeta}>
            {totals.incomeCount}{' '}
            {totals.incomeCount === 1
              ? 'entrada listada'
              : 'entradas listadas'}
          </span>
        </article>

        <article className={styles.summaryCard}>
          <span className={styles.summaryLabel}>
            <ArrowUpRight
              size={15}
              color="#dc2626"
            />
            Saídas
          </span>
          <strong
            className={[
              styles.summaryValue,
              styles.valueExpense,
            ].join(' ')}
          >
            -{formatCurrency(totals.expenseCents)}
          </strong>
          <span className={styles.summaryMeta}>
            {totals.expenseCount}{' '}
            {totals.expenseCount === 1
              ? 'saída listada'
              : 'saídas listadas'}
          </span>
        </article>

        <article className={styles.summaryCard}>
          <span className={styles.summaryLabel}>
            Balanço do filtro
          </span>
          <strong
            className={[
              styles.summaryValue,
              totals.netCents > 0
                ? styles.valueIncome
                : totals.netCents < 0
                  ? styles.valueExpense
                  : styles.valueNeutral,
            ].join(' ')}
          >
            {totals.netCents > 0 ? '+' : ''}
            {formatCurrency(totals.netCents)}
          </strong>
          <span className={styles.summaryMeta}>
            Entradas menos saídas exibidas
          </span>
        </article>
      </div>

      <div className={styles.filtersContainer}>
        <div className={styles.tabsGroup}>
          <button
            type="button"
            className={[
              styles.tabBtn,
              directionFilter === 'ALL'
                ? styles.tabBtnActive
                : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => setDirectionFilter('ALL')}
          >
            Tudo ({transactions.length})
          </button>

          <button
            type="button"
            className={[
              styles.tabBtn,
              directionFilter === 'INCOME'
                ? styles.tabBtnActive
                : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => setDirectionFilter('INCOME')}
          >
            Entradas
          </button>

          <button
            type="button"
            className={[
              styles.tabBtn,
              directionFilter === 'EXPENSE'
                ? styles.tabBtnActive
                : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => setDirectionFilter('EXPENSE')}
          >
            Saídas
          </button>
        </div>

        <div className={styles.filterInputs}>
          <select
            className={styles.filterSelect}
            value={sourceFilter}
            onChange={(e) =>
              setSourceFilter(
                e.target.value as
                  | 'ALL'
                  | 'ACCOUNT'
                  | 'CARD'
                  | 'MANUAL',
              )
            }
            aria-label="Filtrar por meio"
          >
            <option value="ALL">Conta + Cartão</option>
            <option value="ACCOUNT">
              Somente Conta / Pix
            </option>
            <option value="CARD">
              Somente Cartão de Crédito
            </option>
            <option value="MANUAL">
              Somente Manuais
            </option>
          </select>

          {showBankFilter ? (
            <select
              className={styles.filterSelect}
              value={bankFilter}
              onChange={(e) =>
                setBankFilter(e.target.value)
              }
              aria-label="Filtrar por banco"
            >
              <option value="ALL">Todos os bancos</option>
              {availableBanks.map((b) => (
                <option
                  key={b.value}
                  value={b.value}
                >
                  {b.label}
                </option>
              ))}
              <option value="NONE">
                Carteira / Manual
              </option>
            </select>
          ) : null}

          <select
            className={styles.filterSelect}
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filtrar por mês"
          >
            <option value="ALL">Todos os meses</option>
            {availableMonths.map((m) => (
              <option
                key={m}
                value={m}
              >
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <div className={styles.searchBox}>
            <Search
              size={15}
              className={styles.searchIcon}
            />
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Buscar no extrato..."
              value={searchQuery}
              onChange={(e) =>
                setSearchQuery(e.target.value)
              }
            />
          </div>
        </div>
      </div>

      {groupedByDay.length === 0 ? (
        <div className={styles.emptyBox}>
          Nenhuma movimentação encontrada para os filtros
          selecionados.
        </div>
      ) : (
        <div className={styles.timeline}>
          {groupedByDay.map((group) => (
            <div
              key={group.date}
              className={styles.dayGroup}
            >
              <div className={styles.dayHeader}>
                <span>{formatDayHeading(group.date)}</span>
                <span>
                  {group.items.length}{' '}
                  {group.items.length === 1
                    ? 'lançamento'
                    : 'lançamentos'}
                </span>
              </div>

              <div className={styles.txList}>
                {group.items.map((tx) => {
                  const isIncome = tx.direction === 'INCOME'
                  const isCard = tx.sourceType === 'CARD'
                  const isManual = tx.origin === 'MANUAL'

                  return (
                    <article
                      key={tx.id}
                      className={styles.txRow}
                    >
                      <div className={styles.txLeft}>
                        <div
                          className={
                            isIncome
                              ? styles.iconIncome
                              : styles.iconExpense
                          }
                        >
                          {isIncome ? (
                            <ArrowDownLeft size={18} />
                          ) : (
                            <ArrowUpRight size={18} />
                          )}
                        </div>

                        <div className={styles.txInfo}>
                          <div
                            className={styles.txTitleRow}
                          >
                            <strong
                              className={
                                styles.txDescription
                              }
                            >
                              {tx.description}
                            </strong>

                            {showBankFilter ? (
                              <span
                                className={styles.badgeBank}
                              >
                                {getBankName(tx.bankId)}
                              </span>
                            ) : null}
                          </div>

                          <div className={styles.txMetaRow}>
                            <span>
                              {translateCategory(
                                tx.category,
                              )}
                            </span>

                            {isCard ? (
                              <span
                                className={styles.badgeCard}
                              >
                                <CreditCard size={11} />
                                Cartão
                              </span>
                            ) : (
                              <span
                                className={
                                  styles.badgeAccount
                                }
                              >
                                <Landmark size={11} />
                                Conta
                              </span>
                            )}

                            {tx.totalInstallments &&
                            tx.totalInstallments > 1 ? (
                              <span
                                className={
                                  styles.badgeInstallment
                                }
                              >
                                Parcela{' '}
                                {tx.installmentNumber ?? 1}/
                                {tx.totalInstallments}
                              </span>
                            ) : null}

                            {isManual ? (
                              <span
                                className={
                                  styles.badgeManual
                                }
                              >
                                Manual
                              </span>
                            ) : null}

                            {tx.notes ? (
                              <span>• {tx.notes}</span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className={styles.txRight}>
                        <strong
                          className={
                            isIncome
                              ? styles.amountIncome
                              : styles.amountExpense
                          }
                        >
                          {isIncome ? '+' : '-'}
                          {formatCurrency(tx.amountInCents)}
                        </strong>

                        {isManual &&
                        onDeleteManualTransaction ? (
                          <button
                            type="button"
                            className={styles.deleteBtn}
                            onClick={() => {
                              void handleDelete(tx)
                            }}
                            title="Excluir lançamento manual"
                            aria-label={`Excluir ${tx.description}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        ) : null}
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {filteredTransactions.length > visibleCount ? (
        <div className={styles.loadMoreWrapper}>
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              setVisibleCount((prev) => prev + 30)
            }
          >
            Mostrar mais movimentações (
            {filteredTransactions.length - visibleCount}{' '}
            restantes)
          </Button>
        </div>
      ) : null}

      <TransactionFormModal
        isOpen={isModalOpen}
        initialDirection={modalDirection}
        fixedBank={fixedBank}
        availableBanks={availableBanks}
        onClose={() => setIsModalOpen(false)}
        onSave={onCreateTransaction}
      />
    </section>
  )
}
