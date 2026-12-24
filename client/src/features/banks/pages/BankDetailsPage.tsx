import {
  useCallback,
  useState,
  type CSSProperties,
} from 'react'
import {
  ArrowLeft,
  ChartLine,
  CircleDollarSign,
  CreditCard as CreditCardIcon,
  Landmark,
  PieChart,
  Plus,
  ReceiptText,
  RefreshCw,
  WalletCards,
} from 'lucide-react'
import {
  Navigate,
  useParams,
  useNavigate,
} from 'react-router-dom'

import { Button } from '../../../components/ui/Button/IndexButton'
import { routePaths } from '../../../routes/route-paths'
import { useAuth } from '../../auth/context/AuthContext'
import { CreditCardForm } from '../../cards/components/CreditCardForm/IndexCreditCardForm'
import { CreditCardsList } from '../../cards/components/CreditCardsList/IndexCreditCardsList'
import { useCreditCards } from '../../cards/context/CreditCardsContext'
import type {
  CreditCard,
  CreditCardFormValues,
} from '../../cards/types/credit-card'
import { useFinanceData } from '../../finance/context/FinanceDataContext'
import { IncomeForm } from '../../income/components/IncomeForm/IndexIncomeForm'
import { IncomeSourcesList } from '../../income/components/IncomeSourceList/IndexIncomeSourceList'
import { useIncome } from '../../income/context/IncomeContext'
import type {
  IncomeFormValues,
  IncomeSource,
} from '../../income/types/income'
import { InstallmentForm } from '../../installments/components/InstallmentForm/IndexInstallmentForm'
import { InstallmentsList } from '../../installments/components/InstallmentsList/IndexInstallmentsList'
import { useInstallments } from '../../installments/context/InstallmentsContext'
import type {
  InstallmentFormValues,
  InstallmentPurchase,
} from '../../installments/types/installment'
import { InvestmentForm } from '../../investments/components/InvestmentForm/IndexInvestForm'
import { PluggyInvestmentsPanel } from '../../investments/components/PluggyInvestmentsPanel/PluggyInvestmentsPanel'
import { useInvestments } from '../../investments/context/InvestmentsContext'
import type { InvestmentFormValues } from '../../investments/types/investment'
import { BankStatementSection } from '../../transactions/components/BankStatementSection/BankStatementSection'
import { AddBalanceModal } from '../components/AddBalanceModal/IndexAddBalanceModal'
import { BankAnalyticsBlock } from '../components/BankAnalyticsBlock/BankAnalyticsBlock'
import { BankCard } from '../components/BankCard/IndexBankCard'
import { useBankDetails } from '../context/BankDetailsContext'
import { useBanks } from '../context/BanksContext'
import { bankIcons } from '../data/bank-icons'
import { getBankTheme } from '../data/bank-themes'
import type { BankAccountDetails } from '../types/bank-details'

import styles from './BankDetailsPage.module.css'

type ActiveBankBlock =
  | 'statement'
  | 'cards'
  | 'investments'
  | 'analytics'

function formatCurrency(valueInCents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valueInCents / 100)
}

