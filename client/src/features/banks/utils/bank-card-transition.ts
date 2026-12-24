interface BankCardTransitionOptions {
  bankCode: string
  updateRoute: () => void
  duration?: number
}

function findBankCard(
  bankCode: string,
  excludedCard?: HTMLElement,
): HTMLElement | null {
  const cards =
    document.querySelectorAll<HTMLElement>(
      '[data-bank-card]',
    )

  for (const card of cards) {
    if (excludedCard && card === excludedCard) {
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

export function navigateWithBankCardTransition({
  bankCode,
  updateRoute,
  duration = 620,
}: BankCardTransitionOptions): void {
  const reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches

  if (reducedMotion) {
    updateRoute()
    return
  }

  const sourceCard = findBankCard(bankCode)

  if (!sourceCard) {
    updateRoute()
    return
  }

  const sourceRect = sourceCard.getBoundingClientRect()
  const clone = sourceCard.cloneNode(
    true,
  ) as HTMLElement

  clone.removeAttribute('data-bank-card')
  clone.querySelectorAll('[tabindex]').forEach((element) => {
    element.setAttribute('tabindex', '-1')
  })
  clone.querySelectorAll('button, a').forEach((element) => {
    element.setAttribute('disabled', 'true')
  })

  clone.style.position = 'fixed'
  clone.style.left = `${sourceRect.left}px`
  clone.style.top = `${sourceRect.top}px`
  clone.style.width = `${sourceRect.width}px`
  clone.style.height = `${sourceRect.height}px`
  clone.style.margin = '0'
  clone.style.zIndex = '2147483000'
  clone.style.pointerEvents = 'none'
  clone.style.transform = 'translateZ(0)'
  clone.style.transformOrigin = 'top left'
  clone.style.willChange = 'transform'

  document.body.appendChild(clone)
  sourceCard.style.visibility = 'hidden'

  let routeUpdated = false
  let destinationHidden: HTMLElement | null = null

  const finishTransition = (): void => {
    if (routeUpdated) return

    const destinationCard = findBankCard(
      bankCode,
      sourceCard,
    )

    if (!destinationCard) {
      window.requestAnimationFrame(finishTransition)
      return
    }

    routeUpdated = true
    destinationHidden = destinationCard
    destinationCard.style.visibility = 'hidden'

    const destinationRect =
      destinationCard.getBoundingClientRect()
    const scaleX =
      destinationRect.width / sourceRect.width
    const scaleY =
      destinationRect.height / sourceRect.height
    const translateX =
      destinationRect.left - sourceRect.left
    const translateY =
      destinationRect.top - sourceRect.top

    const animation =
      typeof clone.animate === 'function'
        ? clone.animate(
            [
              {
                transform:
                  'translate(0px, 0px) scale(1, 1) ' +
                  'perspective(1100px)',
                opacity: 1,
                filter: 'saturate(1)',
              },
              {
                transform:
                  `translate(${translateX}px, ${translateY}px) ` +
                  `scale(${scaleX}, ${scaleY}) perspective(1100px)`,
                opacity: 1,
                filter: 'saturate(1.08)',
              },
            ],
            {
              duration,
              easing:
                'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'forwards',
            },
          )
        : null

    const finish = (): void => {
      clone.remove()

      if (destinationHidden) {
        destinationHidden.style.visibility = ''
      }

      if (sourceCard.isConnected) {
        sourceCard.style.visibility = ''
      }
    }

    if (animation) {
      animation.addEventListener(
        'finish',
        finish,
        { once: true },
      )
      animation.addEventListener(
        'cancel',
        finish,
        { once: true },
      )
    } else {
      window.setTimeout(finish, duration)
    }
  }

  updateRoute()
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(finishTransition)
  })
}
