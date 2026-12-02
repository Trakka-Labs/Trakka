import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useLocation } from 'react-router'
import { requestDriverCode, verifyDriverCode } from '../../lib/api'
import Loader from '../../components/ui/Loader'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import Logo from '../../components/ui/Logo'
import OtpInput from '../../components/ui/OtpInput'
import { ROUTES } from '../../lib/routes'

function readLoginHint() {
  try {
    return JSON.parse(sessionStorage.getItem('trakka.driver.login') || 'null')
  } catch {
    return null
  }
}

function clearLoginHint() {
  try {
    sessionStorage.removeItem('trakka.driver.login')
  } catch {
    // ignore
  }
}

const DriverVerify = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const hint = location.state ?? readLoginHint()
  const phone = hint?.phone || ''

  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [countdown, setCountdown] = useState(60)
  const [resendEnabled, setResendEnabled] = useState(false)
  const [localTestCode, setLocalTestCode] = useState(hint?.localTestCode || '')

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setResendEnabled(true)
          clearInterval(interval)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  // No phone context (e.g. direct visit / hard refresh) — restart the flow.
  if (!phone) return <Navigate to={ROUTES.driverLogin} replace />

  const handleResendCode = async () => {
    if (!resendEnabled || loading) return
    setResendEnabled(false)
    setCountdown(60)
    setError('')
    setLoading(true)
    try {
      const result = await requestDriverCode(phone)
      if (result.driverFound === false) {
        setError('No active driver account is linked to that number.')
        return
      }
      if (result.localTestCode) {
        setLocalTestCode(result.localTestCode)
        try {
          sessionStorage.setItem(
            'trakka.driver.login',
            JSON.stringify({ phone, localTestCode: result.localTestCode }),
          )
        } catch {
          // ignore
        }
      }
    } catch {
      setError('Failed to resend code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (code.length !== 6 || loading) return
    setLoading(true)
    setError('')
    try {
      await verifyDriverCode(phone, code)
      clearLoginHint()
      navigate(ROUTES.driverHome, { replace: true })
    } catch {
      setError('Invalid code or code expired. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-ink)] p-6 text-[var(--color-paper)]">
      <div className="mx-auto max-w-md">
        <Logo className="mb-6 w-24" />
        <h1 className="mb-4 text-2xl font-bold">Verify your number</h1>
        <p className="mb-4 text-[var(--color-paper-dim)]">
          Enter the 6-digit code sent to {phone}.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <OtpInput value={code} onChange={setCode} disabled={loading} />

          {localTestCode && (
            <div className="flex items-center justify-between rounded-lg bg-[var(--soft-fill)] p-3">
              <span className="text-sm text-[var(--color-paper-dim)]">Test code:</span>
              <span className="ml-2 font-mono text-sm text-[var(--color-route-cyan)]">
                {localTestCode}
              </span>
            </div>
          )}

          <Button type="submit" className="min-h-12 w-full" disabled={loading || code.length !== 6}>
            {loading ? <Loader size={16} /> : 'Verify code'}
          </Button>

          {error && <Alert tone="error">{error}</Alert>}

          <button
            type="button"
            onClick={handleResendCode}
            disabled={!resendEnabled || loading}
            className="w-full text-center text-sm text-[var(--color-paper-dim)] underline disabled:no-underline disabled:opacity-60"
          >
            {resendEnabled ? 'Resend code' : `Resend code in ${countdown}s`}
          </button>
        </form>
      </div>
    </div>
  )
}

export default DriverVerify