export function BankDetailsPage() {
  const navigate = useNavigate()
  const [activeBlock, setActiveBlock] =
    useState<ActiveBankBlock>('statement')
  const [showInstallmentsInCards, setShowInstallmentsInCards] =
    useState(false)
  const [showIncomesInStatement, setShowIncomesInStatement] =
    useState(false)

  const [
    isAddBalanceModalOpen,
    setIsAddBalanceModalOpen,
  ] = useState(false)
  const [isIncomeFormOpen, setIsIncomeFormOpen] =
    useState(false)
  const [
    selectedIncomeSource,
    setSelectedIncomeSource,
  ] = useState<IncomeSource | null>(null)
  const [
    isCreditCardFormOpen,
    setIsCreditCardFormOpen,
  ] = useState(false)
  const [
    selectedCreditCard,
    setSelectedCreditCard,
  ] = useState<CreditCard | null>(null)
  const [
    isInstallmentFormOpen,
    setIsInstallmentFormOpen,
  ] = useState(false)
  const [
    isInvestmentFormOpen,
    setIsInvestmentFormOpen,
  ] = useState(false)

  const { bankId } = useParams<{ bankId: string }>()
  const { user } = useAuth()
  const {
    overview,
    isLoadingData,
    syncingBankCode,
    syncBank,
    addManualTransaction,
    removeManualTransaction,
  } = useFinanceData()

  const { selectedBanks } = useBanks()
  const { getAccountDetails, saveAccountDetails } =
    useBankDetails()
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
    addInvestment,
  } = useInvestments()

  const bank = selectedBanks.find(
    (selectedBank) => selectedBank.value === bankId,
  )

  const accountDetails = bankId
    ? getAccountDetails(bankId)
    : null
  const incomeSources = bankId
    ? getIncomeSources(bankId)
    : []
  const monthlyIncomeInCents = bankId
    ? getEstimatedMonthlyIncomeInCents(bankId)
    : 0
  const creditCards = bankId ? getCreditCards(bankId) : []
  const currentInvoiceInCents = bankId
    ? getCurrentInvoiceInCents(bankId)
    : 0
  const installments = bankId
    ? getInstallments(bankId)
    : []
  const monthlyInstallmentCommitmentInCents = bankId
    ? getMonthlyCommitmentInCents(bankId)
    : 0
  const activeInstallments = installments.filter(
    (item) => item.status === 'active',
  )
  const investments = bankId ? getInvestments(bankId) : []
  const activeInvestments = bankId
    ? getActiveInvestments(bankId)
    : []
  const totalCurrentInvestmentInCents = bankId
    ? getTotalCurrentAmountInCents(bankId)
    : 0

  const bankReservedBalances = (
    overview?.reservedBalances ?? []
  ).filter((rb) => rb.bankId === bankId)

  const totalReservedInBankCents =
    bankReservedBalances.reduce(
      (sum, rb) => sum + rb.amountInCents,
      0,
    )

  const combinedInvestedAndReservedCents =
    totalCurrentInvestmentInCents +
    totalReservedInBankCents

  const bankTransactions = (
    overview?.recentTransactions ?? []
  ).filter((tx) => tx.bankId === bankId)

  const bankExpensesTotalCents = bankTransactions
    .filter((tx) => tx.direction === 'EXPENSE')
    .reduce((sum, tx) => sum + tx.amountInCents, 0)

  const bankIncomesFromTxCents = bankTransactions
    .filter((tx) => tx.direction === 'INCOME')
    .reduce((sum, tx) => sum + tx.amountInCents, 0)

  const hasCreditCard = creditCards.some(
    (card) =>
      card.type === 'credit' || card.type === 'multiple',
  )

  const handleBackToBanks = useCallback((): void => {
    const transitionDocument = document as Document & {
      startViewTransition?: (
        updateCallback: () => void,
      ) => unknown
    }

    if (
      !window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches &&
      transitionDocument.startViewTransition
    ) {
      transitionDocument.startViewTransition(() => {
        navigate(routePaths.banks)
      })
      return
    }

    navigate(routePaths.banks)
  }, [navigate])

  const handleSaveBalance = useCallback(
    (updatedAccountDetails: BankAccountDetails): void => {
      saveAccountDetails(updatedAccountDetails)
    },
    [saveAccountDetails],
  )

  const openIncomeForm = useCallback((): void => {
    setSelectedIncomeSource(null)
    setIsIncomeFormOpen(true)
  }, [])

  const closeIncomeForm = useCallback((): void => {
    setIsIncomeFormOpen(false)
    setSelectedIncomeSource(null)
  }, [])

  const handleEditIncome = useCallback(
    (incomeSource: IncomeSource): void => {
      setSelectedIncomeSource(incomeSource)
      setIsIncomeFormOpen(true)
    },
    [],
  )

  const handleRemoveIncome = useCallback(
    (incomeSource: IncomeSource): void => {
      if (!bankId) return
      if (
        !window.confirm(
          `Deseja remover o recebimento "${incomeSource.description}"?`,
        )
      ) {
        return
      }
      removeIncomeSource(bankId, incomeSource.id)
    },
    [bankId, removeIncomeSource],
  )

  const handleSaveIncome = useCallback(
    (values: IncomeFormValues): void => {
      if (!bankId) return
      if (selectedIncomeSource) {
        updateIncomeSource(
          bankId,
          selectedIncomeSource.id,
          values,
        )
        return
      }
      addIncomeSource(bankId, values)
    },
    [
      addIncomeSource,
      bankId,
      selectedIncomeSource,
      updateIncomeSource,
    ],
  )

  const openCreditCardForm = useCallback((): void => {
    setSelectedCreditCard(null)
    setIsCreditCardFormOpen(true)
  }, [])

  const closeCreditCardForm = useCallback((): void => {
    setIsCreditCardFormOpen(false)
    setSelectedCreditCard(null)
  }, [])

  const handleEditCreditCard = useCallback(
    (creditCard: CreditCard): void => {
      setSelectedCreditCard(creditCard)
      setIsCreditCardFormOpen(true)
    },
    [],
  )

  const handleRemoveCreditCard = useCallback(
    (creditCard: CreditCard): void => {
      if (!bankId) return
      const linked = installments.filter(
        (i) => i.cardId === creditCard.id,
      )
      if (linked.length > 0) {
        window.alert(
          `O cartão "${creditCard.nickname}" possui ${linked.length} compra(s) parcelada(s) vinculada(s).`,
        )
        return
      }
      if (
        !window.confirm(
          `Deseja remover o cartão "${creditCard.nickname}"?`,
        )
      ) {
        return
      }
      removeCreditCard(bankId, creditCard.id)
    },
    [bankId, installments, removeCreditCard],
  )

  const handleSaveCreditCard = useCallback(
    (values: CreditCardFormValues): void => {
      if (!bankId) return
      if (selectedCreditCard) {
        updateCreditCard(
          bankId,
          selectedCreditCard.id,
          values,
        )
        return
      }
      addCreditCard(bankId, values)
    },
    [
      addCreditCard,
      bankId,
      selectedCreditCard,
      updateCreditCard,
    ],
  )

  const handleSaveInstallment = useCallback(
    (values: InstallmentFormValues): void => {
      if (!bankId) return
      addInstallment(bankId, values)
    },
    [addInstallment, bankId],
  )

  const handleAdvanceInstallment = useCallback(
    (installment: InstallmentPurchase): void => {
      if (!bankId || installment.status !== 'active') {
        return
      }
      const nextInstallment = Math.min(
        installment.currentInstallment + 1,
        installment.totalInstallments,
      )
      if (nextInstallment <= installment.currentInstallment) {
        return
      }
      const willComplete =
        nextInstallment >= installment.totalInstallments
      const msg = willComplete
        ? `Deseja registrar a última parcela de "${installment.description}" e concluir o parcelamento?`
        : `Deseja avançar "${installment.description}" para a parcela ${nextInstallment} de ${installment.totalInstallments}?`

      if (!window.confirm(msg)) return
      updateInstallmentProgress(
        bankId,
        installment.id,
        nextInstallment,
      )
    },
    [bankId, updateInstallmentProgress],
  )

  const handleSaveInvestment = useCallback(
    (values: InvestmentFormValues): void => {
      if (!bankId) return
      addInvestment(bankId, values)
    },
    [addInvestment, bankId],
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

  if (!bankId || !bank) {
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

  const totalInvestmentsAndCofrinhosCount =
    investments.length + bankReservedBalances.length

  return (
    <main
      className={styles.page}
      style={bankPageStyle}
    >
      <div className={styles.container}>
        <button
          type="button"
          className={styles.backLink}
          onClick={handleBackToBanks}
        >
          <ArrowLeft
            size={18}
            aria-hidden="true"
          />
          Voltar para meus bancos
        </button>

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

              <h1>{bank.label}</h1>

              <p>
                Navegue pelos blocos abaixo para consultar
                extrato, cartões, parcelas, investimentos e
                gráficos sem precisar rolar a página.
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
                <h2>Visão geral</h2>
              </div>

              <Landmark
                size={24}
                aria-hidden="true"
              />
            </div>

            <div className={styles.summaryGrid}>
              <article className={styles.summaryItem}>
                <span>Saldo atual</span>
                <strong>
                  {accountDetails
                    ? formatCurrency(
                        accountDetails.currentBalanceInCents,
                      )
                    : 'Não informado'}
                </strong>
              </article>

              <article className={styles.summaryItem}>
                <span>
                  {incomeSources.length > 0
                    ? 'Entradas mensais'
                    : 'Saídas no extrato'}
                </span>
                <strong>
                  {incomeSources.length > 0
                    ? formatCurrency(monthlyIncomeInCents)
                    : bankTransactions.length > 0
                      ? `-${formatCurrency(bankExpensesTotalCents)}`
                      : 'Não informado'}
                </strong>
              </article>

              <article className={styles.summaryItem}>
                <span>Fatura atual</span>
                <strong>
                  {hasCreditCard
                    ? formatCurrency(currentInvoiceInCents)
                    : 'Não informado'}
                </strong>
              </article>

              <article className={styles.summaryItem}>
                <span>
                  {totalReservedInBankCents > 0 &&
                  activeInvestments.length === 0
                    ? 'Reservado (Cofrinhos)'
                    : 'Investido / Reservado'}
                </span>
                <strong>
                  {activeInvestments.length > 0 ||
                  bankReservedBalances.length > 0
                    ? formatCurrency(
                        combinedInvestedAndReservedCents,
                      )
                    : 'Não informado'}
                </strong>
              </article>
            </div>

            <Button
              type="button"
              fullWidth
              onClick={() => setIsAddBalanceModalOpen(true)}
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

        {/* HUB DE BLOCOS INTERATIVOS (Mobile-First & Zero Scroll Gigante) */}
        <section aria-label="Módulos da instituição">
          <div className={styles.blocksHeadingRow}>
            <h2>Áreas de {bank.label}</h2>
            <span>Toque em um bloco para alternar a visão</span>
          </div>

          <div
            className={styles.blocksGrid}
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeBlock === 'statement'}
              className={[
                styles.blockCard,
                activeBlock === 'statement'
                  ? styles.blockCardActive
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setActiveBlock('statement')}
            >
              <div className={styles.blockCardTop}>
                <span className={styles.blockIcon}>
                  <ReceiptText size={20} />
                </span>
                <span className={styles.blockCountPill}>
                  {bankTransactions.length} mov.
                </span>
              </div>

              <div className={styles.blockCardBody}>
                <strong>Extrato & Rendas</strong>
                <span>
                  +{formatCurrency(bankIncomesFromTxCents)}{' '}
                  • -{formatCurrency(bankExpensesTotalCents)}
                </span>
              </div>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeBlock === 'cards'}
              className={[
                styles.blockCard,
                activeBlock === 'cards'
                  ? styles.blockCardActive
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setActiveBlock('cards')}
            >
              <div className={styles.blockCardTop}>
                <span className={styles.blockIcon}>
                  <CreditCardIcon size={20} />
                </span>
                <span className={styles.blockCountPill}>
                  {creditCards.length}{' '}
                  {creditCards.length === 1
                    ? 'cartão'
                    : 'cartões'}
                </span>
              </div>

              <div className={styles.blockCardBody}>
                <strong>Cartões & Parcelas</strong>
                <span>
                  Fatura:{' '}
                  {formatCurrency(currentInvoiceInCents)} •{' '}
                  {activeInstallments.length} parcelas
                </span>
              </div>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeBlock === 'investments'}
              className={[
                styles.blockCard,
                activeBlock === 'investments'
                  ? styles.blockCardActive
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setActiveBlock('investments')}
            >
              <div className={styles.blockCardTop}>
                <span className={styles.blockIcon}>
                  <ChartLine size={20} />
                </span>
                <span className={styles.blockCountPill}>
                  {totalInvestmentsAndCofrinhosCount} itens
                </span>
              </div>

              <div className={styles.blockCardBody}>
                <strong>Investimentos</strong>
                <span>
                  Total:{' '}
                  {formatCurrency(
                    combinedInvestedAndReservedCents,
                  )}
                </span>
              </div>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeBlock === 'analytics'}
              className={[
                styles.blockCard,
                activeBlock === 'analytics'
                  ? styles.blockCardActive
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setActiveBlock('analytics')}
            >
              <div className={styles.blockCardTop}>
                <span className={styles.blockIcon}>
                  <PieChart size={20} />
                </span>
                <span className={styles.blockCountPill}>
                  IA Ready
                </span>
              </div>

              <div className={styles.blockCardBody}>
                <strong>Gráficos & Raio-X</strong>
                <span>Fluxo, limite e categorias</span>
              </div>
            </button>
          </div>
        </section>

        {/* PALCO DO BLOCO SELECIONADO */}
        <div
          key={activeBlock}
          className={styles.stagePanel}
        >
          {activeBlock === 'statement' ? (
            <>
              <div className={styles.stageToolbar}>
                <div className={styles.stageToolbarInfo}>
                  <strong>
                    {showIncomesInStatement
                      ? `Fontes de Renda Fixas (${incomeSources.length})`
                      : `Extrato Completo de ${bank.label}`}
                  </strong>
                  <span>
                    {showIncomesInStatement
                      ? 'Gerencie salários, pró-labore e entradas recorrentes vinculadas a este banco.'
                      : 'Entradas e saídas da conta, cartão e lançamentos manuais.'}
                  </span>
                </div>

                <div className={styles.stageToolbarActions}>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      setShowIncomesInStatement((v) => !v)
                    }
                  >
                    <CircleDollarSign size={17} />
                    {showIncomesInStatement
                      ? 'Voltar para o Extrato'
                      : `Ver rendas recorrentes (${incomeSources.length})`}
                  </Button>

                  {showIncomesInStatement ? (
                    <Button
                      type="button"
                      onClick={openIncomeForm}
                    >
                      <Plus size={17} />
                      Adicionar renda
                    </Button>
                  ) : null}
                </div>
              </div>

              {showIncomesInStatement ? (
                incomeSources.length > 0 ? (
                  <IncomeSourcesList
                    incomeSources={incomeSources}
                    onAddIncome={openIncomeForm}
                    onEditIncome={handleEditIncome}
                    onRemoveIncome={handleRemoveIncome}
                  />
                ) : (
                  <div className={styles.stageEmptyCard}>
                    <CircleDollarSign size={32} />
                    <h3>
                      Nenhuma fonte de renda fixa cadastrada
                    </h3>
                    <p>
                      Cadastre seu salário ou entradas
                      recorrentes recebidas em {bank.label}.
                    </p>
                    <Button
                      type="button"
                      onClick={openIncomeForm}
                    >
                      <Plus size={17} />
                      Cadastrar recebimento
                    </Button>
                  </div>
                )
              ) : (
                <BankStatementSection
                  title={`Extrato de ${bank.label}`}
                  subtitle="Entradas e saídas sincronizadas da conta e do cartão desta instituição, além dos seus lançamentos manuais."
                  transactions={bankTransactions}
                  fixedBank={bank}
                  onCreateTransaction={addManualTransaction}
                  onDeleteManualTransaction={
                    removeManualTransaction
                  }
                />
              )}
            </>
          ) : null}

          {activeBlock === 'cards' ? (
            <>
              <div className={styles.stageToolbar}>
                <div className={styles.stageToolbarInfo}>
                  <strong>
                    {showInstallmentsInCards
                      ? `Compras Parceladas (${installments.length})`
                      : `Cartões em ${bank.label} (${creditCards.length})`}
                  </strong>
                  <span>
                    {showInstallmentsInCards
                      ? `Compromisso mensal ativo: ${formatCurrency(monthlyInstallmentCommitmentInCents)}`
                      : `Fatura atual somada: ${formatCurrency(currentInvoiceInCents)}`}
                  </span>
                </div>

                <div className={styles.stageToolbarActions}>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      setShowInstallmentsInCards((v) => !v)
                    }
                  >
                    <ReceiptText size={17} />
                    {showInstallmentsInCards
                      ? `Voltar para cartões (${creditCards.length})`
                      : `Ver parcelas (${installments.length})`}
                  </Button>

                  {showInstallmentsInCards ? (
                    <Button
                      type="button"
                      disabled={creditCards.length === 0}
                      onClick={() =>
                        setIsInstallmentFormOpen(true)
                      }
                    >
                      <Plus size={17} />
                      Nova parcela
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      onClick={openCreditCardForm}
                    >
                      <Plus size={17} />
                      Novo cartão
                    </Button>
                  )}
                </div>
              </div>

              {showInstallmentsInCards ? (
                installments.length > 0 ? (
                  <InstallmentsList
                    installments={installments}
                    creditCards={creditCards}
                    onAddInstallment={() =>
                      setIsInstallmentFormOpen(true)
                    }
                    onAdvanceInstallment={
                      handleAdvanceInstallment
                    }
                  />
                ) : (
                  <div className={styles.stageEmptyCard}>
                    <ReceiptText size={32} />
                    <h3>
                      Nenhuma compra parcelada registrada
                    </h3>
                    <p>
                      As parcelas detectadas na fatura via
                      Open Finance ou adicionadas
                      manualmente aparecem aqui.
                    </p>
                    {creditCards.length > 0 ? (
                      <Button
                        type="button"
                        onClick={() =>
                          setIsInstallmentFormOpen(true)
                        }
                      >
                        <Plus size={17} />
                        Adicionar compra parcelada
                      </Button>
                    ) : null}
                  </div>
                )
              ) : creditCards.length > 0 ? (
                <CreditCardsList
                  creditCards={creditCards}
                  onAddCreditCard={openCreditCardForm}
                  onEditCreditCard={handleEditCreditCard}
                  onRemoveCreditCard={
                    handleRemoveCreditCard
                  }
                />
              ) : (
                <div className={styles.stageEmptyCard}>
                  <CreditCardIcon size={32} />
                  <h3>Nenhum cartão vinculado</h3>
                  <p>
                    Adicione um cartão manualmente ou
                    sincronize via Open Finance.
                  </p>
                  <Button
                    type="button"
                    onClick={openCreditCardForm}
                  >
                    <Plus size={17} />
                    Adicionar cartão
                  </Button>
                </div>
              )}
            </>
          ) : null}

          {activeBlock === 'investments' ? (
            totalInvestmentsAndCofrinhosCount > 0 ? (
              <PluggyInvestmentsPanel
                investments={investments}
                reservedBalances={bankReservedBalances}
                onAddInvestment={() =>
                  setIsInvestmentFormOpen(true)
                }
              />
            ) : (
              <div className={styles.stageEmptyCard}>
                <ChartLine size={32} />
                <h3>
                  Nenhum investimento ou cofrinho encontrado
                </h3>
                <p>
                  Registre aplicações mantidas em{' '}
                  {bank.label} ou sincronize via Open
                  Finance.
                </p>
                <Button
                  type="button"
                  onClick={() =>
                    setIsInvestmentFormOpen(true)
                  }
                >
                  <Plus size={17} />
                  Adicionar investimento
                </Button>
              </div>
            )
          ) : null}

          {activeBlock === 'analytics' ? (
            <BankAnalyticsBlock
              bankName={bank.label}
              transactions={bankTransactions}
              creditCards={creditCards}
              investedAndReservedCents={
                combinedInvestedAndReservedCents
              }
            />
          ) : null}
        </div>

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
          isOpen={isAddBalanceModalOpen}
          bank={bank}
          initialValues={accountDetails}
          onClose={() => setIsAddBalanceModalOpen(false)}
          onSave={handleSaveBalance}
        />

        <IncomeForm
          isOpen={isIncomeFormOpen}
          bank={bank}
          initialValues={selectedIncomeSource}
          onClose={closeIncomeForm}
          onSave={handleSaveIncome}
        />

        <CreditCardForm
          isOpen={isCreditCardFormOpen}
          bank={bank}
          initialValues={selectedCreditCard}
          onClose={closeCreditCardForm}
          onSave={handleSaveCreditCard}
        />

        <InstallmentForm
          isOpen={isInstallmentFormOpen}
          bank={bank}
          creditCards={creditCards}
          onClose={() => setIsInstallmentFormOpen(false)}
          onSave={handleSaveInstallment}
        />

        <InvestmentForm
          isOpen={isInvestmentFormOpen}
          bank={bank}
          onClose={() => setIsInvestmentFormOpen(false)}
          onSave={handleSaveInvestment}
        />
      </div>
    </main>
  )
}
