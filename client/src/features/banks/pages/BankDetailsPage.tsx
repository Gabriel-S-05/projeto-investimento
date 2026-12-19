import {
  useCallback,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  ArrowLeft,
  Banknote,
  ChartLine,
  CircleDollarSign,
  CreditCard as CreditCardIcon,
  Landmark,
  Plus,
  ReceiptText,
  RefreshCw,
  WalletCards,
} from 'lucide-react'
import {
  Link,
  Navigate,
  useParams,
} from 'react-router-dom'

import { Button } from '../../../components/ui/Button/IndexButton'
import { routePaths } from '../../../routes/route-paths'
import { useAuth } from '../../auth/context/AuthContext'
import { useFinanceData } from '../../finance/context/FinanceDataContext'
import { CreditCardsList } from '../../cards/components/CreditCardsList/IndexCreditCardsList'
import { CreditCardForm } from '../../cards/components/CreditCardForm/IndexCreditCardForm'
import { useCreditCards } from '../../cards/context/CreditCardsContext'
import type {
  CreditCard,
  CreditCardFormValues,
} from '../../cards/types/credit-card'
import { IncomeForm } from '../../income/components/IncomeForm/IndexIncomeForm'
import { IncomeSourcesList } from '../../income/components/IncomeSourceList/IndexIncomeSourceList'
import { useIncome } from '../../income/context/IncomeContext'
import type {
  IncomeFormValues,
  IncomeSource,
} from '../../income/types/income'
import { InstallmentsList } from '../../installments/components/InstallmentsList/IndexInstallmentsList'
import { InstallmentForm } from '../../installments/components/InstallmentForm/IndexInstallmentForm'
import { useInstallments } from '../../installments/context/InstallmentsContext'
import type { InstallmentFormValues, InstallmentPurchase } from '../../installments/types/installment'
import { InvestmentForm } from '../../investments/components/InvestmentForm/IndexInvestForm'
import { useInvestments } from '../../investments/context/InvestmentsContext'
import {
  investmentCategories,
  type InvestmentFormValues,
} from '../../investments/types/investment'
import { AddBalanceModal } from '../components/AddBalanceModal/IndexAddBalanceModal'
import { BankCard } from '../components/BankCard/IndexBankCard'
import { useBankDetails } from '../context/BankDetailsContext'
import { useBanks } from '../context/BanksContext'
import { bankIcons } from '../data/bank-icons'
import { getBankTheme } from '../data/bank-themes'
import type { BankAccountDetails } from '../types/bank-details'

import styles from './BankDetailsPage.module.css'

interface EmptySectionProps {
  icon: ReactNode
  title: string
  description: string
  buttonLabel: string
  onAction: () => void
}

function formatReferenceDate(
  date: string,
): string {
  const [
    year,
    month,
    day,
  ] = date.split('-')

  if (
    !year ||
    !month ||
    !day
  ) {
    return date
  }

  return `${day}/${month}/${year}`
}

function formatCurrency(
  valueInCents: number,
): string {
  return new Intl.NumberFormat(
    'pt-BR',
    {
      style: 'currency',
      currency: 'BRL',
    },
  ).format(
    valueInCents / 100,
  )
}

function formatSignedCurrency(
  valueInCents: number,
): string {
  const formattedValue =
    formatCurrency(
      valueInCents,
    )

  if (valueInCents > 0) {
    return `+${formattedValue}`
  }

  return formattedValue
}

function formatPercentage(
  value: number,
): string {
  return new Intl.NumberFormat(
    'pt-BR',
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    },
  ).format(value)
}

function EmptySection({
  icon,
  title,
  description,
  buttonLabel,
  onAction,
}: EmptySectionProps) {
  return (
    <section className={styles.emptySection}>
      <div className={styles.emptySectionIcon}>
        {icon}
      </div>

      <div className={styles.emptySectionContent}>
        <h3>
          {title}
        </h3>

        <p>
          {description}
        </p>
      </div>

      <Button
        type="button"
        variant="secondary"
        onClick={onAction}
      >
        <Plus
          size={18}
          aria-hidden="true"
        />

        {buttonLabel}
      </Button>
    </section>
  )
}

