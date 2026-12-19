import {
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react'
import {
  Building2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react'
import Select, {
  type MultiValue,
  type StylesConfig,
} from 'react-select'

import { Button } from '../../../../components/ui/Button/IndexButton'
import { MAX_CONNECTED_BANKS } from '../../../../services/api'
import type { BankOption } from '../../data/bank'

import styles from './AddBankModal.module.css'

interface AddBankModalProps {
  isOpen: boolean
  availableBanks: BankOption[]
  remainingSlots?: number
  maxBanks?: number
  openFinanceMode?: 'PLUGGY_LIVE' | 'LOCAL_SIMULATOR'
  isConnecting?: boolean
  onClose: () => void
  onAddBanks: (bankIds: string[]) => void
  onConnectByItemId?: (itemId: string) => void
}

const bankSelectStyles: StylesConfig<
  BankOption,
  true
> = {
  control: (baseStyles, state) => ({
    ...baseStyles,
    minHeight: 50,
    padding: '2px 4px',
    backgroundColor: 'var(--color-surface)',
    borderColor: state.isFocused
      ? 'var(--color-primary-500)'
      : 'var(--color-border)',
    borderRadius: 'var(--radius-md)',
    boxShadow: state.isFocused
      ? '0 0 0 4px var(--color-primary-100)'
      : 'none',
    cursor: 'text',
    transition:
      'border-color var(--transition-fast), box-shadow var(--transition-fast)',
    '&:hover': {
      borderColor: state.isFocused
        ? 'var(--color-primary-500)'
        : 'var(--color-border-strong)',
    },
  }),
  valueContainer: (baseStyles) => ({
    ...baseStyles,
    gap: 4,
    padding: '3px 8px',
  }),
  placeholder: (baseStyles) => ({
    ...baseStyles,
    color: 'var(--color-text-muted)',
  }),
  input: (baseStyles) => ({
    ...baseStyles,
    color: 'var(--color-text)',
  }),
  indicatorSeparator: () => ({ display: 'none' }),
  dropdownIndicator: (baseStyles, state) => ({
    ...baseStyles,
    color: state.isFocused
      ? 'var(--color-primary-600)'
      : 'var(--color-text-muted)',
    transition:
      'color var(--transition-fast), transform var(--transition-fast)',
    transform: state.selectProps.menuIsOpen
      ? 'rotate(180deg)'
      : 'rotate(0deg)',
    '&:hover': {
      color: 'var(--color-primary-700)',
    },
  }),
  clearIndicator: (baseStyles) => ({
    ...baseStyles,
    color: 'var(--color-text-muted)',
    cursor: 'pointer',
    '&:hover': { color: 'var(--color-danger)' },
  }),
  menu: (baseStyles) => ({
    ...baseStyles,
    zIndex: 100,
    overflow: 'hidden',
    marginTop: 8,
    backgroundColor: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-md)',
    boxShadow: '0 20px 48px rgba(19, 51, 59, 0.18)',
  }),
  menuList: (baseStyles) => ({
    ...baseStyles,
    maxHeight: 230,
    padding: 6,
  }),
  option: (
    baseStyles,
    { isFocused, isSelected, isDisabled },
  ) => ({
    ...baseStyles,
    padding: '11px 12px',
    opacity: isDisabled ? 0.45 : 1,
    color: isSelected
      ? 'var(--color-text-on-primary)'
      : 'var(--color-text)',
    backgroundColor: isSelected
      ? 'var(--color-primary-600)'
      : isFocused && !isDisabled
        ? 'var(--color-primary-50)'
        : 'transparent',
    borderRadius: 'var(--radius-sm)',
    cursor: isDisabled ? 'not-allowed' : 'pointer',
  }),
  multiValue: (baseStyles) => ({
    ...baseStyles,
    overflow: 'hidden',
    margin: 2,
    backgroundColor: 'var(--color-primary-50)',
    border: '1px solid var(--color-primary-200)',
    borderRadius: 'var(--radius-sm)',
  }),
  multiValueLabel: (baseStyles) => ({
    ...baseStyles,
    padding: '4px 6px',
    color: 'var(--color-primary-800)',
    fontSize: '0.82rem',
    fontWeight: 700,
  }),
  multiValueRemove: (baseStyles) => ({
    ...baseStyles,
    color: 'var(--color-primary-700)',
    cursor: 'pointer',
    '&:hover': {
      color: 'var(--color-danger)',
      backgroundColor: 'var(--color-danger-soft)',
    },
  }),
  noOptionsMessage: (baseStyles) => ({
    ...baseStyles,
    color: 'var(--color-text-secondary)',
    fontSize: '0.88rem',
  }),
}

export function AddBankModal({
  isOpen,
  availableBanks,
  remainingSlots = MAX_CONNECTED_BANKS,
  maxBanks = MAX_CONNECTED_BANKS,
  openFinanceMode = 'LOCAL_SIMULATOR',
  isConnecting = false,
  onClose,
  onAddBanks,
  onConnectByItemId,
}: AddBankModalProps) {
  const titleId = useId()
  const descriptionId = useId()

  const [selectedBanks, setSelectedBanks] = useState<
    BankOption[]
  >([])
  const [customItemId, setCustomItemId] = useState('')

  const availableBankOptions = useMemo(
    () => availableBanks,
    [availableBanks],
  )

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  useEffect(() => {
    if (!isOpen) {
      setSelectedBanks([])
      setCustomItemId('')
    }
  }, [isOpen])

  if (!isOpen) {
    return null
  }

  const effectiveAllowed = remainingSlots

  function handleSelectionChange(
    options: MultiValue<BankOption>,
  ): void {
    setSelectedBanks(
      [...options].slice(0, effectiveAllowed),
    )
  }

  function handleAdd(): void {
    if (remainingSlots <= 0) {
      return
    }

    if (customItemId.trim() && onConnectByItemId) {
      onConnectByItemId(customItemId.trim())
      setCustomItemId('')
      setSelectedBanks([])
      onClose()
      return
    }

    if (selectedBanks.length === 0) {
      return
    }

    onAddBanks(selectedBanks.map((bank) => bank.value))
    setSelectedBanks([])
    onClose()
  }

  function handleOverlayClick(
    event: React.MouseEvent<HTMLDivElement>,
  ): void {
    if (event.target === event.currentTarget) {
      onClose()
    }
  }

  const slotsReachedInModal =
    selectedBanks.length >= effectiveAllowed

  return (
    <div
      className={styles.overlay}
      onMouseDown={handleOverlayClick}
    >
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <header className={styles.header}>
          <div className={styles.headerContent}>
            <div className={styles.headerIcon}>
              <Building2
                size={23}
                aria-hidden="true"
              />
            </div>

            <div>
              <h2 id={titleId}>
                Conectar via Open Finance
              </h2>

              <p id={descriptionId}>
                {remainingSlots > 0
                  ? `Você ainda pode conectar até ${remainingSlots} de ${maxBanks} instituições.`
                  : `Você atingiu o limite máximo de ${maxBanks} bancos conectados.`}
              </p>
            </div>
          </div>

          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Fechar janela"
            title="Fechar"
          >
            <X
              size={20}
              aria-hidden="true"
            />
          </button>
        </header>

        <div className={styles.content}>
          {remainingSlots <= 0 ? (
            <div className={styles.finishedState}>
              <Lock
                size={32}
                aria-hidden="true"
              />

              <h3>
                Limite de {maxBanks} bancos atingido
              </h3>

              <p>
                Remova uma instituição conectada caso queira
                liberar espaço para conectar outro banco.
              </p>
            </div>
          ) : availableBankOptions.length > 0 ? (
            <>
              <label
                className={styles.label}
                htmlFor="add-banks"
              >
                Instituições disponíveis (
                {selectedBanks.length}/{effectiveAllowed}{' '}
                vaga{effectiveAllowed === 1 ? '' : 's'})
              </label>

              <Select<BankOption, true>
                inputId="add-banks"
                instanceId="add-banks-select"
                options={availableBankOptions}
                value={selectedBanks}
                isOptionDisabled={(opt) =>
                  slotsReachedInModal &&
                  !selectedBanks.some(
                    (b) => b.value === opt.value,
                  )
                }
                onChange={handleSelectionChange}
                placeholder={
                  slotsReachedInModal
                    ? 'Limite de vagas preenchido'
                    : 'Pesquise e selecione os bancos'
                }
                noOptionsMessage={() =>
                  'Nenhuma instituição encontrada'
                }
                styles={bankSelectStyles}
                isMulti
                isSearchable
                isClearable
                autoFocus
                closeMenuOnSelect={effectiveAllowed === 1}
                hideSelectedOptions
              />

              <p className={styles.helperText}>
                {openFinanceMode === 'PLUGGY_LIVE'
                  ? 'Seus bancos autorizados no Pluggy Passport são sincronizados direto da API real da Pluggy.'
                  : 'Modo Simulador Dev ativo: ao conectar, saldos, cartões, faturas, parcelas e investimentos serão sincronizados automaticamente no SQL Server.'}
              </p>

              {openFinanceMode === 'PLUGGY_LIVE' &&
              onConnectByItemId ? (
                <div style={{ marginTop: 14 }}>
                  <label
                    className={styles.label}
                    htmlFor="pluggy-item-id"
                  >
                    Ou cole um novo itemId do Pluggy Passport
                  </label>
                  <input
                    id="pluggy-item-id"
                    type="text"
                    value={customItemId}
                    onChange={(e) =>
                      setCustomItemId(e.target.value)
                    }
                    placeholder="Ex: 5a61c992-7fa8-4c31-9641-ba1e74071307"
                    style={{
                      width: '100%',
                      minHeight: 44,
                      marginTop: 6,
                      padding: '0 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border)',
                      background: 'var(--color-surface)',
                      color: 'var(--color-text)',
                      fontSize: '0.88rem',
                    }}
                  />
                </div>
              ) : null}

              {selectedBanks.length > 0 ? (
                <p
                  className={styles.selectionCount}
                  role="status"
                >
                  {selectedBanks.length}{' '}
                  {selectedBanks.length === 1
                    ? 'instituição pronta para sincronizar'
                    : 'instituições prontas para sincronizar'}
                </p>
              ) : null}
            </>
          ) : (
            <div className={styles.finishedState}>
              <Building2
                size={32}
                aria-hidden="true"
              />

              <h3>
                Todas as instituições foram adicionadas
              </h3>

              <p>
                Não há outros bancos disponíveis na lista
                neste momento.
              </p>
            </div>
          )}
        </div>

        <footer className={styles.footer}>
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
          >
            Cancelar
          </Button>

          {remainingSlots > 0 ? (
            <Button
              type="button"
              isLoading={isConnecting}
              disabled={
                (selectedBanks.length === 0 &&
                  !customItemId.trim()) ||
                availableBankOptions.length === 0
              }
              onClick={handleAdd}
            >
              <ShieldCheck
                size={18}
                aria-hidden="true"
              />
              Conectar Open Finance{' '}
              {selectedBanks.length > 0
                ? `(${selectedBanks.length})`
                : ''}
            </Button>
          ) : null}
        </footer>
      </section>
    </div>
  )
}
