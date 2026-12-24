import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import {
  Bot,
  Brain,
  Briefcase,
  Receipt,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react'

import { Button } from '../../../../components/ui/Button/IndexButton'
import {
  aiApi,
  type AiChatMessageItem,
  type AiDashboardResponse,
} from '../../../../services/api'

import styles from './PythonAiAdvisorPanel.module.css'

interface PythonAiAdvisorPanelProps {
  onOpenCareerModal: () => void
  onOpenExpensesModal: () => void
}

const QUICK_PROMPTS = [
  'Como separar meu salário este mês (investir vs. sair)?',
  'Onde vale mais investir nos meus bancos (Inter, Mercado Pago, Nubank, Santander)?',
  'Analise minhas despesas fixas e parcelas de cartão',
  'Consulte a cotação de MXRF11 na B3 hoje',
  'Quero juntar R$ 10.000 em 12 meses, monte meu plano',
]

const TOOL_LABELS: Record<string, string> = {
  bcb_selic_cdi: '🏦 Selic/CDI Banco Central',
  simulate_investments: '🧮 Simulador Juros & IR (Python)',
  save_user_memory: '🧠 Novo aprendizado salvo',
  web_search: '🌐 Pesquisa Web ao vivo',
  sql_server_context: '🗄️ Leitura SQL Server',
}

function formatToolLabel(raw: string): string {
  if (raw.startsWith('b3_quote:')) {
    return `📈 Cotação B3 (${raw.split(':')[1]})`
  }
  return TOOL_LABELS[raw] ?? raw
}

function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100)
}

function renderFormattedText(text: string): ReactNode {
  return text.split('\n\n').map((block, idx) => {
    const parts = block.split(/(\*\*[^*]+\*\*)/g)
    return (
      <p
        key={idx}
        className={styles.msgParagraph}
      >
        {parts.map((part, pIdx) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={pIdx}>
              {part.slice(2, -2)}
            </strong>
          ) : (
            <span key={pIdx}>{part}</span>
          ),
        )}
      </p>
    )
  })
}

