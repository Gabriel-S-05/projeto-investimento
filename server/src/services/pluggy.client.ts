import { randomUUID } from 'node:crypto'

import {
  getBankByCode,
  resolveBankFromConnectorName,
} from '../data/banks-catalog.js'
import {
  env,
  isPluggyConfigured,
} from '../env/index.js'

export interface NormalizedBankAccount {
  externalId: string
  accountType:
    | 'checking'
    | 'savings'
    | 'payment'
    | 'investment'
    | 'salary'
    | 'other'
  nickname: string
  currencyCode: string
  currentBalanceInCents: number
  referenceDate: string
}

export interface NormalizedCreditCard {
  externalId: string
  nickname: string
  cardType: 'credit' | 'debit' | 'multiple'
  category:
    | 'standard'
    | 'gold'
    | 'platinum'
    | 'black'
    | 'infinite'
    | 'nanquim'
    | 'other'
  kind: 'physical' | 'virtual' | 'additional'
  totalLimitInCents: number | null
  usedLimitInCents: number | null
  currentInvoiceInCents: number | null
  closingDay: number | null
  dueDay: number | null
}

export interface NormalizedTransaction {
  externalId: string
  accountExternalId?: string
  cardExternalId?: string
  direction: 'INCOME' | 'EXPENSE'
  description: string
  category: string
  amountInCents: number
  occurredOn: string
  installmentNumber: number | null
  totalInstallments: number | null
}

export interface NormalizedInvestment {
  externalId: string
  name: string
  rawType: string | null
  subtype: string | null
  issuer: string | null
  rateDescription: string | null
  code: string | null
  category:
    | 'treasury'
    | 'cdb'
    | 'lci-lca'
    | 'savings'
    | 'fixed-income'
    | 'fund'
    | 'stock'
    | 'etf'
    | 'real-estate-fund'
    | 'pension'
    | 'crypto'
    | 'foreign-investment'
    | 'other'
  liquidity:
    | 'immediate'
    | 'daily'
    | 'at-maturity'
    | 'variable'
    | 'not-informed'
  status: 'active' | 'redeemed' | 'matured' | 'cancelled'
  investedAmountInCents: number
  currentAmountInCents: number
  applicationDate: string
  referenceDate: string
  maturityDate: string | null
  notes: string | null
}

export interface NormalizedReservedBalance {
  externalId: string
  name: string
  currencyCode: string
  amountInCents: number
  rateDescription: string | null
}

export interface OpenFinanceSnapshot {
  provider: 'PLUGGY' | 'PLUGGY_SIMULATOR'
  itemId: string
  connectorId: number | null
  bankCode: string
  bankName: string
  status: string
  accounts: NormalizedBankAccount[]
  reservedBalances: NormalizedReservedBalance[]
  creditCards: NormalizedCreditCard[]
  transactions: NormalizedTransaction[]
  investments: NormalizedInvestment[]
}

interface PluggyApiKeyCache {
  apiKey: string
  expiresAtMs: number
}

let cachedApiKey: PluggyApiKeyCache | null = null

