export interface BankCatalogEntry {
  code: string
  name: string
  shortName: string
  keywords: string[]
}

export const BANKS_CATALOG: BankCatalogEntry[] = [
  {
    code: 'nubank',
    name: 'Nubank',
    shortName: 'nu',
    keywords: ['nubank', 'nu pagamentos'],
  },
  {
    code: 'inter',
    name: 'Banco Inter',
    shortName: 'inter',
    keywords: ['inter'],
  },
  {
    code: 'mercado-pago',
    name: 'Mercado Pago',
    shortName: 'MP',
    keywords: ['mercado pago', 'mercadopago'],
  },
  {
    code: 'itau',
    name: 'Itaú Unibanco',
    shortName: 'Itaú',
    keywords: ['itau', 'itaú'],
  },
  {
    code: 'banco-do-brasil',
    name: 'Banco do Brasil',
    shortName: 'BB',
    keywords: ['banco do brasil', 'bb'],
  },
  {
    code: 'santander',
    name: 'Santander',
    shortName: 'Santander',
    keywords: ['santander'],
  },
  {
    code: 'bradesco',
    name: 'Bradesco',
    shortName: 'Bradesco',
    keywords: ['bradesco'],
  },
  {
    code: 'caixa',
    name: 'Caixa Econômica Federal',
    shortName: 'CAIXA',
    keywords: ['caixa'],
  },
  {
    code: 'c6-bank',
    name: 'C6 Bank',
    shortName: 'C6',
    keywords: ['c6'],
  },
  {
    code: 'picpay',
    name: 'PicPay',
    shortName: 'PicPay',
    keywords: ['picpay'],
  },
  {
    code: 'btg-pactual',
    name: 'BTG Pactual',
    shortName: 'BTG',
    keywords: ['btg'],
  },
  {
    code: 'sicoob',
    name: 'Sicoob',
    shortName: 'Sicoob',
    keywords: ['sicoob'],
  },
  {
    code: 'sicredi',
    name: 'Sicredi',
    shortName: 'Sicredi',
    keywords: ['sicredi'],
  },
  {
    code: 'safra',
    name: 'Banco Safra',
    shortName: 'Safra',
    keywords: ['safra'],
  },
  {
    code: 'banco-pan',
    name: 'Banco Pan',
    shortName: 'PAN',
    keywords: ['pan'],
  },
  {
    code: 'neon',
    name: 'Banco Neon',
    shortName: 'Neon',
    keywords: ['neon'],
  },
  {
    code: 'pagbank',
    name: 'PagBank',
    shortName: 'PagBank',
    keywords: ['pagbank', 'pagseguro'],
  },
  {
    code: 'original',
    name: 'Banco Original',
    shortName: 'Original',
    keywords: ['original'],
  },
  {
    code: 'xp',
    name: 'XP Investimentos',
    shortName: 'XP',
    keywords: ['xp'],
  },
  {
    code: 'outro',
    name: 'Outro banco',
    shortName: 'Banco',
    keywords: ['pluggy', 'sandbox', 'outro'],
  },
]

const catalogByCode = new Map(
  BANKS_CATALOG.map((entry) => [entry.code, entry]),
)

export function getBankByCode(
  code: string,
): BankCatalogEntry | undefined {
  return catalogByCode.get(code.trim().toLowerCase())
}

export function resolveBankFromConnectorName(
  connectorName: string,
  fallbackBankCode?: string,
): BankCatalogEntry {
  if (fallbackBankCode) {
    const explicit = getBankByCode(fallbackBankCode)
    if (explicit) {
      return explicit
    }
  }

  const normalized = connectorName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

  for (const bank of BANKS_CATALOG) {
    if (bank.code === 'outro') {
      continue
    }

    for (const keyword of bank.keywords) {
      const normalizedKeyword = keyword
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()

      if (normalized.includes(normalizedKeyword)) {
        return bank
      }
    }
  }

  return (
    catalogByCode.get('outro') ?? {
      code: 'outro',
      name: connectorName || 'Outro banco',
      shortName: 'Banco',
      keywords: [],
    }
  )
}
