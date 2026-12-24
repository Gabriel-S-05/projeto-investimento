import type { BankAccountDetails } from '../features/banks/types/bank-details'
import type {
  CreditCard,
  CreditCardFormValues,
} from '../features/cards/types/credit-card'
import type {
  IncomeFormValues,
  IncomeSource,
} from '../features/income/types/income'
import type {
  InstallmentFormValues,
  InstallmentPurchase,
} from '../features/installments/types/installment'
import type {
  Investment,
  InvestmentFormValues,
} from '../features/investments/types/investment'

export const MAX_CONNECTED_BANKS = 5

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ??
  'http://127.0.0.1:3333'

const SESSION_TOKEN_KEY = 'finance-app:session-token'
const LEGACY_BANKS_STORAGE_KEY = 'finance-app:selected-banks'

export function cleanupLegacyLocalStorage(): void {
  try {
    window.localStorage.removeItem(LEGACY_BANKS_STORAGE_KEY)
  } catch {
    // Ignore storage access errors
  }
}

export function getSessionToken(): string | null {
  try {
    return window.sessionStorage.getItem(SESSION_TOKEN_KEY)
  } catch {
    return null
  }
}

export function setSessionToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(
        SESSION_TOKEN_KEY,
        token,
      )
    } else {
      window.sessionStorage.removeItem(SESSION_TOKEN_KEY)
    }
  } catch {
    // Ignore storage errors
  }
}

export class ApiError extends Error {
  public readonly statusCode: number

  constructor(message: string, statusCode: number) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
  }
}

async function apiRequest<T>(
  endpoint: string,
  init?: RequestInit,
): Promise<T> {
  const token = getSessionToken()

  const headers: Record<string, string> = {
    ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...init,
    headers: {
      ...headers,
      ...((init?.headers as Record<string, string>) ?? {}),
    },
  })

  if (!response.ok) {
    let errorMessage = 'Não foi possível concluir a operação.'

    try {
      const payload = (await response.json()) as {
        message?: string
      }
      if (payload.message) {
        errorMessage = payload.message
      }
    } catch {
      // Fallback default message
    }

    throw new ApiError(errorMessage, response.status)
  }

  return (await response.json()) as T
}

export interface ApiUser {
  id: string
  username: string
  email: string
  profession?: string | null
  jobRole?: string | null
  monthlySalaryInCents?: number | null
  maxBankConnections: number
  connectedBanksCount?: number
  remainingBankSlots?: number
  createdAt: string
}

export interface ApiBankConnection {
  id: string
  bankCode: string
  bankName: string
  provider: string
  status: string
  pluggyItemId?: string | null
  lastSyncedAt: string | null
}

export interface AuthResponse {
  token: string
  user: ApiUser
  banks: ApiBankConnection[]
}

export interface OpenFinanceStatusResponse {
  pluggyConfigured: boolean
  mode: 'PLUGGY_LIVE' | 'LOCAL_SIMULATOR'
  passportAvailableBanks?: string[]
  maxBanks: number
  connectedCount: number
  remainingSlots: number
  connections: ApiBankConnection[]
}

export interface SyncedBankApiResult {
  connectionId: string
  bankCode: string
  bankName: string
  provider: string
  status: string
  pluggyItemId: string
  syncedCounts: {
    accounts: number
    creditCards: number
    transactions: number
    installments: number
    incomes: number
    investments: number
  }
  lastSyncedAt: string
}

export interface ApiTransactionItem {
  id: string
  bankId: string | null
  sourceType?: 'ACCOUNT' | 'CARD'
  direction: 'INCOME' | 'EXPENSE'
  description: string
  category: string
  amountInCents: number
  occurredOn: string
  installmentNumber: number | null
  totalInstallments: number | null
  origin: string
  notes: string | null
}

export interface CreateManualTransactionPayload {
  bankCode?: string
  direction: 'INCOME' | 'EXPENSE'
  description: string
  category: string
  amountInCents: number
  occurredOn: string
  notes?: string | null
}

export interface ApiReservedBalanceItem {
  id: string
  bankId: string
  name: string
  currencyCode: string
  amountInCents: number
  rateDescription: string | null
  updatedAt: string
}

