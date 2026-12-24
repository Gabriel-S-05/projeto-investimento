import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowLeft,
  ArrowRight,
} from 'lucide-react'
import { useState } from 'react'
import {
  Controller,
  useForm,
} from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import Select, {
  type StylesConfig,
} from 'react-select'
import { z } from 'zod'

import { Button } from '../../../components/ui/Button/IndexButton'
import { PasswordField } from '../../../components/ui/PasswordField/PasswordField'
import { TextField } from '../../../components/ui/TextField/IndexTextField'
import { AuthLayout } from '../../../layouts/AuthLayout/AuthLayout'
import { routePaths } from '../../../routes/route-paths'
import {
  ApiError,
  MAX_CONNECTED_BANKS,
} from '../../../services/api'
import {
  banks,
  type BankOption,
} from '../../banks/data/bank'
import { JOB_ROLE_OPTIONS } from '../components/CareerProfileModal/CareerProfileModal'
import { useAuth } from '../context/AuthContext'

import styles from './AuthPages.module.css'

const credentialsSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'Utilize pelo menos 3 caracteres.')
      .max(30, 'Utilize no máximo 30 caracteres.')
      .regex(
        /^[a-zA-Z0-9._-]+$/,
        'Utilize letras, números, ponto, hífen ou underline.',
      ),

    password: z
      .string()
      .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
      .regex(
        /[A-Z]/,
        'Inclua pelo menos uma letra maiúscula.',
      )
      .regex(
        /[a-z]/,
        'Inclua pelo menos uma letra minúscula.',
      )
      .regex(/[0-9]/, 'Inclua pelo menos um número.'),

    passwordConfirmation: z
      .string()
      .min(1, 'Confirme sua senha.'),
  })
  .refine(
    (data) => data.password === data.passwordConfirmation,
    {
      message: 'As senhas precisam ser iguais.',
      path: ['passwordConfirmation'],
    },
  )

const additionalDataSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Informe um e-mail válido.'),

  profession: z
    .string()
    .trim()
    .min(2, 'Informe com o que você trabalha.'),

  jobRole: z.string().trim().min(2, 'Selecione seu cargo.'),

  banks: z
    .array(z.string())
    .min(1, 'Selecione pelo menos um banco.')
    .max(
      MAX_CONNECTED_BANKS,
      `Você pode conectar no máximo ${MAX_CONNECTED_BANKS} bancos.`,
    ),
})

type CredentialsFormData = z.infer<
  typeof credentialsSchema
>
type AdditionalDataFormData = z.infer<
  typeof additionalDataSchema
>

const bankSelectStyles: StylesConfig<
  BankOption,
  true
> = {
  control: (baseStyles, state) => ({
    ...baseStyles,
    minHeight: 48,
    padding: '2px 4px',
    backgroundColor: 'var(--color-surface)',
    borderColor: state.isFocused
      ? 'var(--color-primary-500)'
      : 'var(--color-border)',
    borderRadius: 'var(--radius-md)',
    boxShadow: state.isFocused
      ? '0 0 0 4px var(--color-primary-100)'
      : 'none',
    cursor: 'pointer',
    transition:
      'border-color var(--transition-fast), box-shadow var(--transition-fast)',
    '&:hover': {
      borderColor: state.isFocused
        ? 'var(--color-primary-500)'
        : 'var(--color-border-strong)',
    },
  }),
  valueContainer: (baseStyles) => ({
    ...baseStyles,
    gap: 4,
    padding: '3px 8px',
  }),
  placeholder: (baseStyles) => ({
    ...baseStyles,
    color: 'var(--color-text-muted)',
  }),
  input: (baseStyles) => ({
    ...baseStyles,
    color: 'var(--color-text)',
  }),
  indicatorSeparator: () => ({ display: 'none' }),
  dropdownIndicator: (baseStyles, state) => ({
    ...baseStyles,
    color: state.isFocused
      ? 'var(--color-primary-600)'
      : 'var(--color-text-muted)',
    transition:
      'color var(--transition-fast), transform var(--transition-fast)',
    transform: state.selectProps.menuIsOpen
      ? 'rotate(180deg)'
      : 'rotate(0deg)',
    '&:hover': {
      color: 'var(--color-primary-700)',
    },
  }),
  clearIndicator: (baseStyles) => ({
    ...baseStyles,
    color: 'var(--color-text-muted)',
    cursor: 'pointer',
    '&:hover': { color: 'var(--color-danger)' },
  }),
  menu: (baseStyles) => ({
    ...baseStyles,
    zIndex: 20,
    overflow: 'hidden',
    marginTop: 8,
    backgroundColor: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-md)',
    boxShadow: '0 18px 40px rgba(19, 51, 59, 0.16)',
  }),
  menuList: (baseStyles) => ({
    ...baseStyles,
    maxHeight: 220,
    padding: 6,
  }),
  option: (
    baseStyles,
    { isFocused, isSelected, isDisabled },
  ) => ({
    ...baseStyles,
    padding: '11px 12px',
    opacity: isDisabled ? 0.45 : 1,
    color: isSelected
      ? 'var(--color-text-on-primary)'
      : 'var(--color-text)',
    backgroundColor: isSelected
      ? 'var(--color-primary-600)'
      : isFocused && !isDisabled
        ? 'var(--color-primary-50)'
        : 'transparent',
    borderRadius: 'var(--radius-sm)',
    cursor: isDisabled ? 'not-allowed' : 'pointer',
  }),
  multiValue: (baseStyles) => ({
    ...baseStyles,
    overflow: 'hidden',
    margin: 2,
    backgroundColor: 'var(--color-primary-50)',
    border: '1px solid var(--color-primary-200)',
    borderRadius: 'var(--radius-sm)',
  }),
  multiValueLabel: (baseStyles) => ({
    ...baseStyles,
    padding: '4px 6px',
    color: 'var(--color-primary-800)',
    fontSize: '0.82rem',
    fontWeight: 700,
  }),
  multiValueRemove: (baseStyles) => ({
    ...baseStyles,
    color: 'var(--color-primary-700)',
    cursor: 'pointer',
    '&:hover': {
      color: 'var(--color-danger)',
      backgroundColor: 'var(--color-danger-soft)',
    },
  }),
  noOptionsMessage: (baseStyles) => ({
    ...baseStyles,
    color: 'var(--color-text-secondary)',
    fontSize: '0.88rem',
  }),
}

