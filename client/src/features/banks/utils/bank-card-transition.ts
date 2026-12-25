interface BankCardTransitionOptions {
  bankCode: string
  updateRoute: () => void
  duration?: number
}

const EXPAND_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)'
const CONTRACT_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const MAX_WAIT_FRAMES = 240

let isTransitionRunning = false

function findBankCard(
  bankCode: string,
  excludedCard?: HTMLElement,
): HTMLElement | null {
  const cards = document.querySelectorAll<HTMLElement>(
    '[data-bank-card]',
  )

  for (let index = 0; index < cards.length; index += 1) {
    const card = cards.item(index)

    if (!card || card === excludedCard) {
      continue
    }

    if (
      card.dataset.bankCard?.toLowerCase() ===
      bankCode.toLowerCase()
    ) {
      return card
    }
  }

  return null
}

function waitForDestinationCard(
  bankCode: string,
  excludedCard: HTMLElement,
): Promise<HTMLElement | null> {
  return new Promise((resolve) => {
    let frames = 0

    const search = (): void => {
      const destination = findBankCard(
        bankCode,
        excludedCard,
      )

      if (destination) {
        resolve(destination)
        return
      }

      if (frames >= MAX_WAIT_FRAMES) {
        resolve(null)
        return
      }

      frames += 1
      window.requestAnimationFrame(search)
    }

    search()
  })
}

function waitForFrames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const next = (remaining: number): void => {
      if (remaining <= 0) {
        resolve()
        return
      }

      window.requestAnimationFrame(() => {
        next(remaining - 1)
      })
    }

    next(count)
  })
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

function createBackdrop(): HTMLElement {
  const backdrop = document.createElement('div')
  backdrop.setAttribute('aria-hidden', 'true')
  backdrop.style.position = 'fixed'
  backdrop.style.inset = '0'
  backdrop.style.zIndex = '2147482999'
  backdrop.style.pointerEvents = 'none'
  backdrop.style.background = 'rgba(15, 23, 42, 0.32)'
  backdrop.style.backdropFilter = 'blur(6px)'
  backdrop.style.opacity = '0'
  document.body.appendChild(backdrop)
  return backdrop
}

function createTransitionClone(
  sourceCard: HTMLElement,
  sourceRect: DOMRect,
): HTMLElement {
  const clone = sourceCard.cloneNode(true) as HTMLElement
  const computedStyle = window.getComputedStyle(sourceCard)

  clone.removeAttribute('data-bank-card')
  clone.dataset.transitionClone = 'true'
  clone.setAttribute('aria-hidden', 'true')
  clone.setAttribute('inert', '')

  clone
    .querySelectorAll('[data-card-remove]')
    .forEach((element) => {
      element.remove()
    })

  clone
    .querySelectorAll<HTMLElement>('[tabindex]')
    .forEach((element) => {
      element.setAttribute('tabindex', '-1')
    })

  clone
    .querySelectorAll<HTMLButtonElement>('button')
    .forEach((button) => {
      button.disabled = true
    })

  clone.style.position = 'fixed'
  clone.style.left = `${sourceRect.left}px`
  clone.style.top = `${sourceRect.top}px`
  clone.style.width = `${sourceRect.width}px`
  clone.style.height = `${sourceRect.height}px`
  clone.style.margin = '0'
  clone.style.zIndex = '2147483000'
  clone.style.pointerEvents = 'none'
  clone.style.borderRadius = computedStyle.borderRadius
  clone.style.boxShadow = computedStyle.boxShadow
  clone.style.transformOrigin = 'center center'
  clone.style.transition = 'none'
  clone.style.willChange =
    'left, top, width, height, padding, border-radius, transform, box-shadow'

  clone.style.setProperty('--rx', '0deg')
  clone.style.setProperty('--ry', '0deg')
  clone.style.setProperty('--tx', '0px')
  clone.style.setProperty('--ty', '0px')
  clone.style.setProperty('--card-scale', '1')
  clone.style.setProperty('--px', '0')
  clone.style.setProperty('--py', '0')
  clone.style.setProperty('--glare-opacity', '0.35')
  clone.style.setProperty('--glare-x', '32%')
  clone.style.setProperty('--glare-y', '22%')

  document.body.appendChild(clone)
  return clone
}

/**
 * Coreografia em 3 estágios:
 * 1. O cartão selecionado expande da sua posição atual até ocupar 100% da tela.
 * 2. Com o cartão cobrindo a tela inteira, a rota é trocada e o scroll vai para o topo.
 * 3. O cartão contrai suavemente até encaixar na posição final ao lado do Resumo Financeiro.
 */