export function PythonAiAdvisorPanel({
  onOpenCareerModal,
  onOpenExpensesModal,
}: PythonAiAdvisorPanelProps) {
  const [dashboard, setDashboard] =
    useState<AiDashboardResponse | null>(null)
  const [messages, setMessages] = useState<
    AiChatMessageItem[]
  >([])
  const [inputText, setInputText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isLoadingDash, setIsLoadingDash] = useState(true)
  const [showMemories, setShowMemories] = useState(false)
  const [serviceError, setServiceError] = useState('')

  const bottomRef = useRef<HTMLDivElement | null>(null)

  const loadDashboard = useCallback(async () => {
    setServiceError('')
    try {
      const data = await aiApi.getDashboard()
      setDashboard(data)
      setMessages(data.messages)
    } catch (err) {
      setServiceError(
        err instanceof Error
          ? err.message
          : 'Microsserviço Python indisponível.',
      )
    } finally {
      setIsLoadingDash(false)
    }
  }, [])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth',
    })
  }, [messages])

  async function sendQuestion(text: string): Promise<void> {
    const trimmed = text.trim()
    if (!trimmed || isSending) return

    const optimisticUser: AiChatMessageItem = {
      id: `tmp_${Date.now()}`,
      role: 'user',
      content: trimmed,
    }

    setMessages((prev) => [...prev, optimisticUser])
    setInputText('')
    setIsSending(true)
    setServiceError('')

    try {
      const res = await aiApi.sendMessage(trimmed)
      const assistantMsg: AiChatMessageItem = {
        id: `ans_${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        toolsUsed: res.toolsUsed,
      }

      setMessages((prev) => [...prev, assistantMsg])
      setDashboard((prev) =>
        prev
          ? {
              ...prev,
              plan: res.plan,
              memories: res.memories,
            }
          : prev,
      )
    } catch (err) {
      setServiceError(
        err instanceof Error
          ? err.message
          : 'Erro ao conversar com o Agente Python.',
      )
    } finally {
      setIsSending(false)
    }
  }

  function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): void {
    event.preventDefault()
    void sendQuestion(inputText)
  }

  async function handleRemoveMemory(
    memoryId: string,
  ): Promise<void> {
    await aiApi.deleteMemory(memoryId)
    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            memories: prev.memories.filter(
              (m) => m.id !== memoryId,
            ),
          }
        : prev,
    )
  }

  async function handleClearHistory(): Promise<void> {
    if (
      !window.confirm(
        'Limpar histórico de mensagens do chat? (As memórias aprendidas continuarão salvas)',
      )
    ) {
      return
    }
    await aiApi.clearHistory()
    setMessages([])
  }

  const plan = dashboard?.plan

  return (
    <div className={styles.container}>
      <section className={styles.topCard}>
        <div className={styles.topHeader}>
          <div className={styles.agentIdentity}>
            <div className={styles.agentAvatar}>
              <Bot size={25} />
            </div>

            <div>
              <h2>
                {dashboard?.agentName ?? 'Neguinho IA'} •
                Consultor Financeiro Python
              </h2>

              <div className={styles.agentBadges}>
                <span className={styles.pillPython}>
                  <Sparkles size={13} />
                  {dashboard?.geminiConfigured
                    ? 'Python + Gemini 2.5 Flash'
                    : 'Motor Python Autônomo Ativo'}
                </span>

                {dashboard?.marketRates ? (
                  <span className={styles.pillRates}>
                    Selic:{' '}
                    {
                      dashboard.marketRates
                        .selic_annual_pct
                    }
                    % • CDI:{' '}
                    {dashboard.marketRates.cdi_annual_pct}%
                    a.a.
                  </span>
                ) : null}

                <button
                  type="button"
                  className={styles.pillMemoryBtn}
                  onClick={() =>
                    setShowMemories((v) => !v)
                  }
                >
                  <Brain size={13} />
                  Memórias aprendidas (
                  {dashboard?.memories.length ?? 0})
                </button>
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <Button
              type="button"
              variant="secondary"
              onClick={onOpenCareerModal}
            >
              <Briefcase size={16} />
              {plan?.hasSalaryConfigured
                ? 'Editar Salário/Cargo'
                : 'Definir Salário/Cargo'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={onOpenExpensesModal}
            >
              <Receipt size={16} />
              Despesas Fixas
            </Button>

            {messages.length > 0 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  void handleClearHistory()
                }}
              >
                Limpar chat
              </Button>
            ) : null}
          </div>
        </div>

        {plan ? (
          <div className={styles.planGrid}>
            <article className={styles.planBox}>
              <span>Salário / Renda Base</span>
              <strong>
                {plan.monthlySalaryInCents > 0
                  ? formatCurrency(
                      plan.monthlySalaryInCents,
                    )
                  : 'Não definido'}
              </strong>
              <small>
                {plan.profession
                  ? `${plan.profession} (${plan.jobRole ?? 'Cargo'})`
                  : 'Clique em Definir Salário/Cargo'}
              </small>
            </article>

            <article className={styles.planBox}>
              <span>Fixos + Parcelas Cartão</span>
              <strong>
                {formatCurrency(
                  plan.totalCommittedInCents,
                )}
              </strong>
              <small>
                Despesas:{' '}
                {formatCurrency(
                  plan.fixedExpensesInCents,
                )}{' '}
                • Parcelas:{' '}
                {formatCurrency(
                  plan.installmentsMonthlyInCents,
                )}
              </small>
            </article>

            <article className={styles.planBox}>
              <span>Separar p/ Investir</span>
              <strong style={{ color: '#15803d' }}>
                {formatCurrency(
                  plan.recommendedInvestmentInCents,
                )}
                /mês
              </strong>
              <small>
                40% da sua sobra livre mensal
              </small>
            </article>

            <article className={styles.planBox}>
              <span>Livre p/ Sair & Lazer</span>
              <strong
                style={{ color: 'var(--color-primary-700)' }}
              >
                {formatCurrency(
                  plan.recommendedLeisureInCents,
                )}
                /mês
              </strong>
              <small>
                ~
                {formatCurrency(
                  Math.round(
                    plan.recommendedLeisureInCents / 4,
                  ),
                )}{' '}
                por fim de semana
              </small>
            </article>
          </div>
        ) : null}

        {showMemories ? (
          <div className={styles.memoriesDrawer}>
            <h3>
              🧠 O que o Agente Python já aprendeu sobre
              você (salvo no SQL Server):
            </h3>

            {!dashboard ||
            dashboard.memories.length === 0 ? (
              <p
                style={{
                  margin: 0,
                  fontSize: '0.84rem',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Converse com o agente contando suas metas
                (ex: &quot;Quero juntar R$ 15 mil para uma
                moto&quot; ou &quot;Prefiro investimentos
                isentos de IR&quot;) e ele vai gravar aqui
                automaticamente!
              </p>
            ) : (
              <div className={styles.memoryList}>
                {dashboard.memories.map((mem) => (
                  <div
                    key={mem.id}
                    className={styles.memoryItem}
                  >
                    <span>
                      <strong>[{mem.category}]</strong>{' '}
                      {mem.fact}
                    </span>
                    <button
                      type="button"
                      className={styles.memoryDelete}
                      onClick={() => {
                        void handleRemoveMemory(mem.id)
                      }}
                      title="Esquecer este fato"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </section>

      <section className={styles.chatBox}>
        <div className={styles.quickPrompts}>
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isSending}
              className={styles.promptChip}
              onClick={() => {
                void sendQuestion(prompt)
              }}
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className={styles.messagesArea}>
          {isLoadingDash ? (
            <p
              style={{
                color: 'var(--color-text-secondary)',
              }}
            >
              Conectando ao microsserviço Python do
              Agente...
            </p>
          ) : serviceError ? (
            <p style={{ color: 'var(--color-danger)' }}>
              {serviceError}
            </p>
          ) : messages.length === 0 ? (
            <div className={styles.msgRowAssistant}>
              <div className={styles.bubbleAssistant}>
                <p className={styles.msgParagraph}>
                  <strong>
                    Fala, mestre! Eu sou o{' '}
                    {dashboard?.agentName ?? 'Neguinho IA'}
                  </strong>{' '}
                  🐍. Já estou conectado ao seu SQL Server
                  lendo seus bancos via Open Finance, seus
                  cofrinhos, investimentos, parcelas,
                  despesas fixas e a Taxa Selic oficial de
                  hoje no Banco Central!
                </p>
                <p className={styles.msgParagraph}>
                  Clique em uma sugestão acima ou me conte
                  seus planos para eu calcular a divisão
                  exata do seu dinheiro e ir aprendendo o
                  seu perfil a cada conversa!
                </p>
              </div>
            </div>
          ) : (
            messages.map((msg) =>
              msg.role === 'user' ? (
                <div
                  key={msg.id}
                  className={styles.msgRowUser}
                >
                  <div className={styles.bubbleUser}>
                    {msg.content}
                  </div>
                </div>
              ) : (
                <div
                  key={msg.id}
                  className={styles.msgRowAssistant}
                >
                  <div className={styles.bubbleAssistant}>
                    {renderFormattedText(msg.content)}

                    {msg.toolsUsed &&
                    msg.toolsUsed.length > 0 ? (
                      <div className={styles.toolsRow}>
                        {msg.toolsUsed.map((tool) => (
                          <span
                            key={tool}
                            className={styles.toolBadge}
                          >
                            {formatToolLabel(tool)}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              ),
            )
          )}

          {isSending ? (
            <div className={styles.msgRowAssistant}>
              <div className={styles.bubbleAssistant}>
                Analisando seus dados em Python e
                consultando indicadores...
              </div>
            </div>
          ) : null}

          <div ref={bottomRef} />
        </div>

        <form
          className={styles.inputBar}
          onSubmit={handleSubmit}
        >
          <input
            type="text"
            className={styles.chatInput}
            placeholder="Pergunte onde investir, como dividir seu salário, cotações da B3 ou conte uma meta..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isSending}
          />

          <Button
            type="submit"
            isLoading={isSending}
            disabled={!inputText.trim()}
          >
            <Send size={17} />
            Enviar
          </Button>
        </form>
      </section>
    </div>
  )
}
