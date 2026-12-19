import {
  useCallback,
  useState,
} from 'react'
import {
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  WalletCards,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { Button } from '../../../components/ui/Button/IndexButton'
import {
  getBankDetailsPath,
  routePaths,
} from '../../../routes/route-paths'
import { useAuth } from '../../auth/context/AuthContext'
import { useFinanceData } from '../../finance/context/FinanceDataContext'
import { PluggyInvestmentsPanel } from '../../investments/components/PluggyInvestmentsPanel/PluggyInvestmentsPanel'
import { useInvestments } from '../../investments/context/InvestmentsContext'
import { AddBankModal } from '../components/AddBankModal/IndexAddBankModal'
import { BankCard } from '../components/BankCard/IndexBankCard'
import { RemoveBankModal } from '../components/RemoveBankModal/IndexRemoveBankModal'
import { useBankDetails } from '../context/BankDetailsContext'
import { useBanks } from '../context/BanksContext'
import type { BankOption } from '../data/bank'

import styles from './BankPage.module.css'

function formatCurrency(valueInCents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valueInCents / 100)
}

export function BanksPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const {
    overview,
    openFinanceMode,
    passportAvailableBanks,
    syncingBankCode,
    syncPassportWallet,
    connectByItemId,
  } = useFinanceData()
  const { getAccountDetails } = useBankDetails()
  const { getTotalCurrentAmountInCents } = useInvestments()

  const [isAddBankModalOpen, setIsAddBankModalOpen] =
    useState(false)
  const [bankToRemove, setBankToRemove] =
    useState<BankOption | null>(null)

  const {
    selectedBanks,
    availableBanks,
    maxBanks,
    remainingSlots,
    isLimitReached,
    addBanks,
    removeBank,
  } = useBanks()

  const openAddBankModal = useCallback((): void => {
    setIsAddBankModalOpen(true)
  }, [])

  const closeAddBankModal = useCallback((): void => {
    setIsAddBankModalOpen(false)
  }, [])

  const handleAddBanks = useCallback(
    (bankIds: string[]): void => {
      addBanks(bankIds)
    },
    [addBanks],
  )

  const openRemoveBankModal = useCallback(
    (bank: BankOption): void => {
      setBankToRemove(bank)
    },
    [],
  )

  const closeRemoveBankModal = useCallback((): void => {
    setBankToRemove(null)
  }, [])

  const handleConfirmRemove = useCallback(
    (bankId: string): void => {
      removeBank(bankId)
      setBankToRemove(null)
    },
    [removeBank],
  )

  const handleViewDetails = useCallback(
    (bank: BankOption): void => {
      navigate(getBankDetailsPath(bank.value))
    },
    [navigate],
  )

  const handleLogout = useCallback((): void => {
    logout()
    navigate(routePaths.login, { replace: true })
  }, [logout, navigate])

  const hasSelectedBanks = selectedBanks.length > 0
  const hasAvailableBanks = availableBanks.length > 0
  const summary = overview?.summary

  return (
    <main className={styles.page}>
      <div className={styles.topBar}>
        <div className={styles.userGreeting}>
          <span>
            Olá,{' '}
            <strong>
              @{user?.username ?? 'investidor'}
            </strong>
          </span>

          <span className={styles.modePill}>
            <ShieldCheck
              size={14}
              aria-hidden="true"
            />
            {openFinanceMode === 'PLUGGY_LIVE'
              ? 'Open Finance Pluggy Ativo'
              : 'Open Finance (Simulador Local)'}
          </span>

          <span
            className={[
              styles.modePill,
              isLimitReached ? styles.limitPillFull : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {selectedBanks.length} / {maxBanks} bancos
            conectados
          </span>
        </div>

        <div className={styles.topActions}>
          {openFinanceMode === 'PLUGGY_LIVE' &&
          passportAvailableBanks.length > 0 ? (
            <Button
              type="button"
              variant="secondary"
              isLoading={syncingBankCode === 'passport'}
              onClick={() => {
                void syncPassportWallet()
              }}
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
              />
              Sincronizar Pluggy Passport
            </Button>
          ) : null}

          <Button
            type="button"
            variant="ghost"
            onClick={handleLogout}
          >
            <LogOut
              size={17}
              aria-hidden="true"
            />
            Sair
          </Button>
        </div>
      </div>

      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>
            Finance App • Open Finance
          </span>

          <h1>Meus bancos e instituições</h1>

          <p>
            Centralize até {maxBanks} bancos via Open
            Finance para acompanhar saldos, cartões,
            parcelas e investimentos em tempo real.
          </p>
        </div>

        {hasSelectedBanks && hasAvailableBanks ? (
          <Button
            type="button"
            disabled={isLimitReached}
            onClick={openAddBankModal}
          >
            {isLimitReached ? (
              <>
                <Lock
                  size={18}
                  aria-hidden="true"
                />
                Limite de {maxBanks} bancos atingido
              </>
            ) : (
              <>
                <Plus
                  size={18}
                  aria-hidden="true"
                />
                Conectar banco ({remainingSlots} restante
                {remainingSlots === 1 ? '' : 's'})
              </>
            )}
          </Button>
        ) : null}
      </header>

      {summary && hasSelectedBanks ? (
        <section
          className={styles.kpiGrid}
          aria-label="Resumo financeiro consolidado"
        >
          <article className={styles.kpiCard}>
            <span className={styles.kpiLabel}>
              Patrimônio consolidado
            </span>
            <strong className={styles.kpiValue}>
              {formatCurrency(summary.netWorthInCents)}
            </strong>
            <span className={styles.kpiHint}>
              Contas + cofrinhos + investimentos
            </span>
          </article>

          <article className={styles.kpiCard}>
            <span className={styles.kpiLabel}>
              Saldo livre em contas
            </span>
            <strong className={styles.kpiValue}>
              {formatCurrency(summary.totalBalanceInCents)}
            </strong>
            <span className={styles.kpiHint}>
              Soma de {selectedBanks.length} instituição(ões)
            </span>
          </article>

          <article className={styles.kpiCard}>
            <span className={styles.kpiLabel}>
              Investimentos & Cofrinhos
            </span>
            <strong className={styles.kpiValue}>
              {formatCurrency(
                summary.totalInvestmentsCurrentInCents +
                  (summary.totalReservedInCents ?? 0),
              )}
            </strong>
            <span className={styles.kpiHint}>
              Invest.:{' '}
              {formatCurrency(
                summary.totalInvestmentsCurrentInCents,
              )}{' '}
              • Cofrinhos:{' '}
              {formatCurrency(
                summary.totalReservedInCents ?? 0,
              )}
            </span>
          </article>

          <article className={styles.kpiCard}>
            <span className={styles.kpiLabel}>
              Faturas atuais
            </span>
            <strong className={styles.kpiValue}>
              {formatCurrency(
                summary.totalCurrentInvoicesInCents,
              )}
            </strong>
            <span className={styles.kpiHint}>
              Parcelas ativas:{' '}
              {formatCurrency(
                summary.activeInstallmentsMonthlyInCents,
              )}
              /mês
            </span>
          </article>
        </section>
      ) : null}

      {!hasSelectedBanks ? (
        <section
          className={styles.emptyState}
          aria-labelledby="empty-banks-title"
        >
          <div className={styles.emptyIcon}>
            <WalletCards
              size={34}
              aria-hidden="true"
            />
          </div>

          <h2 id="empty-banks-title">
            Nenhum banco conectado ainda
          </h2>

          <p>
            Conecte até {maxBanks} instituições via Open
            Finance para sincronizar automaticamente seus
            saldos, cartões, parcelas e investimentos.
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              justifyContent: 'center',
            }}
          >
            {openFinanceMode === 'PLUGGY_LIVE' &&
            passportAvailableBanks.length > 0 ? (
              <Button
                type="button"
                isLoading={syncingBankCode === 'passport'}
                onClick={() => {
                  void syncPassportWallet()
                }}
              >
                <RefreshCw
                  size={18}
                  aria-hidden="true"
                />
                Importar meus {passportAvailableBanks.length}{' '}
                bancos do Pluggy Passport
              </Button>
            ) : null}

            <Button
              type="button"
              variant={
                openFinanceMode === 'PLUGGY_LIVE' &&
                passportAvailableBanks.length > 0
                  ? 'secondary'
                  : 'primary'
              }
              onClick={openAddBankModal}
            >
              <Plus
                size={18}
                aria-hidden="true"
              />
              Escolher banco manualmente
            </Button>
          </div>
        </section>
      ) : (
        <section
          className={styles.grid}
          aria-label="Instituições conectadas"
        >
          {selectedBanks.map((bank) => {
            const acc = getAccountDetails(bank.value)
            const bankInvCents =
              getTotalCurrentAmountInCents(bank.value)
            const bankReservedCents = (
              overview?.reservedBalances ?? []
            )
              .filter((rb) => rb.bankId === bank.value)
              .reduce(
                (sum, rb) => sum + rb.amountInCents,
                0,
              )

            const isSyncing =
              syncingBankCode === bank.value

            const extraParts: string[] = []
            if (acc) {
              extraParts.push(
                `Conta: ${formatCurrency(acc.currentBalanceInCents)}`,
              )
            }
            if (bankReservedCents > 0) {
              extraParts.push(
                `Cofrinho: ${formatCurrency(bankReservedCents)}`,
              )
            }
            if (bankInvCents > 0) {
              extraParts.push(
                `Invest.: ${formatCurrency(bankInvCents)}`,
              )
            }

            const statusText = isSyncing
              ? 'Sincronizando Open Finance...'
              : extraParts.length > 0
                ? extraParts.join(' • ')
                : 'Aguardando sincronização'

            return (
              <BankCard
                key={bank.value}
                bank={bank}
                holderName={
                  user?.username
                    ? `@${user.username}`
                    : 'Finance App'
                }
                statusText={statusText}
                onViewDetails={handleViewDetails}
                onRequestRemove={openRemoveBankModal}
              />
            )
          })}

          {hasAvailableBanks && !isLimitReached ? (
            <button
              type="button"
              className={styles.addCard}
              onClick={openAddBankModal}
              aria-label="Conectar outra instituição via Open Finance"
            >
              <span className={styles.addCardIcon}>
                <Plus
                  size={26}
                  aria-hidden="true"
                />
              </span>

              <strong>Conectar banco</strong>

              <span>
                Você ainda possui {remainingSlots} de{' '}
                {maxBanks} vaga
                {remainingSlots === 1 ? '' : 's'} Open
                Finance.
              </span>
            </button>
          ) : isLimitReached ? (
            <div
              className={styles.lockedCard}
              role="status"
            >
              <span className={styles.addCardIcon}>
                <Lock
                  size={24}
                  aria-hidden="true"
                />
              </span>

              <strong>
                Limite de {maxBanks} bancos atingido
              </strong>

              <span>
                Desconecte uma instituição caso deseje
                substituir por outro banco via Open Finance.
              </span>
            </div>
          ) : null}
        </section>
      )}

      {hasSelectedBanks && overview ? (
        <div style={{ marginTop: 36 }}>
          <PluggyInvestmentsPanel
            investments={overview.investments}
            reservedBalances={
              overview.reservedBalances ?? []
            }
            showBankBadge
          />
        </div>
      ) : null}

      <AddBankModal
        isOpen={isAddBankModalOpen}
        availableBanks={availableBanks}
        remainingSlots={remainingSlots}
        maxBanks={maxBanks}
        openFinanceMode={openFinanceMode}
        isConnecting={Boolean(syncingBankCode)}
        onClose={closeAddBankModal}
        onAddBanks={handleAddBanks}
        onConnectByItemId={(itemId) => {
          void connectByItemId(itemId)
        }}
      />

      <RemoveBankModal
        isOpen={bankToRemove !== null}
        bank={bankToRemove}
        onClose={closeRemoveBankModal}
        onConfirm={handleConfirmRemove}
      />
    </main>
  )
}