export interface ApiFixedExpenseItem {
  id: string
  title: string
  category: string
  amountInCents: number
  dueDay: number | null
  status: 'active' | 'completed'
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface FixedExpensePayload {
  title: string
  category: string
  amountInCents: number
  dueDay?: number | null
  notes?: string | null
}

export interface FinanceOverviewResponse {
  banks: ApiBankConnection[]
  summary: {
    connectedBanksCount: number
    totalBalanceInCents: number
    totalReservedInCents?: number
    totalInvestedInCents: number
    totalInvestmentsCurrentInCents: number
    investmentsProfitLossInCents: number
    netWorthInCents: number
    totalCreditLimitInCents: number
    totalCreditUsedInCents: number
    totalCurrentInvoicesInCents: number
    totalIncomeTransactionsInCents: number
    totalExpenseTransactionsInCents: number
    activeInstallmentsMonthlyInCents: number
    activeFixedExpensesMonthlyInCents?: number
  }
  accounts: Array<
    BankAccountDetails & { id: string; origin: string }
  >
  reservedBalances?: ApiReservedBalanceItem[]
  cards: CreditCard[]
  incomes: IncomeSource[]
  installments: InstallmentPurchase[]
  investments: Investment[]
  fixedExpenses?: ApiFixedExpenseItem[]
  recentTransactions: ApiTransactionItem[]
}

export const authApi = {
  register(payload: {
    username: string
    email: string
    password: string
    profession?: string | null
    jobRole?: string | null
    monthlySalaryInCents?: number | null
    banks?: string[]
  }): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  updateProfile(payload: {
    profession: string | null
    jobRole: string | null
    monthlySalaryInCents: number | null
  }): Promise<{ user: ApiUser }> {
    return apiRequest<{ user: ApiUser }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  login(payload: {
    username: string
    password: string
  }): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  me(): Promise<{
    user: ApiUser
    banks: ApiBankConnection[]
  }> {
    return apiRequest('/auth/me')
  },
}

export const openFinanceApi = {
  getStatus(): Promise<OpenFinanceStatusResponse> {
    return apiRequest('/open-finance/status')
  },

  createConnectToken(payload?: {
    bankCode?: string
    itemId?: string
  }): Promise<{
    accessToken: string
    mode: 'PLUGGY_LIVE' | 'LOCAL_SIMULATOR'
  }> {
    return apiRequest('/open-finance/connect-token', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    })
  },

  connectBank(payload: {
    bankCode?: string
    pluggyItemId?: string
    simulate?: boolean
  }): Promise<SyncedBankApiResult> {
    return apiRequest('/open-finance/connections', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  syncBank(bankCode: string): Promise<SyncedBankApiResult> {
    return apiRequest(
      `/open-finance/connections/${encodeURIComponent(bankCode)}/sync`,
      { method: 'POST' },
    )
  },

  syncPassportBanks(): Promise<{
    syncedCount: number
    results: SyncedBankApiResult[]
  }> {
    return apiRequest('/open-finance/passport/sync', {
      method: 'POST',
    })
  },

  disconnectBank(
    bankCode: string,
  ): Promise<{ disconnected: boolean; bankCode: string }> {
    return apiRequest(
      `/open-finance/connections/${encodeURIComponent(bankCode)}`,
      { method: 'DELETE' },
    )
  },
}

export const financeApi = {
  getOverview(): Promise<FinanceOverviewResponse> {
    return apiRequest('/finance/overview')
  },

  upsertAccount(
    bankCode: string,
    payload: Omit<BankAccountDetails, 'bankId' | 'updatedAt'>,
  ): Promise<BankAccountDetails> {
    return apiRequest(
      `/finance/banks/${encodeURIComponent(bankCode)}/account`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    )
  },

  createIncome(
    bankCode: string,
    payload: IncomeFormValues,
  ): Promise<IncomeSource> {
    return apiRequest(
      `/finance/banks/${encodeURIComponent(bankCode)}/incomes`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    )
  },

  updateIncome(
    bankCode: string,
    incomeId: string,
    payload: IncomeFormValues,
  ): Promise<IncomeSource> {
    return apiRequest(
      `/finance/banks/${encodeURIComponent(bankCode)}/incomes/${encodeURIComponent(incomeId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    )
  },

  deleteIncome(
    bankCode: string,
    incomeId: string,
  ): Promise<{ deleted: boolean }> {
    return apiRequest(
      `/finance/banks/${encodeURIComponent(bankCode)}/incomes/${encodeURIComponent(incomeId)}`,
      { method: 'DELETE' },
    )
  },

  createCard(
    bankCode: string,
    payload: CreditCardFormValues,
  ): Promise<CreditCard> {
    return apiRequest(
      `/finance/banks/${encodeURIComponent(bankCode)}/cards`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    )
  },

  updateCard(
    bankCode: string,
    cardId: string,
    payload: CreditCardFormValues,
  ): Promise<CreditCard> {
    return apiRequest(
      `/finance/banks/${encodeURIComponent(bankCode)}/cards/${encodeURIComponent(cardId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    )
  },

  deleteCard(
    bankCode: string,
    cardId: string,
  ): Promise<{ deleted: boolean }> {
    return apiRequest(
      `/finance/banks/${encodeURIComponent(bankCode)}/cards/${encodeURIComponent(cardId)}`,
      { method: 'DELETE' },
    )
  },

  createInstallment(
    bankCode: string,
    payload: InstallmentFormValues,
  ): Promise<InstallmentPurchase> {
    return apiRequest(
      `/finance/banks/${encodeURIComponent(bankCode)}/installments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    )
  },

  advanceInstallment(
    bankCode: string,
    installmentId: string,
    currentInstallment: number,
  ): Promise<{ updated: boolean }> {
    return apiRequest(
      `/finance/banks/${encodeURIComponent(bankCode)}/installments/${encodeURIComponent(installmentId)}/progress`,
      {
        method: 'PATCH',
        body: JSON.stringify({ currentInstallment }),
      },
    )
  },

  createInvestment(
    bankCode: string,
    payload: InvestmentFormValues,
  ): Promise<Investment> {
    return apiRequest(
      `/finance/banks/${encodeURIComponent(bankCode)}/investments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    )
  },

  createTransaction(
    payload: CreateManualTransactionPayload,
  ): Promise<ApiTransactionItem> {
    return apiRequest('/finance/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  deleteTransaction(
    transactionId: string,
  ): Promise<{ deleted: boolean }> {
    return apiRequest(
      `/finance/transactions/${encodeURIComponent(transactionId)}`,
      { method: 'DELETE' },
    )
  },

  createFixedExpense(
    payload: FixedExpensePayload,
  ): Promise<ApiFixedExpenseItem> {
    return apiRequest('/finance/fixed-expenses', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  updateFixedExpense(
    id: string,
    payload: FixedExpensePayload,
  ): Promise<ApiFixedExpenseItem> {
    return apiRequest(
      `/finance/fixed-expenses/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    )
  },

  setFixedExpenseStatus(
    id: string,
    status: 'active' | 'completed',
  ): Promise<{ id: string; status: 'active' | 'completed' }> {
    return apiRequest(
      `/finance/fixed-expenses/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    )
  },

  deleteFixedExpense(
    id: string,
  ): Promise<{ deleted: boolean }> {
    return apiRequest(
      `/finance/fixed-expenses/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    )
  },
}

export interface AiMonthlyPlan {
  hasSalaryConfigured: boolean
  profession: string | null
  jobRole: string | null
  monthlySalaryInCents: number
  fixedExpensesInCents: number
  installmentsMonthlyInCents: number
  totalCommittedInCents: number
  freeCashflowInCents: number
  recommendedInvestmentInCents: number
  recommendedLeisureInCents: number
  recommendedDailyLivingInCents: number
  emergencyReserveTargetInCents: number
  currentNetWorthInCents: number
  currentInvoicesInCents: number
}

export interface AiMemoryItem {
  id: string
  category: string
  fact: string
}

export interface AiChatMessageItem {
  id: string
  role: 'user' | 'assistant'
  content: string
  toolsUsed?: string[]
  createdAt?: string
}

export interface AiDashboardResponse {
  agentName: string
  geminiConfigured: boolean
  mode: string
  marketRates: {
    selic_annual_pct: number
    cdi_annual_pct: number
    reference_date: string
    source: string
  }
  plan: AiMonthlyPlan
  memories: AiMemoryItem[]
  messages: AiChatMessageItem[]
}

export const aiApi = {
  getDashboard(): Promise<AiDashboardResponse> {
    return apiRequest('/ai/dashboard')
  },

  sendMessage(message: string): Promise<{
    agentName: string
    mode: string
    geminiConfigured: boolean
    reply: string
    toolsUsed: string[]
    plan: AiMonthlyPlan
    memories: AiMemoryItem[]
  }> {
    return apiRequest('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    })
  },

  deleteMemory(id: string): Promise<{ deleted: boolean }> {
    return apiRequest(
      `/ai/memories/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    )
  },

  clearHistory(): Promise<{ cleared: boolean }> {
    return apiRequest('/ai/history', { method: 'DELETE' })
  },
}
