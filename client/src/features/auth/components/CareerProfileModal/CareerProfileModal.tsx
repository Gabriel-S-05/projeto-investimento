import {
  useEffect,
  useState,
  type FormEvent,
} from 'react'
import { Briefcase, X } from 'lucide-react'

import { Button } from '../../../../components/ui/Button/IndexButton'
import { useAuth } from '../../context/AuthContext'

import styles from './CareerProfileModal.module.css'

export const JOB_ROLE_OPTIONS = [
  'Estagiário(a)',
  'Júnior',
  'Analista',
  'Pleno',
  'Sênior',
  'Especialista',
  'Coordenador(a)',
  'Gerente / Gestor(a)',
  'Servidor(a) Público(a)',
  'Autônomo(a) / PJ',
  'Outro cargo',
] as const

interface CareerProfileModalProps {
  isOpen: boolean
  onClose: () => void
  onSaved?: () => void
}

function formatCentsToBrl(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100)
}

export function CareerProfileModal({
  isOpen,
  onClose,
  onSaved,
}: CareerProfileModalProps) {
  const { user, updateCareerProfile } = useAuth()

  const [profession, setProfession] = useState('')
  const [jobRole, setJobRole] = useState('Analista')
  const [salaryInCents, setSalaryInCents] = useState(0)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (isOpen && user) {
      setProfession(user.profession ?? '')
      setJobRole(user.jobRole || 'Analista')
      setSalaryInCents(user.monthlySalaryInCents ?? 0)
    }
  }, [isOpen, user])

  if (!isOpen) return null

  function handleSalaryChange(raw: string): void {
    const digits = raw.replace(/\D/g, '')
    const parsed = digits ? Number.parseInt(digits, 10) : 0
    setSalaryInCents(
      Number.isSafeInteger(parsed) ? parsed : 0,
    )
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault()
    setIsSaving(true)

    try {
      await updateCareerProfile({
        profession: profession.trim() || null,
        jobRole: jobRole.trim() || null,
        monthlySalaryInCents:
          salaryInCents > 0 ? salaryInCents : null,
      })
      onSaved?.()
      onClose()
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      className={styles.overlay}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="career-modal-title"
      >
        <header className={styles.header}>
          <div>
            <h2 id="career-modal-title">
              Perfil Profissional & Salário
            </h2>
            <p>
              O Agente de IA em Python usa sua profissão,
              cargo e renda para separar seu dinheiro com
              precisão.
            </p>
          </div>

          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </header>

        <form
          className={styles.form}
          onSubmit={(e) => {
            void handleSubmit(e)
          }}
        >
          <div className={styles.field}>
            <label htmlFor="profile-profession">
              Com o que você trabalha? (Profissão / Área)
            </label>
            <input
              id="profile-profession"
              className={styles.input}
              type="text"
              placeholder="Ex: Desenvolvedor, Professor, Policial, Engenheiro..."
              value={profession}
              onChange={(e) =>
                setProfession(e.target.value)
              }
              autoFocus
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="profile-role">
              Cargo / Nível atual
            </label>
            <select
              id="profile-role"
              className={styles.select}
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
            >
              {JOB_ROLE_OPTIONS.map((role) => (
                <option
                  key={role}
                  value={role}
                >
                  {role}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="profile-salary">
              Salário / Renda mensal líquida
            </label>
            <input
              id="profile-salary"
              className={styles.input}
              type="text"
              inputMode="numeric"
              value={formatCentsToBrl(salaryInCents)}
              onChange={(e) =>
                handleSalaryChange(e.target.value)
              }
            />
          </div>

          <footer className={styles.footer}>
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              isLoading={isSaving}
            >
              <Briefcase size={17} />
              Salvar perfil
            </Button>
          </footer>
        </form>
      </section>
    </div>
  )
}
