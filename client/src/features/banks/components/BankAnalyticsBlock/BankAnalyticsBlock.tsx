import { useMemo } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard as CreditCardIcon,
  PieChart,
  Sparkles,
} from 'lucide-react'

import type { ApiTransactionItem } from '../../../../services/api'
import type { CreditCard } from '../../../cards/types/credit-card'

import styles from './BankAnalyticsBlock.module.css'

interface BankAnalyticsBlockProps {
  bankName: string
  transactions: ApiTransactionItem[]
  creditCards: CreditCard[]
  investedAndReservedCents: number
}

const CATEGORY_LABELS: Record<string, string> = {
  salary: 'Salário',
  freelance: 'Freelance / Extra',
  'pix-in': 'Pix Recebido',
  'pix-out': 'Pix / Transferência',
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

function formatCategory(raw: string): string {
  const key = raw.trim().toLowerCase()
  return (
    CATEGORY_LABELS[key] ??
    raw.charAt(0).toUpperCase() + raw.slice(1)
  )
}

function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100)
}

export function BankAnalyticsBlock({
  bankName,
  transactions,
  creditCards,
  investedAndReservedCents,
}: BankAnalyticsBlockProps) {
  const stats = useMemo(() => {
    let totalIncome = 0
    let totalExpense = 0
    const byCategory = new Map<string, number>()

    for (const tx of transactions) {
      if (tx.direction === 'INCOME') {
        totalIncome += tx.amountInCents
      } else {
        totalExpense += tx.amountInCents
        const label = formatCategory(tx.category)
        byCategory.set(
          label,
          (byCategory.get(label) ?? 0) + tx.amountInCents,
        )
      }
    }

    const topCategories = Array.from(byCategory.entries())
      .map(([name, amountInCents]) => ({
        name,
        amountInCents,
        percentage:
          totalExpense > 0
            ? Math.round(
                (amountInCents / totalExpense) * 100,
              )
            : 0,
      }))
      .sort((a, b) => b.amountInCents - a.amountInCents)
      .slice(0, 6)

    const totalLimit = creditCards.reduce(
      (s, c) => s + (c.totalLimitInCents ?? 0),
      0,
    )
    const usedLimit = creditCards.reduce(
      (s, c) => s + (c.usedLimitInCents ?? 0),
      0,
    )
    const creditUtilizationPct =
      totalLimit > 0
        ? Math.min(
            100,
            Math.round((usedLimit / totalLimit) * 100),
          )
        : 0

    return {
      totalIncome,
      totalExpense,
      topCategories,
      totalLimit,
      usedLimit,
      creditUtilizationPct,
    }
  }, [transactions, creditCards])

  const maxFlow = Math.max(
    stats.totalIncome,
    stats.totalExpense,
    1,
  )
  const incomeBarWidth = Math.round(
    (stats.totalIncome / maxFlow) * 100,
  )
  const expenseBarWidth = Math.round(
    (stats.totalExpense / maxFlow) * 100,
  )

  return (
    <section
      className={styles.wrapper}
      aria-label={`Raio-X e gráficos de ${bankName}`}
    >
      <div className={styles.grid}>
        {/* Bloco 1: Comparativo Visual Entradas x Saídas */}
        <article className={styles.card}>
          <header className={styles.cardHeader}>
            <div>
              <span className={styles.eyebrow}>
                Fluxo de Caixa
              </span>
              <h3>Entradas vs. Saídas</h3>
            </div>
            <PieChart size={20} />
          </header>

          <div className={styles.flowBars}>
            <div className={styles.flowRow}>
              <div className={styles.flowLabelRow}>
                <span>
                  <ArrowDownLeft
                    size={15}
                    color="#15803d"
                  />
                  Entradas registradas
                </span>
                <strong className={styles.incomeText}>
                  {formatCurrency(stats.totalIncome)}
                </strong>
              </div>
              <div className={styles.track}>
                <div
                  className={styles.fillIncome}
                  style={{ width: `${incomeBarWidth}%` }}
                />
              </div>
            </div>

            <div className={styles.flowRow}>
              <div className={styles.flowLabelRow}>
                <span>
                  <ArrowUpRight
                    size={15}
                    color="#dc2626"
                  />
                  Saídas registradas
                </span>
                <strong className={styles.expenseText}>
                  {formatCurrency(stats.totalExpense)}
                </strong>
              </div>
              <div className={styles.track}>
                <div
                  className={styles.fillExpense}
                  style={{ width: `${expenseBarWidth}%` }}
                />
              </div>
            </div>
          </div>

          <div className={styles.aiHintBox}>
            <Sparkles size={16} />
            <p>
              {investedAndReservedCents > 0
                ? `Você mantém ${formatCurrency(investedAndReservedCents)} aplicados/reservados em ${bankName}.`
                : `Base pronta para o futuro Agente de IA analisar padrões de consumo em ${bankName}.`}
            </p>
          </div>
        </article>

        {/* Bloco 2: Uso de Limite de Crédito */}
        <article className={styles.card}>
          <header className={styles.cardHeader}>
            <div>
              <span className={styles.eyebrow}>
                Saúde do Crédito
              </span>
              <h3>Uso do Limite ({bankName})</h3>
            </div>
            <CreditCardIcon size={20} />
          </header>

          {stats.totalLimit > 0 ? (
            <div className={styles.creditGauge}>
              <div className={styles.gaugeBigNumber}>
                <strong>
                  {stats.creditUtilizationPct}%
                </strong>
                <span>do limite total utilizado</span>
              </div>

              <div className={styles.trackLarge}>
                <div
                  className={styles.fillBrand}
                  style={{
                    width: `${stats.creditUtilizationPct}%`,
                  }}
                />
              </div>

              <div className={styles.creditLegend}>
                <div>
                  <span>Utilizado</span>
                  <strong>
                    {formatCurrency(stats.usedLimit)}
                  </strong>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span>Disponível</span>
                  <strong>
                    {formatCurrency(
                      Math.max(
                        0,
                        stats.totalLimit - stats.usedLimit,
                      ),
                    )}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <p className={styles.emptyText}>
              Nenhum limite de cartão informado para gerar o
              medidor de utilização.
            </p>
          )}
        </article>
      </div>

      {/* Bloco 3: Ranking Visual de Saídas por Categoria */}
      <article className={styles.card}>
        <header className={styles.cardHeader}>
          <div>
            <span className={styles.eyebrow}>
              Distribuição de Despesas
            </span>
            <h3>Para onde está indo o dinheiro</h3>
          </div>
        </header>

        {stats.topCategories.length === 0 ? (
          <p className={styles.emptyText}>
            Ainda não há saídas registradas nesta
            instituição.
          </p>
        ) : (
          <div className={styles.categoryList}>
            {stats.topCategories.map((cat) => (
              <div
                key={cat.name}
                className={styles.categoryRow}
              >
                <div className={styles.categoryTop}>
                  <strong>{cat.name}</strong>
                  <span>
                    {formatCurrency(cat.amountInCents)} (
                    {cat.percentage}%)
                  </span>
                </div>
                <div className={styles.track}>
                  <div
                    className={styles.fillBrand}
                    style={{
                      width: `${Math.max(4, cat.percentage)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  )
}