export function BankDetailsPage() {
  const [
    isAddBalanceModalOpen,
    setIsAddBalanceModalOpen,
  ] = useState(false)

  const [
    isIncomeFormOpen,
    setIsIncomeFormOpen,
  ] = useState(false)

  const [
    selectedIncomeSource,
    setSelectedIncomeSource,
  ] = useState<IncomeSource | null>(
    null,
  )

  const [
    isCreditCardFormOpen,
    setIsCreditCardFormOpen,
  ] = useState(false)

  const [
    selectedCreditCard,
    setSelectedCreditCard,
  ] = useState<CreditCard | null>(
    null,
  )

  const [
    isInstallmentFormOpen,
    setIsInstallmentFormOpen,
  ] = useState(false)

  const [
    isInvestmentFormOpen,
    setIsInvestmentFormOpen,
  ] = useState(false)

  const {
    bankId,
  } = useParams<{
    bankId: string
  }>()

  const { user } = useAuth()
  const {
    isLoadingData,
    syncingBankCode,
    syncBank,
  } = useFinanceData()

  const {
    selectedBanks,
  } = useBanks()

  const {
    getAccountDetails,
    saveAccountDetails,
  } = useBankDetails()

  const {
    getIncomeSources,
    getEstimatedMonthlyIncomeInCents,
    addIncomeSource,
    updateIncomeSource,
    removeIncomeSource,
  } = useIncome()

  const {
    getCreditCards,
    getCurrentInvoiceInCents,
    addCreditCard,
    updateCreditCard,
    removeCreditCard,
  } = useCreditCards()

  const {
    getInstallments,
    getMonthlyCommitmentInCents,
    addInstallment,
    updateInstallmentProgress,
  } = useInstallments()

  const {
    getInvestments,
    getActiveInvestments,
    getTotalCurrentAmountInCents,
    getInvestmentSummary,
    addInvestment,
  } = useInvestments()

  const bank =
    selectedBanks.find(
      (selectedBank) =>
        selectedBank.value ===
        bankId,
    )

  const accountDetails =
    bankId
      ? getAccountDetails(
          bankId,
        )
      : null

  const incomeSources =
    bankId
      ? getIncomeSources(
          bankId,
        )
      : []

  const monthlyIncomeInCents =
    bankId
      ? getEstimatedMonthlyIncomeInCents(
          bankId,
        )
      : 0

  const creditCards =
    bankId
      ? getCreditCards(
          bankId,
        )
      : []

  const currentInvoiceInCents =
    bankId
      ? getCurrentInvoiceInCents(
          bankId,
        )
      : 0

  const installments =
    bankId
      ? getInstallments(
          bankId,
        )
      : []

  const monthlyInstallmentCommitmentInCents =
    bankId
      ? getMonthlyCommitmentInCents(
          bankId,
        )
      : 0

  const activeInstallments =
    installments.filter(
      (installment) =>
        installment.status ===
        'active',
    )

  const investments =
    bankId
      ? getInvestments(
          bankId,
        )
      : []

  const activeInvestments =
    bankId
      ? getActiveInvestments(
          bankId,
        )
      : []

  const totalCurrentInvestmentInCents =
    bankId
      ? getTotalCurrentAmountInCents(
          bankId,
        )
      : 0

  const investmentSummary =
    bankId
      ? getInvestmentSummary(
          bankId,
        )
      : {
          investedAmountInCents: 0,
          currentAmountInCents: 0,
          resultInCents: 0,
          returnPercentage: 0,
        }

  const hasCreditCard =
    creditCards.some(
      (card) =>
        card.type === 'credit' ||
        card.type === 'multiple',
    )

  const creditCardsDescription =
    creditCards.length > 0
      ? `${creditCards.length} ${
          creditCards.length === 1
            ? 'cartão cadastrado'
            : 'cartões cadastrados'
        } nesta instituição.`
      : 'Cadastre apelido, limite, fechamento e vencimento dos seus cartões.'

  const installmentsDescription =
    installments.length === 0
      ? 'Organize compras parceladas e acompanhe os próximos vencimentos.'
      : activeInstallments.length > 0
        ? `${installments.length} ${
            installments.length === 1
              ? 'compra parcelada cadastrada'
              : 'compras parceladas cadastradas'
          }. Compromisso mensal estimado: ${formatCurrency(
            monthlyInstallmentCommitmentInCents,
          )}.`
        : `${installments.length} ${
            installments.length === 1
              ? 'compra parcelada cadastrada'
              : 'compras parceladas cadastradas'
          }, sem parcelamentos ativos no momento.`

  const investmentsDescription =
    investments.length === 0
      ? 'Registre os investimentos mantidos nesta instituição e seus valores atuais.'
      : activeInvestments.length === 0
        ? `${investments.length} ${
            investments.length === 1
              ? 'investimento cadastrado'
              : 'investimentos cadastrados'
          }, sem investimentos ativos no momento.`
        : `${investments.length} ${
            investments.length === 1
              ? 'investimento cadastrado'
              : 'investimentos cadastrados'
          }. Aplicado: ${formatCurrency(
            investmentSummary
              .investedAmountInCents,
          )}. Resultado: ${formatSignedCurrency(
            investmentSummary
              .resultInCents,
          )} (${formatPercentage(
            investmentSummary
              .returnPercentage,
          )}%).`

  const openAddBalanceModal =
    useCallback((): void => {
      setIsAddBalanceModalOpen(
        true,
      )
    }, [])

  const closeAddBalanceModal =
    useCallback((): void => {
      setIsAddBalanceModalOpen(
        false,
      )
    }, [])

  const handleSaveBalance =
    useCallback(
      (
        updatedAccountDetails:
          BankAccountDetails,
      ): void => {
        saveAccountDetails(
          updatedAccountDetails,
        )
      },
      [
        saveAccountDetails,
      ],
    )

  const openIncomeForm =
    useCallback((): void => {
      setSelectedIncomeSource(
        null,
      )

      setIsIncomeFormOpen(
        true,
      )
    }, [])

  const closeIncomeForm =
    useCallback((): void => {
      setIsIncomeFormOpen(
        false,
      )

      setSelectedIncomeSource(
        null,
      )
    }, [])

  const handleEditIncome =
    useCallback(
      (
        incomeSource:
          IncomeSource,
      ): void => {
        setSelectedIncomeSource(
          incomeSource,
        )

        setIsIncomeFormOpen(
          true,
        )
      },
      [],
    )

  const handleRemoveIncome =
    useCallback(
      (
        incomeSource:
          IncomeSource,
      ): void => {
        if (!bankId) {
          return
        }

        const shouldRemove =
          window.confirm(
            `Deseja remover o recebimento "${incomeSource.description}"?`,
          )

        if (!shouldRemove) {
          return
        }

        removeIncomeSource(
          bankId,
          incomeSource.id,
        )

        if (
          selectedIncomeSource?.id ===
          incomeSource.id
        ) {
          setSelectedIncomeSource(
            null,
          )

          setIsIncomeFormOpen(
            false,
          )
        }
      },
      [
        bankId,
        removeIncomeSource,
        selectedIncomeSource,
      ],
    )

  const handleSaveIncome =
    useCallback(
      (
        values:
          IncomeFormValues,
      ): void => {
        if (!bankId) {
          return
        }

        if (selectedIncomeSource) {
          updateIncomeSource(
            bankId,
            selectedIncomeSource.id,
            values,
          )

          return
        }

        addIncomeSource(
          bankId,
          values,
        )
      },
      [
        addIncomeSource,
        bankId,
        selectedIncomeSource,
        updateIncomeSource,
      ],
    )

  const openCreditCardForm =
    useCallback((): void => {
      setSelectedCreditCard(
        null,
      )

      setIsCreditCardFormOpen(
        true,
      )
    }, [])

  const closeCreditCardForm =
    useCallback((): void => {
      setIsCreditCardFormOpen(
        false,
      )

      setSelectedCreditCard(
        null,
      )
    }, [])

  const handleEditCreditCard =
    useCallback(
      (
        creditCard:
          CreditCard,
      ): void => {
        setSelectedCreditCard(
          creditCard,
        )

        setIsCreditCardFormOpen(
          true,
        )
      },
      [],
    )

  const handleRemoveCreditCard =
    useCallback(
      (
        creditCard:
          CreditCard,
      ): void => {
        if (!bankId) {
          return
        }

        const linkedInstallments =
          installments.filter(
            (installment) =>
              installment.cardId ===
              creditCard.id,
          )

        if (
          linkedInstallments.length > 0
        ) {
          window.alert(
            `O cartão "${creditCard.nickname}" possui ${
              linkedInstallments.length
            } ${
              linkedInstallments.length === 1
                ? 'compra parcelada vinculada'
                : 'compras parceladas vinculadas'
            }. Remova ou transfira essas compras antes de excluir o cartão.`,
          )

          return
        }

        const shouldRemove =
          window.confirm(
            `Deseja remover o cartão "${creditCard.nickname}"?`,
          )

        if (!shouldRemove) {
          return
        }

        removeCreditCard(
          bankId,
          creditCard.id,
        )

        if (
          selectedCreditCard?.id ===
          creditCard.id
        ) {
          setSelectedCreditCard(
            null,
          )

          setIsCreditCardFormOpen(
            false,
          )
        }
      },
      [
        bankId,
        installments,
        removeCreditCard,
        selectedCreditCard,
      ],
    )

  const handleSaveCreditCard =
    useCallback(
      (
        values:
          CreditCardFormValues,
      ): void => {
        if (!bankId) {
          return
        }

        if (selectedCreditCard) {
          updateCreditCard(
            bankId,
            selectedCreditCard.id,
            values,
          )

          return
        }

        addCreditCard(
          bankId,
          values,
        )
      },
      [
        addCreditCard,
        bankId,
        selectedCreditCard,
        updateCreditCard,
      ],
    )

  const openInstallmentForm =
    useCallback((): void => {
      setIsInstallmentFormOpen(
        true,
      )
    }, [])

  const closeInstallmentForm =
    useCallback((): void => {
      setIsInstallmentFormOpen(
        false,
      )
    }, [])

  const handleSaveInstallment =
    useCallback(
      (
        values:
          InstallmentFormValues,
      ): void => {
        if (!bankId) {
          return
        }

        addInstallment(
          bankId,
          values,
        )
      },
      [
        addInstallment,
        bankId,
      ],
    )

  const handleAdvanceInstallment =
    useCallback(
      (
        installment:
          InstallmentPurchase,
      ): void => {
        if (
          !bankId ||
          installment.status !==
            'active'
        ) {
          return
        }

        const nextInstallment =
          Math.min(
            installment
              .currentInstallment + 1,
            installment
              .totalInstallments,
          )

        if (
          nextInstallment <=
          installment.currentInstallment
        ) {
          return
        }

        const willComplete =
          nextInstallment >=
          installment
            .totalInstallments

        const confirmationMessage =
          willComplete
            ? `Deseja registrar a última parcela de "${installment.description}" e concluir o parcelamento?`
            : `Deseja avançar "${installment.description}" para a parcela ${nextInstallment} de ${installment.totalInstallments}?`

        const shouldAdvance =
          window.confirm(
            confirmationMessage,
          )

        if (!shouldAdvance) {
          return
        }

        updateInstallmentProgress(
          bankId,
          installment.id,
          nextInstallment,
        )
      },
      [
        bankId,
        updateInstallmentProgress,
      ],
    )

  const openInvestmentForm =
    useCallback((): void => {
      setIsInvestmentFormOpen(
        true,
      )
    }, [])

  const closeInvestmentForm =
    useCallback((): void => {
      setIsInvestmentFormOpen(
        false,
      )
    }, [])

  const handleSaveInvestment =
    useCallback(
      (
        values:
          InvestmentFormValues,
      ): void => {
        if (!bankId) {
          return
        }

        addInvestment(
          bankId,
          values,
        )
      },
      [
        addInvestment,
        bankId,
      ],
    )

  if (isLoadingData) {
    return (
      <main className={styles.page}>
        <div className={styles.container}>
          <p>Sincronizando informações da instituição...</p>
        </div>
      </main>
    )
  }

  if (
    !bankId ||
    !bank
  ) {
    return (
      <Navigate
        to={routePaths.banks}
        replace
      />
    )
  }

  const isSyncingThisBank = syncingBankCode === bankId
  const bankTheme = getBankTheme(bank.value)
  const BankLogoIcon = bankIcons[bank.value]

  const bankPageStyle = {
    '--color-primary-50': bankTheme.page.primary50,
    '--color-primary-100': bankTheme.page.primary100,
    '--color-primary-200': bankTheme.page.primary200,
    '--color-primary-500': bankTheme.page.primary500,
    '--color-primary-600': bankTheme.page.primary600,
    '--color-primary-700': bankTheme.page.primary700,
    '--color-primary-800': bankTheme.page.primary800,
    '--color-primary-900': bankTheme.page.primary900,
    '--button-primary-shadow': bankTheme.page.buttonShadow,
    '--bank-aura-top': bankTheme.page.pageAuraTopRight,
    '--bank-aura-bottom': bankTheme.page.pageAuraBottomLeft,
    '--bank-banner-surface': bankTheme.page.bannerSurface,
    '--bank-banner-border': bankTheme.page.bannerBorder,
    '--bank-banner-ribbon': bankTheme.page.bannerRibbon,
  } as CSSProperties

  return (
    <main
      className={styles.page}
      style={bankPageStyle}
    >
      <div className={styles.container}>
        <Link
          to={routePaths.banks}
          className={styles.backLink}
        >
          <ArrowLeft
            size={18}
            aria-hidden="true"
          />

          Voltar para meus bancos
        </Link>

        <div className={styles.bankBanner}>
          {BankLogoIcon ? (
            <BankLogoIcon
              className={styles.bannerWatermark}
              size={140}
              aria-hidden="true"
            />
          ) : null}

          <header className={styles.header}>
            <div>
              <span className={styles.identityPill}>
                {BankLogoIcon ? (
                  <BankLogoIcon
                    size={15}
                    aria-hidden="true"
                  />
                ) : null}
                {bankTheme.page.identityLabel}
              </span>

              <h1>
                {bank.label}
              </h1>

              <p>
                Acompanhe o saldo, os recebimentos, os cartões,
                as parcelas e os investimentos sincronizados com
                o SQL Server nesta instituição.
              </p>
            </div>

            <Button
              type="button"
              variant="primary"
              isLoading={isSyncingThisBank}
              onClick={() => {
                void syncBank(bankId)
              }}
            >
              <RefreshCw
                size={17}
                aria-hidden="true"
              />
              Sincronizar Open Finance
            </Button>
          </header>
        </div>

        <section className={styles.hero}>
          <div className={styles.bankCardWrapper}>
            <BankCard
              bank={bank}
              holderName={
                user?.username
                  ? `@${user.username}`
                  : 'Minha conta'
              }
              showRemoveButton={false}
              showDetailsAction={false}
              showStatus={false}
            />
          </div>

          <div className={styles.summary}>
            <div className={styles.summaryHeader}>
              <div>
                <span className={styles.summaryEyebrow}>
                  Resumo financeiro
                </span>

                <h2>
                  Visão geral
                </h2>
              </div>

              <Landmark
                size={24}
                aria-hidden="true"
              />
            </div>

            <div className={styles.summaryGrid}>
              <article className={styles.summaryItem}>
                <span>
                  Saldo atual
                </span>

                <strong>
                  {accountDetails
                    ? formatCurrency(
                        accountDetails
                          .currentBalanceInCents,
                      )
                    : 'Não informado'}
                </strong>
              </article>

              <article className={styles.summaryItem}>
                <span>
                  Entradas mensais
                </span>

                <strong>
                  {incomeSources.length > 0
                    ? formatCurrency(
                        monthlyIncomeInCents,
                      )
                    : 'Não informado'}
                </strong>
              </article>

              <article className={styles.summaryItem}>
                <span>
                  Fatura atual
                </span>

                <strong>
                  {hasCreditCard
                    ? formatCurrency(
                        currentInvoiceInCents,
                      )
                    : 'Não informado'}
                </strong>
              </article>

              <article className={styles.summaryItem}>
                <span>
                  Total investido
                </span>

                <strong>
                  {activeInvestments.length > 0
                    ? formatCurrency(
                        totalCurrentInvestmentInCents,
                      )
                    : 'Não informado'}
                </strong>
              </article>
            </div>

            <Button
              type="button"
              fullWidth
              onClick={
                openAddBalanceModal
              }
            >
              <Plus
                size={18}
                aria-hidden="true"
              />

              {accountDetails
                ? 'Editar saldo atual'
                : 'Adicionar saldo atual'}
            </Button>
          </div>
        </section>

        <section
          className={styles.content}
          aria-labelledby="financial-information-title"
        >
          <header className={styles.contentHeader}>
            <div>
              <span className={styles.eyebrow}>
                Organização financeira
              </span>

              <h2 id="financial-information-title">
                Informações da instituição
              </h2>

              <p>
                Preencha cada seção no seu ritmo. Nenhuma
                informação financeira é obrigatória neste
                protótipo.
              </p>
            </div>
          </header>

          <div className={styles.sections}>
            <EmptySection
              icon={
                <Banknote
                  size={24}
                  aria-hidden="true"
                />
              }
              title="Saldo e conta"
              description={
                accountDetails
                  ? `${accountDetails.nickname}. Saldo atualizado em ${formatReferenceDate(
                      accountDetails
                        .referenceDate,
                    )}.`
                  : 'Informe o saldo atual e o tipo de conta que você possui nesta instituição.'
              }
              buttonLabel={
                accountDetails
                  ? 'Editar saldo'
                  : 'Adicionar saldo'
              }
              onAction={
                openAddBalanceModal
              }
            />

            <EmptySection
              icon={
                <CircleDollarSign
                  size={24}
                  aria-hidden="true"
                />
              }
              title="Recebimentos"
              description={
                incomeSources.length > 0
                  ? `${incomeSources.length} ${
                      incomeSources.length === 1
                        ? 'fonte cadastrada'
                        : 'fontes cadastradas'
                    } nesta instituição.`
                  : 'Informe salários, freelances ou outras entradas recebidas nesta instituição.'
              }
              buttonLabel="Adicionar recebimento"
              onAction={
                openIncomeForm
              }
            />

            <EmptySection
              icon={
                <CreditCardIcon
                  size={24}
                  aria-hidden="true"
                />
              }
              title="Cartões"
              description={
                creditCardsDescription
              }
              buttonLabel={
                creditCards.length > 0
                  ? 'Adicionar outro cartão'
                  : 'Adicionar cartão'
              }
              onAction={
                openCreditCardForm
              }
            />

            <EmptySection
              icon={
                <ReceiptText
                  size={24}
                  aria-hidden="true"
                />
              }
              title="Parcelas"
              description={
                installmentsDescription
              }
              buttonLabel={
                installments.length > 0
                  ? 'Adicionar outra parcela'
                  : 'Adicionar parcela'
              }
              onAction={
                openInstallmentForm
              }
            />

            <EmptySection
              icon={
                <ChartLine
                  size={24}
                  aria-hidden="true"
                />
              }
              title="Investimentos"
              description={
                investmentsDescription
              }
              buttonLabel={
                investments.length > 0
                  ? 'Adicionar outro investimento'
                  : 'Adicionar investimento'
              }
              onAction={
                openInvestmentForm
              }
            />
          </div>
        </section>

        <IncomeSourcesList
          incomeSources={
            incomeSources
          }
          onAddIncome={
            openIncomeForm
          }
          onEditIncome={
            handleEditIncome
          }
          onRemoveIncome={
            handleRemoveIncome
          }
        />

        <CreditCardsList
          creditCards={
            creditCards
          }
          onAddCreditCard={
            openCreditCardForm
          }
          onEditCreditCard={
            handleEditCreditCard
          }
          onRemoveCreditCard={
            handleRemoveCreditCard
          }
        />

        <InstallmentsList
          installments={
            installments
          }
          creditCards={
            creditCards
          }
          onAddInstallment={
            openInstallmentForm
          }
          onAdvanceInstallment={
            handleAdvanceInstallment
          }
        />

        {investments.length > 0 ? (
          <section
            className={styles.investmentsSection}
            aria-labelledby="bank-investments-title"
          >
            <div className={styles.investmentsHeader}>
              <div>
                <span className={styles.eyebrow}>
                  Patrimônio aplicado
                </span>
                <h2 id="bank-investments-title">
                  Investimentos em {bank.label}
                </h2>
              </div>

              <Button
                type="button"
                variant="secondary"
                onClick={openInvestmentForm}
              >
                <Plus
                  size={17}
                  aria-hidden="true"
                />
                Novo investimento
              </Button>
            </div>

            <div className={styles.investmentsGrid}>
              {investments.map((inv) => {
                const catLabel =
                  investmentCategories.find(
                    (c) => c.value === inv.category,
                  )?.label ?? inv.category

                return (
                  <article
                    key={inv.id}
                    className={styles.investmentCard}
                  >
                    <span
                      className={styles.investmentCategory}
                    >
                      {catLabel}
                    </span>

                    <h3>{inv.name}</h3>

                    <div
                      className={styles.investmentMetrics}
                    >
                      <div>
                        <span>Valor aplicado</span>
                        <strong>
                          {formatCurrency(
                            inv.investedAmountInCents,
                          )}
                        </strong>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <span>Saldo atual</span>
                        <strong>
                          {formatCurrency(
                            inv.currentAmountInCents,
                          )}
                        </strong>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        ) : null}

        <aside className={styles.securityNotice}>
          <WalletCards
            size={23}
            aria-hidden="true"
          />

          <div>
            <strong>
              Não precisamos de credenciais bancárias
            </strong>

            <p>
              O Finance App não solicitará número completo
              de cartão, CVV, senha bancária ou código de
              segurança.
            </p>
          </div>
        </aside>

        <AddBalanceModal
          isOpen={
            isAddBalanceModalOpen
          }
          bank={bank}
          initialValues={
            accountDetails
          }
          onClose={
            closeAddBalanceModal
          }
          onSave={
            handleSaveBalance
          }
        />

        <IncomeForm
          isOpen={
            isIncomeFormOpen
          }
          bank={bank}
          initialValues={
            selectedIncomeSource
          }
          onClose={
            closeIncomeForm
          }
          onSave={
            handleSaveIncome
          }
        />

        <CreditCardForm
          isOpen={
            isCreditCardFormOpen
          }
          bank={bank}
          initialValues={
            selectedCreditCard
          }
          onClose={
            closeCreditCardForm
          }
          onSave={
            handleSaveCreditCard
          }
        />

        <InstallmentForm
          isOpen={
            isInstallmentFormOpen
          }
          bank={bank}
          creditCards={
            creditCards
          }
          onClose={
            closeInstallmentForm
          }
          onSave={
            handleSaveInstallment
          }
        />

        <InvestmentForm
          isOpen={
            isInvestmentFormOpen
          }
          bank={bank}
          onClose={
            closeInvestmentForm
          }
          onSave={
            handleSaveInvestment
          }
        />
      </div>
    </main>
  )
}