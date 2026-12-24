import {
  useRef,
  type CSSProperties,
  type MouseEvent,
} from 'react'
import {
  ArrowRight,
  Trash2,
  Wifi,
} from 'lucide-react'

import type { BankOption } from '../../data/bank'
import { bankIcons } from '../../data/bank-icons'
import { getBankTheme } from '../../data/bank-themes'

import styles from './BankCard.module.css'

interface BankCardProps {
  bank: BankOption
  holderName?: string
  statusText?: string
  showRemoveButton?: boolean
  showDetailsAction?: boolean
  showStatus?: boolean
  onViewDetails?: (bank: BankOption) => void
  onRequestRemove?: (bank: BankOption) => void
}

interface BankCardCssVariables extends CSSProperties {
  '--bank-background': string
  '--bank-foreground': string
  '--bank-muted-foreground': string
  '--bank-accent': string
  '--bank-chip': string
  '--bank-shadow': string
  '--bank-card-transition-name': string
}

export function BankCard({
  bank,
  holderName = 'Finance App',
  statusText = 'Conectado via Open Finance',
  showRemoveButton = true,
  showDetailsAction = true,
  showStatus = true,
  onViewDetails,
  onRequestRemove,
}: BankCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const theme = getBankTheme(bank.value)
  const BankIcon = bankIcons[bank.value]

  const cardStyle: BankCardCssVariables = {
    '--bank-background': theme.background,
    '--bank-foreground': theme.foreground,
    '--bank-muted-foreground': theme.mutedForeground,
    '--bank-accent': theme.accent,
    '--bank-chip': theme.chipBackground,
    '--bank-shadow': theme.shadow,
    '--bank-card-transition-name': `bank-card-${bank.value}`,
  }

  const shouldShowRemoveButton =
    showRemoveButton && Boolean(onRequestRemove)

  const shouldShowDetailsAction =
    showDetailsAction && Boolean(onViewDetails)

  const shouldShowActions =
    showStatus || shouldShowDetailsAction

  function handleRemove(
    event: MouseEvent<HTMLButtonElement>,
  ): void {
    event.stopPropagation()
    onRequestRemove?.(bank)
  }

  function handleViewDetails(
    event?: MouseEvent<HTMLElement>,
  ): void {
    event?.stopPropagation()
    onViewDetails?.(bank)
  }

  function handleMouseMove(
    event: MouseEvent<HTMLDivElement>,
  ): void {
    const el = cardRef.current
    if (!el) return

    const rect = el.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height

    // Suave inclinação 3D entre -6.5deg e +6.5deg
    const rotateY = ((px - 0.5) * 13).toFixed(2)
    const rotateX = ((0.5 - py) * 11).toFixed(2)
    const glareX = `${(px * 100).toFixed(1)}%`
    const glareY = `${(py * 100).toFixed(1)}%`

    el.style.setProperty('--rotate-x', `${rotateX}deg`)
    el.style.setProperty('--rotate-y', `${rotateY}deg`)
    el.style.setProperty('--glare-x', glareX)
    el.style.setProperty('--glare-y', glareY)
  }

  function handleMouseLeave(): void {
    const el = cardRef.current
    if (!el) return

    el.style.setProperty('--rotate-x', '0deg')
    el.style.setProperty('--rotate-y', '0deg')
    el.style.setProperty('--glare-x', '50%')
    el.style.setProperty('--glare-y', '20%')
  }

  return (
    <article className={styles.wrapper}>
      <div
        ref={cardRef}
        className={[
          styles.card,
          shouldShowDetailsAction
            ? styles.cardInteractive
            : '',
        ]
          .filter(Boolean)
          .join(' ')}
        style={cardStyle}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={
          shouldShowDetailsAction
            ? handleViewDetails
            : undefined
        }
      >
        <div
          className={styles.glare}
          aria-hidden="true"
        />

        <div
          className={styles.glow}
          aria-hidden="true"
        />

        <header className={styles.cardHeader}>
          <div className={styles.brand}>
            {BankIcon ? (
              <BankIcon
                className={styles.logoIcon}
                size={34}
                title={bank.label}
                aria-hidden="true"
              />
            ) : (
              <span
                className={styles.logoFallback}
                title={bank.label}
              >
                {bank.shortName}
              </span>
            )}
          </div>

          {shouldShowRemoveButton ? (
            <button
              type="button"
              className={styles.removeButton}
              onClick={handleRemove}
              aria-label={`Desconectar ${bank.label}`}
              title={`Desconectar ${bank.label}`}
            >
              <Trash2
                size={18}
                aria-hidden="true"
              />
            </button>
          ) : null}
        </header>

        <div
          className={styles.cardMiddle}
          aria-hidden="true"
        >
          <span className={styles.chip}>
            <span />
            <span />
            <span />
            <span />
          </span>

          <Wifi
            size={25}
            className={styles.contactless}
          />
        </div>

        <footer className={styles.cardFooter}>
          <div>
            <span className={styles.holderLabel}>
              Instituição
            </span>

            <strong className={styles.bankName}>
              {bank.label}
            </strong>
          </div>

          <div className={styles.holder}>
            <span>Titular</span>

            <strong>{holderName}</strong>
          </div>
        </footer>

        <div
          className={styles.decorativeCircles}
          aria-hidden="true"
        >
          <span />
          <span />
        </div>
      </div>

      {shouldShowActions ? (
        <div className={styles.actions}>
          {showStatus ? (
            <span className={styles.status}>
              {statusText}
            </span>
          ) : (
            <span aria-hidden="true" />
          )}

          {shouldShowDetailsAction ? (
            <button
              type="button"
              className={styles.detailsButton}
              onClick={handleViewDetails}
              aria-label={`Ver detalhes de ${bank.label}`}
            >
              Ver detalhes
              <ArrowRight
                size={18}
                aria-hidden="true"
              />
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