async function getPluggyApiKey(): Promise<string> {
  const now = Date.now()

  if (cachedApiKey && cachedApiKey.expiresAtMs > now) {
    return cachedApiKey.apiKey
  }

  const response = await fetch(`${env.PLUGGY_API_URL}/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clientId: env.PLUGGY_CLIENT_ID,
      clientSecret: env.PLUGGY_CLIENT_SECRET,
    }),
  })

  if (!response.ok) {
    const body = await response.text()
    throw new Error(
      `Falha ao autenticar na Pluggy (${response.status}): ${body}`,
    )
  }

  const data = (await response.json()) as { apiKey: string }

  cachedApiKey = {
    apiKey: data.apiKey,
    expiresAtMs: now + 90 * 60 * 1000, // 90 minutes
  }

  return data.apiKey
}

async function pluggyRequest<T>(
  endpoint: string,
  init?: RequestInit,
): Promise<T> {
  const apiKey = await getPluggyApiKey()

  const response = await fetch(
    `${env.PLUGGY_API_URL}${endpoint}`,
    {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-API-KEY': apiKey,
        ...(init?.headers ?? {}),
      },
    },
  )

  if (!response.ok) {
    const body = await response.text()
    throw new Error(
      `Erro na API Pluggy ${endpoint} (${response.status}): ${body}`,
    )
  }

  return (await response.json()) as T
}

export async function createOpenFinanceConnectToken(params: {
  clientUserId: string
  itemId?: string
}): Promise<{
  accessToken: string
  mode: 'PLUGGY_LIVE' | 'LOCAL_SIMULATOR'
}> {
  if (!isPluggyConfigured()) {
    return {
      accessToken: `sim_connect_${randomUUID()}`,
      mode: 'LOCAL_SIMULATOR',
    }
  }

  const payload: Record<string, unknown> = {
    options: {
      clientUserId: params.clientUserId,
    },
  }

  if (params.itemId) {
    payload.itemId = params.itemId
  }

  const result = await pluggyRequest<{
    accessToken: string
  }>('/connect_token', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

  return {
    accessToken: result.accessToken,
    mode: 'PLUGGY_LIVE',
  }
}

export async function deletePluggyItemIfApplicable(
  _itemId: string | null,
  _provider: string,
): Promise<void> {
  // Segurança para Pluggy Passport: nunca enviamos DELETE /items/{id} para a Pluggy
  // ao desconectar localmente no Finance App, preservando a carteira do usuário no Pluggy Passport.
}

interface PluggyItemResponse {
  id: string
  status: string
  connector?: {
    id: number
    name: string
  }
}

interface PluggyReservedBalanceItem {
  name?: string | null
  identification?: string | null
  availableAmounts?: Array<{
    amount?: number | null
    currencyCode?: string | null
    remuneration?: {
      indexer?: string | null
      postFixedIndexerPercentage?: number | null
    } | null
  }> | null
}

interface PluggyAccountResponse {
  id: string
  type: 'BANK' | 'CREDIT'
  subtype: string
  name: string
  marketingName?: string | null
  balance: number
  currencyCode: string
  bankData?: {
    automaticallyInvestedBalance?: number | null
    hasReservedBalance?: boolean | null
    reservedBalances?: PluggyReservedBalanceItem[] | null
  } | null
  creditData?: {
    level?: string | null
    balanceCloseDate?: string | null
    balanceDueDate?: string | null
    availableCreditLimit?: number | null
    creditLimit?: number | null
  } | null
}

interface PluggyTransactionResponse {
  id: string
  description: string
  amount: number
  date: string
  type: 'DEBIT' | 'CREDIT'
  category?: string | null
  creditCardMetadata?: {
    installmentNumber?: number | null
    totalInstallments?: number | null
  } | null
}

interface PluggyInvestmentResponse {
  id: string
  name: string
  type: string
  subtype?: string | null
  code?: string | null
  isin?: string | null
  issuer?: string | null
  rate?: number | null
  rateType?: string | null
  fixedAnnualRate?: number | null
  annualRate?: number | null
  balance: number
  amountOriginal?: number | null
  purchaseDate?: string | null
  issueDate?: string | null
  date?: string | null
  dueDate?: string | null
  status?: string | null
}

function formatInvestmentRate(
  inv: PluggyInvestmentResponse,
): string | null {
  if (inv.rate && inv.rate > 0 && inv.rateType) {
    const formatted = Number(inv.rate.toFixed(2)).toLocaleString(
      'pt-BR',
    )
    return `${formatted}% ${inv.rateType}`
  }

  if (inv.fixedAnnualRate && inv.fixedAnnualRate > 0) {
    const formatted = Number(
      inv.fixedAnnualRate.toFixed(2),
    ).toLocaleString('pt-BR')
    return `${formatted}% a.a.`
  }

  if (inv.annualRate && inv.annualRate > 0) {
    const formatted = Number(
      inv.annualRate.toFixed(2),
    ).toLocaleString('pt-BR')
    return `${formatted}% a.a.`
  }

  return null
}

function toCents(value: number | null | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 0
  }

  return Math.round(value * 100)
}

function toIsoDateOnly(
  dateInput: string | Date | null | undefined,
): string {
  if (!dateInput) {
    return new Date().toISOString().slice(0, 10)
  }

  const parsed =
    dateInput instanceof Date
      ? dateInput
      : new Date(dateInput)

  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10)
  }

  return parsed.toISOString().slice(0, 10)
}

function extractDayOfMonth(
  dateInput: string | null | undefined,
): number | null {
  if (!dateInput) {
    return null
  }

  const parsed = new Date(dateInput)
  if (Number.isNaN(parsed.getTime())) {
    return null
  }

  return parsed.getUTCDate()
}

function mapCardCategory(
  level: string | null | undefined,
): NormalizedCreditCard['category'] {
  const normalized = (level ?? '').toLowerCase()

  if (normalized.includes('black')) return 'black'
  if (normalized.includes('infinite')) return 'infinite'
  if (normalized.includes('platinum')) return 'platinum'
  if (normalized.includes('gold')) return 'gold'
  if (normalized.includes('nanquim')) return 'nanquim'
  if (normalized.includes('standard')) return 'standard'

  return 'standard'
}

function mapInvestmentCategory(
  type: string,
  subtype?: string | null,
  name?: string,
): NormalizedInvestment['category'] {
  const combined =
    `${type} ${subtype ?? ''} ${name ?? ''}`.toLowerCase()

  if (combined.includes('tesouro') || combined.includes('treasury')) {
    return 'treasury'
  }
  if (combined.includes('cdb')) {
    return 'cdb'
  }
  if (combined.includes('lci') || combined.includes('lca')) {
    return 'lci-lca'
  }
  if (combined.includes('poupanca') || combined.includes('savings')) {
    return 'savings'
  }
  if (
    combined.includes('real_estate') ||
    combined.includes('fii') ||
    combined.includes('imobili')
  ) {
    return 'real-estate-fund'
  }
  if (combined.includes('etf')) {
    return 'etf'
  }
  if (combined.includes('equity') || combined.includes('stock') || combined.includes('acao')) {
    return 'stock'
  }
  if (combined.includes('mutual_fund') || combined.includes('fund')) {
    return 'fund'
  }
  if (combined.includes('pension') || combined.includes('previdencia')) {
    return 'pension'
  }
  if (combined.includes('fixed_income')) {
    return 'fixed-income'
  }

  return 'other'
}

export async function fetchRealPluggySnapshot(
  itemId: string,
  preferredBankCode?: string,
): Promise<OpenFinanceSnapshot> {
  const [item, accountsResponse, investmentsResponse] =
    await Promise.all([
      pluggyRequest<PluggyItemResponse>(
        `/items/${encodeURIComponent(itemId)}`,
      ),
      pluggyRequest<{
        results: PluggyAccountResponse[]
      }>(`/accounts?itemId=${encodeURIComponent(itemId)}`),
      pluggyRequest<{
        results: PluggyInvestmentResponse[]
      }>(
        `/investments?itemId=${encodeURIComponent(itemId)}`,
      ).catch(() => ({ results: [] })),
    ])

  const connectorName = item.connector?.name ?? ''
  const institutionHints = [
    connectorName,
    ...accountsResponse.results.map(
      (a) => `${a.name ?? ''} ${a.marketingName ?? ''}`,
    ),
  ].join(' ')

  const resolvedBank = resolveBankFromConnectorName(
    institutionHints,
    preferredBankCode,
  )

  const accounts: NormalizedBankAccount[] = []
  const reservedBalances: NormalizedReservedBalance[] = []
  const creditCards: NormalizedCreditCard[] = []
  const transactions: NormalizedTransaction[] = []

  const today = toIsoDateOnly(new Date())

  for (const acc of accountsResponse.results) {
    const cleanAccName = (acc.name || '').trim()

    if (
      acc.type === 'BANK' &&
      acc.bankData?.reservedBalances &&
      Array.isArray(acc.bankData.reservedBalances)
    ) {
      for (const [idx, rb] of acc.bankData.reservedBalances.entries()) {
        const firstAmount = rb.availableAmounts?.[0]
        const amountVal = firstAmount?.amount ?? 0
        const indexer = firstAmount?.remuneration?.indexer
        const pctMultiplier =
          firstAmount?.remuneration
            ?.postFixedIndexerPercentage

        let rateDesc: string | null = null
        if (indexer && pctMultiplier && pctMultiplier > 0) {
          const pct = Math.round(pctMultiplier * 100)
          rateDesc = `${pct}% do ${indexer}`
        }

        reservedBalances.push({
          externalId:
            rb.identification ||
            `${acc.id}_rb_${idx}`,
          name: (rb.name || 'Saldo reservado').trim(),
          currencyCode:
            firstAmount?.currencyCode ||
            acc.currencyCode ||
            'BRL',
          amountInCents: toCents(amountVal),
          rateDescription: rateDesc,
        })
      }
    }

    if (acc.type === 'CREDIT') {
      const totalLimit =
        acc.creditData?.creditLimit != null
          ? toCents(acc.creditData.creditLimit)
          : null
      const availableLimit =
        acc.creditData?.availableCreditLimit != null
          ? toCents(acc.creditData.availableCreditLimit)
          : null
      const invoiceCents = Math.abs(toCents(acc.balance))
      const usedLimit =
        totalLimit != null && availableLimit != null
          ? Math.max(0, totalLimit - availableLimit)
          : invoiceCents

      const cardTitle =
        cleanAccName &&
        cleanAccName.toLowerCase() !==
          resolvedBank.name.toLowerCase()
          ? `Cartão ${cleanAccName} (${resolvedBank.shortName})`
          : `Cartão ${resolvedBank.name}`

      creditCards.push({
        externalId: acc.id,
        nickname: cardTitle,
        cardType: 'credit',
        category: mapCardCategory(
          acc.creditData?.level ?? cleanAccName,
        ),
        kind: 'physical',
        totalLimitInCents: totalLimit,
        usedLimitInCents: usedLimit,
        currentInvoiceInCents: invoiceCents,
        closingDay: extractDayOfMonth(
          acc.creditData?.balanceCloseDate,
        ),
        dueDay: extractDayOfMonth(
          acc.creditData?.balanceDueDate,
        ),
      })
    } else {
      const subtype = (acc.subtype ?? '').toLowerCase()
      const accountType: NormalizedBankAccount['accountType'] =
        subtype.includes('savings')
          ? 'savings'
          : subtype.includes('payment')
            ? 'payment'
            : 'checking'

      const labelSuffix =
        accountType === 'savings'
          ? 'Poupança'
          : 'Conta Principal'

      accounts.push({
        externalId: acc.id,
        accountType,
        nickname: `${labelSuffix} ${resolvedBank.shortName}`,
        currencyCode: acc.currencyCode || 'BRL',
        currentBalanceInCents: toCents(acc.balance),
        referenceDate: today,
      })
    }

    const txResponse = await pluggyRequest<{
      results: PluggyTransactionResponse[]
    }>(
      `/v2/transactions?accountId=${encodeURIComponent(acc.id)}`,
    ).catch(() => ({ results: [] }))

    // Mantemos as 80 transações mais recentes por conta para sincronização rápida
    const recentResults = txResponse.results.slice(0, 80)

    for (const tx of recentResults) {
      const isCreditAccount = acc.type === 'CREDIT'
      const isExpense = isCreditAccount
        ? tx.type === 'DEBIT' || tx.amount > 0
        : tx.type === 'DEBIT' || tx.amount < 0

      transactions.push({
        externalId: tx.id,
        accountExternalId:
          acc.type === 'BANK' ? acc.id : undefined,
        cardExternalId:
          acc.type === 'CREDIT' ? acc.id : undefined,
        direction: isExpense ? 'EXPENSE' : 'INCOME',
        description: (
          tx.description || 'Movimentação'
        ).trim(),
        category: tx.category || 'other',
        amountInCents: Math.abs(toCents(tx.amount)),
        occurredOn: toIsoDateOnly(tx.date),
        installmentNumber:
          tx.creditCardMetadata?.installmentNumber ?? null,
        totalInstallments:
          tx.creditCardMetadata?.totalInstallments ?? null,
      })
    }
  }

  const investments: NormalizedInvestment[] =
    investmentsResponse.results.map((inv) => {
      const currentCents = toCents(inv.balance)
      const investedCents =
        inv.amountOriginal != null && inv.amountOriginal > 0
          ? toCents(inv.amountOriginal)
          : currentCents

      return {
        externalId: inv.id,
        name: inv.name,
        rawType: inv.type || null,
        subtype: inv.subtype || null,
        issuer: inv.issuer || null,
        rateDescription: formatInvestmentRate(inv),
        code: inv.code || inv.isin || null,
        category: mapInvestmentCategory(
          inv.type,
          inv.subtype,
          inv.name,
        ),
        liquidity: inv.dueDate ? 'at-maturity' : 'daily',
        status:
          inv.status === 'TOTAL_WITHDRAWAL'
            ? 'redeemed'
            : 'active',
        investedAmountInCents: investedCents,
        currentAmountInCents: currentCents,
        applicationDate: toIsoDateOnly(
          inv.purchaseDate ?? inv.issueDate ?? inv.date,
        ),
        referenceDate: toIsoDateOnly(inv.date ?? today),
        maturityDate: inv.dueDate
          ? toIsoDateOnly(inv.dueDate)
          : null,
        notes: 'Sincronizado via Open Finance (Pluggy)',
      }
    })

  return {
    provider: 'PLUGGY',
    itemId: item.id,
    connectorId: item.connector?.id ?? null,
    bankCode: resolvedBank.code,
    bankName: resolvedBank.name,
    status: item.status || 'CONNECTED',
    accounts,
    reservedBalances,
    creditCards,
    transactions,
    investments,
  }
}

export function generateSimulatedSnapshot(
  bankCode: string,
  existingItemId?: string | null,
): OpenFinanceSnapshot {
  const bank =
    getBankByCode(bankCode) ?? {
      code: bankCode.toLowerCase(),
      name: bankCode,
      shortName: bankCode,
      keywords: [],
    }

  const seed = [...bank.code].reduce(
    (acc, ch) => acc + ch.charCodeAt(0),
    0,
  )

  const itemId =
    existingItemId ?? `sim_item_${bank.code}_${randomUUID().slice(0, 8)}`
  const accountExtId = `sim_acc_${itemId}`
  const cardExtId = `sim_card_${itemId}`

  const today = new Date()
  const todayIso = toIsoDateOnly(today)

  const daysAgo = (days: number): string => {
    const d = new Date(today)
    d.setUTCDate(d.getUTCDate() - days)
    return toIsoDateOnly(d)
  }

  const monthsAhead = (months: number): string => {
    const d = new Date(today)
    d.setUTCMonth(d.getUTCMonth() + months)
    return toIsoDateOnly(d)
  }

  const checkingBalanceCents =
    185_000 + (seed % 17) * 42_500 // R$ 1.850 a R$ 9.075
  const totalLimitCents =
    500_000 + (seed % 11) * 150_000 // R$ 5.000 a R$ 20.000
  const invoiceCents = 84_900 + (seed % 7) * 23_500
  const installmentCents = 24_990 // R$ 249,90 / mês em 10x
  const usedLimitCents =
    invoiceCents + installmentCents * 7

  const salaryCents = 480_000 + (seed % 5) * 65_000

  return {
    provider: 'PLUGGY_SIMULATOR',
    itemId,
    connectorId: 200 + (seed % 50),
    bankCode: bank.code,
    bankName: bank.name,
    status: 'CONNECTED',
    accounts: [
      {
        externalId: accountExtId,
        accountType: 'checking',
        nickname: `Conta Principal ${bank.shortName}`,
        currencyCode: 'BRL',
        currentBalanceInCents: checkingBalanceCents,
        referenceDate: todayIso,
      },
    ],
    reservedBalances: [],
    creditCards: [
      {
        externalId: cardExtId,
        nickname: `Cartão ${bank.name}`,
        cardType: 'multiple',
        category:
          seed % 2 === 0 ? 'platinum' : 'black',
        kind: 'physical',
        totalLimitInCents: totalLimitCents,
        usedLimitInCents: Math.min(
          totalLimitCents,
          usedLimitCents,
        ),
        currentInvoiceInCents: invoiceCents,
        closingDay: 5 + (seed % 15),
        dueDay: 12 + (seed % 15),
      },
    ],
    transactions: [
      {
        externalId: `sim_tx_sal_${itemId}`,
        accountExternalId: accountExtId,
        direction: 'INCOME',
        description: `Recebimento Salário / TED (${bank.shortName})`,
        category: 'salary',
        amountInCents: salaryCents,
        occurredOn: daysAgo(12),
        installmentNumber: null,
        totalInstallments: null,
      },
      {
        externalId: `sim_tx_mkt_${itemId}`,
        accountExternalId: accountExtId,
        direction: 'EXPENSE',
        description: 'Supermercado & Feira Mensal',
        category: 'groceries',
        amountInCents: 64_280,
        occurredOn: daysAgo(7),
        installmentNumber: null,
        totalInstallments: null,
      },
      {
        externalId: `sim_tx_pix_${itemId}`,
        accountExternalId: accountExtId,
        direction: 'EXPENSE',
        description: 'Pix Energia & Internet',
        category: 'services',
        amountInCents: 28_450,
        occurredOn: daysAgo(4),
        installmentNumber: null,
        totalInstallments: null,
      },
      {
        externalId: `sim_tx_inst1_${itemId}`,
        cardExternalId: cardExtId,
        direction: 'EXPENSE',
        description: 'Notebook / Equipamento Setup 3/10',
        category: 'electronics',
        amountInCents: installmentCents,
        occurredOn: daysAgo(9),
        installmentNumber: 3,
        totalInstallments: 10,
      },
      {
        externalId: `sim_tx_sub_${itemId}`,
        cardExternalId: cardExtId,
        direction: 'EXPENSE',
        description: 'Assinaturas Streaming & Cloud',
        category: 'subscriptions',
        amountInCents: 8_990,
        occurredOn: daysAgo(2),
        installmentNumber: null,
        totalInstallments: null,
      },
    ],
    investments: [
      {
        externalId: `sim_inv_cdb_${itemId}`,
        name: `CDB Liquidez Diária 102% CDI - ${bank.shortName}`,
        rawType: 'FIXED_INCOME',
        subtype: 'CDB',
        issuer: bank.name,
        rateDescription: '102% CDI',
        code: null,
        category: 'cdb',
        liquidity: 'daily',
        status: 'active',
        investedAmountInCents: 350_000 + (seed % 6) * 50_000,
        currentAmountInCents: 378_400 + (seed % 6) * 54_200,
        applicationDate: daysAgo(180),
        referenceDate: todayIso,
        maturityDate: monthsAhead(18),
        notes:
          'Sincronizado via Open Finance (Modo Simulador Dev)',
      },
    ],
  }
}
