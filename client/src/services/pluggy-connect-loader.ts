declare global {
  interface Window {
    PluggyConnect?: new (options: {
      connectToken: string
      includeSandbox?: boolean
      onSuccess: (itemData: {
        item: { id: string }
      }) => void
      onError?: (error: { message?: string }) => void
      onClose?: () => void
    }) => {
      init: () => Promise<void> | void
    }
  }
}

const PLUGGY_CDN_URL =
  'https://cdn.pluggy.ai/pluggy-connect/v2.8.2/pluggy-connect.js'

let scriptPromise: Promise<void> | null = null

function ensurePluggyConnectScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.PluggyConnect) {
    return Promise.resolve()
  }

  if (scriptPromise) {
    return scriptPromise
  }

  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = PLUGGY_CDN_URL
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      scriptPromise = null
      reject(
        new Error(
          'Não foi possível carregar o widget oficial do Pluggy Connect.',
        ),
      )
    }
    document.head.appendChild(script)
  })

  return scriptPromise
}

export async function openPluggyConnectWidget(
  connectToken: string,
): Promise<string | null> {
  await ensurePluggyConnectScript()

  const PluggyConnectCtor = window.PluggyConnect
  if (!PluggyConnectCtor) {
    throw new Error('PluggyConnect indisponível no navegador.')
  }

  return new Promise<string | null>((resolve, reject) => {
    let settled = false

    const instance = new PluggyConnectCtor({
      connectToken,
      includeSandbox: true,
      onSuccess: (itemData) => {
        if (!settled) {
          settled = true
          resolve(itemData.item.id)
        }
      },
      onError: (err) => {
        if (!settled) {
          settled = true
          reject(
            new Error(
              err?.message ??
                'Erro durante autorização Open Finance.',
            ),
          )
        }
      },
      onClose: () => {
        if (!settled) {
          settled = true
          resolve(null)
        }
      },
    })

    void instance.init()
  })
}
