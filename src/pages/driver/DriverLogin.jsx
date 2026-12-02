import { useState } from 'react'
import { useNavigate } from 'react-router'
import { requestDriverCode } from '../../lib/api'
import Loader from '../../components/ui/Loader'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import Logo from '../../components/ui/Logo'
import { ROUTES } from '../../lib/routes'

const DriverLogin = () => {
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleRequestCode = async (e) => {
    e.preventDefault()
    if (!phone) return
    setLoading(true)
    setError('')
    try {
      const result = await requestDriverCode(phone)
      if (result.driverFound === false) {
        setError(
          'No active driver account is linked to that number. Ask your dispatch team to add you as a driver.',
        )
        return
      }
      const hint = { phone, localTestCode: result.localTestCode || '' }
      try {
        sessionStorage.setItem('trakka.driver.login', JSON.stringify(hint))
      } catch {
        // Storage can be unavailable in private mode; the route state still works.
      }
      navigate(ROUTES.driverVerify, { state: hint })
    } catch {
      setError('Failed to request code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-ink)] p-6 text-[var(--color-paper)]">
      <div className="mx-auto max-w-md">
        <Logo className="mb-6 w-24" />
        <h1 className="mb-4 text-2xl font-bold">Driver Login</h1>
        <p className="mb-4 text-[var(--color-paper-dim)]">
          We&apos;ll send a verification code on WhatsApp.
        </p>

        <form onSubmit={handleRequestCode} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="phone">
              Phone number
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 block w-full rounded-md border border-[var(--color-border-subtle)] bg-[var(--soft-fill)] px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--color-dispatch-orange)]"
              placeholder="+234..."
              autoComplete="tel"
            />
          </div>

          <Button type="submit" className="min-h-12 w-full" disabled={loading || !phone}>
            {loading ? <Loader size={16} /> : 'Request code'}
          </Button>

          {error && <Alert tone="error">{error}</Alert>}
        </form>

        <p className="mt-8 text-center text-xs leading-relaxed text-[var(--color-paper-faint)]">
          Don&apos;t have an account? Ask your dispatch team for a login link.
        </p>
      </div>
    </div>
  )
}

export default DriverLogin