export function navigateWithBankCardTransition({
  bankCode,
  updateRoute,
}: BankCardTransitionOptions): void {
  if (isTransitionRunning) {
    return
  }

  const sourceCard = findBankCard(bankCode)

  if (!sourceCard || typeof sourceCard.animate !== 'function') {
    updateRoute()
    return
  }

  const sourceStage =
    sourceCard.closest<HTMLElement>('[data-bank-card-stage]') ??
    sourceCard
  const sourceRect = sourceStage.getBoundingClientRect()

  if (!sourceRect.width || !sourceRect.height) {
    updateRoute()
    return
  }

  isTransitionRunning = true

  const originalSourceVisibility = sourceCard.style.visibility
  const sourceComputed = window.getComputedStyle(sourceCard)
  const liveTransform =
    sourceComputed.transform !== 'none'
      ? sourceComputed.transform
      : 'perspective(850px) translate3d(0px, 0px, 0px) scale(1) rotateX(0deg) rotateY(0deg)'
  const srcRadius = sourceComputed.borderRadius || '22px'
  const srcPadY = parseFloat(sourceComputed.paddingTop) || 22
  const srcPadX = parseFloat(sourceComputed.paddingLeft) || 22
  const srcShadow = sourceComputed.boxShadow

  let backdrop: HTMLElement | null = null
  let clone: HTMLElement | null = null

  try {
    backdrop = createBackdrop()
    clone = createTransitionClone(sourceCard, sourceRect)
  } catch {
    backdrop?.remove()
    clone?.remove()
    isTransitionRunning = false
    updateRoute()
    return
  }

  let destinationCard: HTMLElement | null = null
  let originalDestinationVisibility = ''
  let routeUpdated = false

  sourceCard.style.visibility = 'hidden'
  document.body.classList.add('bank-card-transitioning')

  const runTransition = async (): Promise<void> => {
    try {
      // ==========================================
      // ESTÁGIO 1: EXPANSÃO PARA 100% DA TELA
      // ==========================================
      const vw = window.innerWidth
      const vh = window.innerHeight
      const fullPadY = Math.round(
        Math.min(110, Math.max(32, vh * 0.12)),
      )
      const fullPadX = Math.round(
        Math.min(140, Math.max(28, vw * 0.1)),
      )

      clone.dataset.transitionPhase = 'fullscreen'

      backdrop.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        {
          duration: 360,
          easing: 'ease-out',
          fill: 'forwards',
        },
      )

      const expansion = clone.animate(
        [
          {
            left: `${sourceRect.left}px`,
            top: `${sourceRect.top}px`,
            width: `${sourceRect.width}px`,
            height: `${sourceRect.height}px`,
            padding: `${srcPadY}px ${srcPadX}px`,
            borderRadius: srcRadius,
            boxShadow: srcShadow,
            transform: liveTransform,
          },
          {
            left: '0px',
            top: '0px',
            width: `${vw}px`,
            height: `${vh}px`,
            padding: `${fullPadY}px ${fullPadX}px`,
            borderRadius: '0px',
            boxShadow: '0 0 0 rgba(0, 0, 0, 0)',
            transform:
              'perspective(850px) translate3d(0px, 0px, 0px) scale(1) rotateX(0deg) rotateY(0deg)',
          },
        ],
        {
          duration: 500,
          easing: EXPAND_EASING,
          fill: 'forwards',
        },
      )

      await expansion.finished

      clone.style.left = '0px'
      clone.style.top = '0px'
      clone.style.width = `${vw}px`
      clone.style.height = `${vh}px`
      clone.style.padding = `${fullPadY}px ${fullPadX}px`
      clone.style.borderRadius = '0px'
      clone.style.boxShadow = '0 0 0 rgba(0, 0, 0, 0)'
      clone.style.transform =
        'perspective(850px) translate3d(0px, 0px, 0px) scale(1) rotateX(0deg) rotateY(0deg)'
      expansion.cancel()

      // ==========================================
      // ESTÁGIO 2: TROCA DE ROTA EM TELA CHEIA
      // ==========================================
      routeUpdated = true
      updateRoute()
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })

      destinationCard = await waitForDestinationCard(
        bankCode,
        sourceCard,
      )

      if (!destinationCard) {
        return
      }

      originalDestinationVisibility =
        destinationCard.style.visibility
      destinationCard.style.visibility = 'hidden'

      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
      await waitForFrames(3)
      await waitMs(110)

      // ==========================================
      // ESTÁGIO 3: CONTRAÇÃO ATÉ A POSIÇÃO FINAL
      // ==========================================
      const vw2 = window.innerWidth
      const vh2 = window.innerHeight
      const destStage =
        destinationCard.closest<HTMLElement>(
          '[data-bank-card-stage]',
        ) ?? destinationCard
      const destRect = destStage.getBoundingClientRect()

      if (!destRect.width || !destRect.height) {
        return
      }

      const destComputed =
        window.getComputedStyle(destinationCard)
      const dstRadius = destComputed.borderRadius || '22px'
      const dstPadY = parseFloat(destComputed.paddingTop) || 22
      const dstPadX = parseFloat(destComputed.paddingLeft) || 22
      const dstShadow = destComputed.boxShadow

      clone.dataset.transitionPhase = 'contracting'

      backdrop.animate(
        [{ opacity: 0.6 }, { opacity: 0 }],
        {
          duration: 420,
          easing: 'ease-out',
          fill: 'forwards',
        },
      )

      const contraction = clone.animate(
        [
          {
            left: '0px',
            top: '0px',
            width: `${vw2}px`,
            height: `${vh2}px`,
            padding: `${fullPadY}px ${fullPadX}px`,
            borderRadius: '0px',
            boxShadow: '0 32px 90px rgba(15, 23, 42, 0.28)',
            transform: 'translate3d(0, 0, 0)',
          },
          {
            left: `${destRect.left}px`,
            top: `${destRect.top}px`,
            width: `${destRect.width}px`,
            height: `${destRect.height}px`,
            padding: `${dstPadY}px ${dstPadX}px`,
            borderRadius: dstRadius,
            boxShadow: dstShadow,
            transform: 'translate3d(0, 0, 0)',
          },
        ],
        {
          duration: 580,
          easing: CONTRACT_EASING,
          fill: 'forwards',
        },
      )

      await contraction.finished
    } catch {
      if (!routeUpdated) {
        routeUpdated = true
        try {
          updateRoute()
        } catch {
          // Limpeza garantida no finally
        }
      }
    } finally {
      if (destinationCard) {
        destinationCard.style.visibility =
          originalDestinationVisibility
      }

      if (sourceCard.isConnected) {
        sourceCard.style.visibility = originalSourceVisibility
      }

      clone?.remove()
      backdrop?.remove()

      document.body.classList.remove('bank-card-transitioning')
      isTransitionRunning = false
    }
  }

  void runTransition()
}
