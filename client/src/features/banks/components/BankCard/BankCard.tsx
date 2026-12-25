import {
  useEffect,
  useRef,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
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
}

interface TiltState {
  rx: number
  ry: number
  tx: number
  ty: number
  scale: number
  gx: number
  gy: number
  px: number
  py: number
  glareOpacity: number
  active: boolean
}

const REST_STATE: TiltState = {
  rx: 0,
  ry: 0,
  tx: 0,
  ty: 0,
  scale: 1,
  gx: 50,
  gy: 20,
  px: 0,
  py: 0,
  glareOpacity: 0,
  active: false,
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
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
  const stageRef = useRef<HTMLDivElement | null>(null)
  const cardRef = useRef<HTMLDivElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const targetRef = useRef<TiltState>({ ...REST_STATE })
  const currentRef = useRef<TiltState>({ ...REST_STATE })

  const theme = getBankTheme(bank.value)
  const BankIcon = bankIcons[bank.value]

  const cardStyle: BankCardCssVariables = {
    '--bank-background': theme.background,
    '--bank-foreground': theme.foreground,
    '--bank-muted-foreground': theme.mutedForeground,
    '--bank-accent': theme.accent,
    '--bank-chip': theme.chipBackground,
    '--bank-shadow': theme.shadow,
  }

  const shouldShowRemoveButton =
    showRemoveButton && Boolean(onRequestRemove)

  const shouldShowDetailsAction =
    showDetailsAction && Boolean(onViewDetails)

  const shouldShowActions =
    showStatus || shouldShowDetailsAction

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
      }
    }
  }, [])

  function applyCardVars(state: TiltState): void {
    const el = cardRef.current
    if (!el) return

    el.style.setProperty('--rx', `${state.rx.toFixed(2)}deg`)
    el.style.setProperty('--ry', `${state.ry.toFixed(2)}deg`)
    el.style.setProperty('--tx', `${state.tx.toFixed(2)}px`)
    el.style.setProperty('--ty', `${state.ty.toFixed(2)}px`)
    el.style.setProperty('--card-scale', state.scale.toFixed(4))
    el.style.setProperty('--glare-x', `${state.gx.toFixed(1)}%`)
    el.style.setProperty('--glare-y', `${state.gy.toFixed(1)}%`)
    el.style.setProperty('--glare-opacity', state.glareOpacity.toFixed(3))
    el.style.setProperty('--px', state.px.toFixed(3))
    el.style.setProperty('--py', state.py.toFixed(3))
  }

  function startSpringLoop(): void {
    if (rafRef.current !== null) return

    const tick = (): void => {
      const target = targetRef.current
      const cur = currentRef.current
      const factor = target.active ? 0.18 : 0.12

      cur.rx += (target.rx - cur.rx) * factor
      cur.ry += (target.ry - cur.ry) * factor
      cur.tx += (target.tx - cur.tx) * factor
      cur.ty += (target.ty - cur.ty) * factor
      cur.scale += (target.scale - cur.scale) * factor
      cur.gx += (target.gx - cur.gx) * factor
      cur.gy += (target.gy - cur.gy) * factor
      cur.px += (target.px - cur.px) * factor
      cur.py += (target.py - cur.py) * factor
      cur.glareOpacity += (target.glareOpacity - cur.glareOpacity) * factor

      const settled =
        !target.active &&
        Math.abs(target.rx - cur.rx) < 0.01 &&
        Math.abs(target.ry - cur.ry) < 0.01 &&
        Math.abs(target.tx - cur.tx) < 0.01 &&
        Math.abs(target.ty - cur.ty) < 0.01 &&
        Math.abs(target.scale - cur.scale) < 0.001 &&
        Math.abs(target.glareOpacity - cur.glareOpacity) < 0.005

      if (settled) {
        currentRef.current = { ...REST_STATE }
        applyCardVars(currentRef.current)
        rafRef.current = null
        return
      }

      applyCardVars(cur)
      rafRef.current = window.requestAnimationFrame(tick)
    }

    rafRef.current = window.requestAnimationFrame(tick)
  }

  function updateTargetFromPointer(
    event: PointerEvent<HTMLDivElement>,
  ): void {
    if (event.pointerType === 'touch') return

    const stage = stageRef.current
    if (!stage) return

    const rect = stage.getBoundingClientRect()
    if (!rect.width || !rect.height) return

    const nx = clamp((event.clientX - rect.left) / rect.width, 0, 1)
    const ny = clamp((event.clientY - rect.top) / rect.height, 0, 1)
    const dx = (nx - 0.5) * 2
    const dy = (ny - 0.5) * 2

    targetRef.current = {
      rx: -dy * 14,
      ry: dx * 16,
      tx: dx * 8,
      ty: dy * 6 - 8,
      scale: 1.035,
      gx: nx * 100,
      gy: ny * 100,
      px: dx,
      py: dy,
      glareOpacity: 1,
      active: true,
    }

    startSpringLoop()
  }

  function handlePointerLeave(): void {
    targetRef.current = { ...REST_STATE }
    startSpringLoop()
  }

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

  return (
    <article className={styles.wrapper}>
      <div
        ref={stageRef}
        data-bank-card-stage={bank.value}
        className={styles.cardStage}
        onPointerEnter={updateTargetFromPointer}
        onPointerMove={updateTargetFromPointer}
        onPointerLeave={handlePointerLeave}
      >
        <div
          ref={cardRef}
          data-bank-card={bank.value}
          className={[
            styles.card,
            shouldShowDetailsAction
              ? styles.cardInteractive
              : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={cardStyle}
          onClick={
            shouldShowDetailsAction
              ? handleViewDetails
              : undefined
          }
        >
          <div
            className={styles.cardSurface}
            aria-hidden="true"
          >
            <div className={styles.glare} />
            <div className={styles.glow} />
          </div>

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
                data-card-remove="true"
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
              <div
                className={styles.decorativeCircles}
                aria-hidden="true"
              >
                <span />
                <span />
              </div>

              <span>Titular</span>

              <strong>{holderName}</strong>
            </div>
          </footer>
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
