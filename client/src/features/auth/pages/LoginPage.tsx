import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, LogIn } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'

import { Button } from '../../../components/ui/Button/IndexButton'
import { PasswordField } from '../../../components/ui/PasswordField/PasswordField'
import { TextField } from '../../../components/ui/TextField/IndexTextField'
import { AuthLayout } from '../../../layouts/AuthLayout/AuthLayout'
import { routePaths } from '../../../routes/route-paths'
import { ApiError } from '../../../services/api'
import { useAuth } from '../context/AuthContext'

import styles from './AuthPages.module.css'

const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Informe seu usuário ou e-mail.'),

  password: z
    .string()
    .min(8, 'A senha precisa ter pelo menos 8 caracteres.'),
})

type LoginFormData = z.infer<typeof loginSchema>

export function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [serverError, setServerError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  })

  async function handleLogin(
    data: LoginFormData,
  ): Promise<void> {
    setServerError('')

    try {
      await login(data.username, data.password)
      navigate(routePaths.banks, { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message)
      } else {
        setServerError(
          'Não foi possível conectar ao servidor. Verifique se o backend está rodando.',
        )
      }
    }
  }

  return (
    <AuthLayout>
      <header className={styles.header}>
        <h2>Boas-vindas de volta</h2>

        <p>
          Entre para acompanhar seus bancos conectados via
          Open Finance e sua organização financeira.
        </p>
      </header>

      <form
        className={styles.form}
        onSubmit={handleSubmit(handleLogin)}
        noValidate
      >
        <TextField
          label="Usuário ou e-mail"
          autoComplete="username"
          placeholder="Digite seu usuário ou e-mail"
          error={errors.username?.message}
          {...register('username')}
        />

        <PasswordField
          label="Senha"
          autoComplete="current-password"
          placeholder="Digite sua senha"
          error={errors.password?.message}
          {...register('password')}
        />

        {serverError ? (
          <div
            className={styles.errorAlert}
            role="alert"
          >
            {serverError}
          </div>
        ) : null}

        <Button
          type="submit"
          fullWidth
          isLoading={isSubmitting}
        >
          <LogIn
            size={18}
            aria-hidden="true"
          />
          Entrar
        </Button>
      </form>

      <div className={styles.divider}>ou</div>

      <Link to={routePaths.register}>
        <Button
          type="button"
          variant="secondary"
          fullWidth
        >
          Criar minha conta
          <ArrowRight
            size={18}
            aria-hidden="true"
          />
        </Button>
      </Link>

      <p className={styles.securityNote}>
        Conexão segura via Open Finance (máximo de 5
        instituições). Nunca solicitamos sua senha bancária.
      </p>
    </AuthLayout>
  )
}
