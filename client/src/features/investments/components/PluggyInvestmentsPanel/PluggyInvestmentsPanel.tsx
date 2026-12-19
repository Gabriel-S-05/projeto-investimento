import { useState } from 'react'
import {
  ChevronDown,
  Lock,
  Plus,
  TrendingUp,
} from 'lucide-react'

import { Button } from '../../../../components/ui/Button/IndexButton'
import type { ApiReservedBalanceItem } from '../../../../services/api'
import { banks } from '../../../banks/data/bank'
import {
  investmentCategories,
  type Investment,
} from '../../types/investment'

import styles from './PluggyInvestmentsPanel.module.css'

interface PluggyInvestmentsPanelProps {
  investments: Investment[]
  reservedBalances: ApiReservedBalanceItem[]
  showBankBadge?: boolean
  onAddInvestment?: () => void
}

function formatCurrency(valueInCents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valueInCents / 100)
}

function formatDateBr(isoDate: string | null): string {
  if (!isoDate) return 'Sem vencimento'
  const [y, m, d] = isoDate.split('-')
  if (!y || !m || !d) return isoDate
  return `${d}/${m}/${y}`
}

function getBankLabel(bankId: string): string {
  return (
    banks.find((b) => b.value === bankId)?.label ?? bankId
  )
}