export function RegisterPage() {
  const navigate = useNavigate()
  const { registerAndConnectBanks } = useAuth()

  const [step, setStep] = useState<1 | 2>(1)
  const [credentials, setCredentials] =
    useState<CredentialsFormData | null>(null)
  const [salaryInCents, setSalaryInCents] = useState(0)
  const [serverError, setServerError] = useState('')

  const credentialsForm = useForm<CredentialsFormData>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: {
      username: '',
      password: '',
      passwordConfirmation: '',
    },
    mode: 'onTouched',
  })

  const additionalDataForm =
    useForm<AdditionalDataFormData>({
      resolver: zodResolver(additionalDataSchema),
      defaultValues: {
        email: '',
        profession: '',
        jobRole: 'Analista',
        banks: [],
      },
      mode: 'onTouched',
    })

  function handleCredentials(
    data: CredentialsFormData,
  ): void {
    setServerError('')
    setCredentials(data)
    setStep(2)
  }

  async function handleAdditionalData(
    data: AdditionalDataFormData,
  ): Promise<void> {
    if (!credentials) {
      setStep(1)
      return
    }

    setServerError('')

    try {
      await registerAndConnectBanks({
        username: credentials.username,
        email: data.email,
        password: credentials.password,
        profession: data.profession,
        jobRole: data.jobRole,
        monthlySalaryInCents:
          salaryInCents > 0 ? salaryInCents : null,
        banks: data.banks.slice(0, MAX_CONNECTED_BANKS),
      })

      navigate(routePaths.banks, { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message)
      } else {
        setServerError(
          'Não foi possível criar a conta. Verifique se o backend está online.',
        )
      }
    }
  }

  function handlePreviousStep(): void {
    setServerError('')
    setStep(1)
  }

  const watchedBanks =
    additionalDataForm.watch('banks') ?? []
  const isLimitReached =
    watchedBanks.length >= MAX_CONNECTED_BANKS

  return (
    <AuthLayout>
      <div className={styles.stepText}>
        <span>
          {step === 1
            ? 'Crie seu acesso'
            : 'Conecte via Open Finance'}
        </span>

        <span>Etapa {step} de 2</span>
      </div>

      <div
        className={styles.steps}
        aria-label={`Etapa ${step} de 2`}
      >
        <span
          className={[styles.step, styles.stepActive].join(
            ' ',
          )}
        />

        <span
          className={[
            styles.step,
            step === 2 ? styles.stepActive : '',
          ]
            .filter(Boolean)
            .join(' ')}
        />
      </div>

      {step === 1 ? (
        <>
          <header className={styles.header}>
            <h2>Crie sua conta</h2>

            <p>
              Escolha um nome de usuário e uma senha segura
              para acessar seu painel financeiro.
            </p>
          </header>

          <form
            className={styles.form}
            onSubmit={credentialsForm.handleSubmit(
              handleCredentials,
            )}
            noValidate
          >
            <TextField
              label="Nome de usuário"
              autoComplete="username"
              placeholder="Exemplo: gabriel.sousa"
              error={
                credentialsForm.formState.errors.username
                  ?.message
              }
              {...credentialsForm.register('username')}
            />

            <PasswordField
              label="Senha"
              autoComplete="new-password"
              placeholder="Crie uma senha segura"
              hint="Mínimo de 8 caracteres, com maiúscula, minúscula e número."
              error={
                credentialsForm.formState.errors.password
                  ?.message
              }
              {...credentialsForm.register('password')}
            />

            <PasswordField
              label="Confirme sua senha"
              autoComplete="new-password"
              placeholder="Digite a senha novamente"
              error={
                credentialsForm.formState.errors
                  .passwordConfirmation?.message
              }
              {...credentialsForm.register(
                'passwordConfirmation',
              )}
            />

            <Button
              type="submit"
              fullWidth
            >
              Continuar
              <ArrowRight
                size={18}
                aria-hidden="true"
              />
            </Button>
          </form>
        </>
      ) : (
        <>
          <header className={styles.header}>
            <h2>Seus bancos principais</h2>

            <p>
              Selecione até {MAX_CONNECTED_BANKS}{' '}
              instituições para sincronizar via Open
              Finance.
            </p>
          </header>

          <form
            className={styles.form}
            onSubmit={additionalDataForm.handleSubmit(
              handleAdditionalData,
            )}
            noValidate
          >
            <TextField
              label="E-mail"
              type="email"
              autoComplete="email"
              placeholder="voce@exemplo.com"
              error={
                additionalDataForm.formState.errors.email
                  ?.message
              }
              {...additionalDataForm.register('email')}
            />

            <TextField
              label="Com o que você trabalha? (Profissão)"
              placeholder="Ex: Desenvolvedor, Professor, Policial..."
              error={
                additionalDataForm.formState.errors
                  .profession?.message
              }
              {...additionalDataForm.register('profession')}
            />

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 12,
              }}
            >
              <div className={styles.selectField}>
                <label
                  className={styles.label}
                  htmlFor="reg-job-role"
                >
                  Cargo / Nível
                </label>
                <select
                  id="reg-job-role"
                  className={styles.select}
                  {...additionalDataForm.register('jobRole')}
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

              <div className={styles.selectField}>
                <label
                  className={styles.label}
                  htmlFor="reg-salary"
                >
                  Salário mensal
                </label>
                <input
                  id="reg-salary"
                  type="text"
                  inputMode="numeric"
                  className={styles.select}
                  style={{ paddingRight: 14 }}
                  value={new Intl.NumberFormat('pt-BR', {
                    style: 'currency',
                    currency: 'BRL',
                  }).format(salaryInCents / 100)}
                  onChange={(e) => {
                    const digits = e.target.value.replace(
                      /\D/g,
                      '',
                    )
                    setSalaryInCents(
                      digits
                        ? Number.parseInt(digits, 10)
                        : 0,
                    )
                  }}
                />
              </div>
            </div>

            <div className={styles.selectField}>
              <div className={styles.labelRow}>
                <label
                  className={styles.label}
                  htmlFor="banks"
                >
                  Bancos Open Finance
                </label>

                <span
                  className={[
                    styles.limitBadge,
                    isLimitReached
                      ? styles.limitBadgeFull
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {watchedBanks.length} /{' '}
                  {MAX_CONNECTED_BANKS} selecionados
                </span>
              </div>

              <Controller
                name="banks"
                control={additionalDataForm.control}
                render={({ field, fieldState }) => {
                  const selectedBanks = banks.filter(
                    (bank) =>
                      field.value.includes(bank.value),
                  )

                  return (
                    <Select<BankOption, true>
                      inputId="banks"
                      instanceId="banks-select"
                      name={field.name}
                      options={banks}
                      value={selectedBanks}
                      isOptionDisabled={(option) =>
                        field.value.length >=
                          MAX_CONNECTED_BANKS &&
                        !field.value.includes(option.value)
                      }
                      onChange={(selectedOptions) => {
                        field.onChange(
                          selectedOptions
                            .slice(0, MAX_CONNECTED_BANKS)
                            .map((bank) => bank.value),
                        )
                      }}
                      onBlur={field.onBlur}
                      placeholder={
                        isLimitReached
                          ? 'Limite máximo de 5 bancos atingido'
                          : 'Pesquise e selecione até 5 bancos'
                      }
                      noOptionsMessage={() =>
                        'Nenhum banco encontrado'
                      }
                      styles={bankSelectStyles}
                      isMulti
                      isSearchable
                      isClearable
                      closeMenuOnSelect={false}
                      hideSelectedOptions
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.error
                          ? 'banks-error'
                          : undefined
                      }
                    />
                  )
                }}
              />

              {additionalDataForm.formState.errors.banks ? (
                <span
                  id="banks-error"
                  className={styles.error}
                  role="alert"
                >
                  {
                    additionalDataForm.formState.errors
                      .banks.message
                  }
                </span>
              ) : null}
            </div>

            {serverError ? (
              <div
                className={styles.errorAlert}
                role="alert"
              >
                {serverError}
              </div>
            ) : null}

            <div className={styles.actions}>
              <Button
                type="button"
                variant="ghost"
                onClick={handlePreviousStep}
              >
                <ArrowLeft
                  size={18}
                  aria-hidden="true"
                />
                Voltar
              </Button>

              <Button
                type="submit"
                isLoading={
                  additionalDataForm.formState.isSubmitting
                }
              >
                Criar e conectar
              </Button>
            </div>
          </form>
        </>
      )}

      <p className={styles.footer}>
        Já possui uma conta?{' '}
        <Link to={routePaths.login}>Entrar</Link>
      </p>

      <p className={styles.securityNote}>
        Conexão via Open Finance autorizada: não solicitamos
        agência, conta ou senha bancária.
      </p>
    </AuthLayout>
  )
}