export function PluggyInvestmentsPanel({
  investments,
  reservedBalances,
  showBankBadge = false,
  onAddInvestment,
}: PluggyInvestmentsPanelProps) {
  const [expandedIds, setExpandedIds] = useState<
    Record<string, boolean>
  >({})

  if (
    investments.length === 0 &&
    reservedBalances.length === 0
  ) {
    return null
  }

  function toggleExpand(id: string): void {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }))
  }

  const totalInvestmentsCents = investments
    .filter((i) => i.status === 'active')
    .reduce((sum, i) => sum + i.currentAmountInCents, 0)

  const totalReservedCents = reservedBalances.reduce(
    (sum, r) => sum + r.amountInCents,
    0,
  )

  return (
    <div className={styles.wrapper}>
      {reservedBalances.length > 0 ? (
        <section
          className={styles.panel}
          aria-label="Saldo reservado e cofrinhos"
        >
          <header className={styles.panelHeader}>
            <div className={styles.titleGroup}>
              <div className={styles.reservedHeaderIcon}>
                <Lock
                  size={20}
                  aria-hidden="true"
                />
              </div>

              <div>
                <h2>Saldo reservado e Cofrinhos</h2>
                <p>
                  Recursos separados em cofrinhos/caixinhas
                  remuneradas via Open Finance.
                </p>
              </div>
            </div>

            <span className={styles.reservedTotalPill}>
              Reservado:{' '}
              {formatCurrency(totalReservedCents)}
            </span>
          </header>

          <div className={styles.list}>
            {reservedBalances.map((rb) => (
              <article
                key={rb.id}
                className={styles.itemCard}
              >
                <div className={styles.reservedRow}>
                  <div className={styles.itemLeft}>
                    <div className={styles.reservedIconBox}>
                      <Lock
                        size={17}
                        aria-hidden="true"
                      />
                    </div>

                    <div className={styles.itemInfo}>
                      <div className={styles.itemTitleRow}>
                        <strong
                          className={styles.itemTitle}
                        >
                          {rb.name}
                        </strong>

                        {showBankBadge ? (
                          <span
                            className={styles.bankBadge}
                          >
                            {getBankLabel(rb.bankId)}
                          </span>
                        ) : null}
                      </div>

                      <div className={styles.itemMeta}>
                        <span>COFRINHO / RESERVA</span>
                        {rb.rateDescription ? (
                          <span className={styles.rateTag}>
                            {rb.rateDescription}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className={styles.itemRight}>
                    <strong
                      className={[
                        styles.itemAmount,
                        rb.amountInCents === 0
                          ? styles.itemAmountZero
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {formatCurrency(rb.amountInCents)}
                    </strong>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {investments.length > 0 ? (
        <section
          className={styles.panel}
          aria-label="Investimentos detalhados"
        >
          <header className={styles.panelHeader}>
            <div className={styles.titleGroup}>
              <div className={styles.headerIcon}>
                <TrendingUp
                  size={21}
                  aria-hidden="true"
                />
              </div>

              <div>
                <h2>Investimentos</h2>
                <p>
                  Clique em qualquer aplicação para expandir
                  taxas, emissor, compra e vencimento.
                </p>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <span className={styles.totalPill}>
                Ativo:{' '}
                {formatCurrency(totalInvestmentsCents)}
              </span>

              {onAddInvestment ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onAddInvestment}
                >
                  <Plus
                    size={16}
                    aria-hidden="true"
                  />
                  Novo
                </Button>
              ) : null}
            </div>
          </header>

          <div className={styles.list}>
            {investments.map((inv) => {
              const isExpanded = Boolean(
                expandedIds[inv.id],
              )
              const categoryLabel =
                investmentCategories.find(
                  (c) => c.value === inv.category,
                )?.label ?? inv.category

              const profitCents =
                inv.currentAmountInCents -
                inv.investedAmountInCents

              const rawTypeLabel =
                inv.rawType ??
                categoryLabel.toUpperCase()
              const subtypeLabel = inv.subtype
                ? ` • ${inv.subtype}`
                : ''

              return (
                <article
                  key={inv.id}
                  className={styles.itemCard}
                >
                  <button
                    type="button"
                    className={styles.itemRowButton}
                    onClick={() => toggleExpand(inv.id)}
                    aria-expanded={isExpanded}
                  >
                    <div className={styles.itemLeft}>
                      <div className={styles.itemIconBox}>
                        <TrendingUp
                          size={19}
                          aria-hidden="true"
                        />
                      </div>

                      <div className={styles.itemInfo}>
                        <div
                          className={styles.itemTitleRow}
                        >
                          <strong
                            className={styles.itemTitle}
                          >
                            {inv.name}
                          </strong>

                          {showBankBadge ? (
                            <span
                              className={styles.bankBadge}
                            >
                              {getBankLabel(inv.bankId)}
                            </span>
                          ) : null}
                        </div>

                        <div className={styles.itemMeta}>
                          <span>
                            {rawTypeLabel}
                            {subtypeLabel}
                          </span>

                          {inv.rateDescription ? (
                            <span
                              className={styles.rateTag}
                            >
                              {inv.rateDescription}
                            </span>
                          ) : null}

                          <span
                            className={
                              inv.status === 'active'
                                ? styles.statusActive
                                : styles.statusRedeemed
                            }
                          >
                            {inv.status === 'active'
                              ? 'Ativo'
                              : 'Resgatado / Zerado'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className={styles.itemRight}>
                      <strong
                        className={[
                          styles.itemAmount,
                          inv.currentAmountInCents === 0
                            ? styles.itemAmountZero
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {formatCurrency(
                          inv.currentAmountInCents,
                        )}
                      </strong>

                      <ChevronDown
                        size={18}
                        className={[
                          styles.chevron,
                          isExpanded
                            ? styles.chevronOpen
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        aria-hidden="true"
                      />
                    </div>
                  </button>

                  {isExpanded ? (
                    <div className={styles.detailsDrawer}>
                      <div className={styles.detailCell}>
                        <span>Categoria</span>
                        <strong>{categoryLabel}</strong>
                      </div>

                      <div className={styles.detailCell}>
                        <span>Valor aplicado</span>
                        <strong>
                          {formatCurrency(
                            inv.investedAmountInCents,
                          )}
                        </strong>
                      </div>

                      <div className={styles.detailCell}>
                        <span>Saldo atual</span>
                        <strong>
                          {formatCurrency(
                            inv.currentAmountInCents,
                          )}
                        </strong>
                      </div>

                      <div className={styles.detailCell}>
                        <span>Rendimento bruto</span>
                        <strong
                          className={
                            profitCents > 0
                              ? styles.profitPositive
                              : undefined
                          }
                        >
                          {profitCents > 0 ? '+' : ''}
                          {formatCurrency(profitCents)}
                        </strong>
                      </div>

                      {inv.rateDescription ? (
                        <div className={styles.detailCell}>
                          <span>Taxa contratada</span>
                          <strong>
                            {inv.rateDescription}
                          </strong>
                        </div>
                      ) : null}

                      {inv.issuer ? (
                        <div className={styles.detailCell}>
                          <span>Emissor</span>
                          <strong>{inv.issuer}</strong>
                        </div>
                      ) : null}

                      {inv.code ? (
                        <div className={styles.detailCell}>
                          <span>Código / ISIN</span>
                          <strong>{inv.code}</strong>
                        </div>
                      ) : null}

                      <div className={styles.detailCell}>
                        <span>Data da aplicação</span>
                        <strong>
                          {formatDateBr(
                            inv.applicationDate,
                          )}
                        </strong>
                      </div>

                      <div className={styles.detailCell}>
                        <span>Vencimento</span>
                        <strong>
                          {formatDateBr(inv.maturityDate)}
                        </strong>
                      </div>
                    </div>
                  ) : null}
                </article>
              )
            })}
          </div>
        </section>
      ) : null}
    </div>
  )
}
