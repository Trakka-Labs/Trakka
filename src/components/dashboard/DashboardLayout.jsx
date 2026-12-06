import { useEffect, useState } from 'react'
import { Outlet, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { DesktopSidebar, MobileDrawer } from './Sidebar'
import Topbar from './Topbar'
import Breadcrumbs from '../ui/Breadcrumbs'
import CoachTour from './CoachTour'
import Loader from '../ui/Loader'
import { getCurrentAccount } from '../../lib/api'
import { queryKeys } from '../../lib/queryClient'
import { ROUTES } from '../../lib/routes'
import useOnboarding from '../../hooks/useOnboarding'

export default function DashboardLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const navigate = useNavigate()
  const onboarding = useOnboarding()
  const {
    data: session,
    isError,
  } = useQuery({
    queryKey: queryKeys.account,
    queryFn: getCurrentAccount,
    staleTime: 60_000,
    retry: false,
  })

  useEffect(() => {
    if (!session) return
    if (!session.setupComplete) navigate(ROUTES.companySetup, { replace: true })
  }, [session, navigate])

  useEffect(() => {
    if (isError) navigate(ROUTES.businessLogin, { replace: true })
  }, [isError, navigate])

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-ink)]">
        <Loader size={28} />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-[var(--color-ink)]">
      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <DesktopSidebar />

      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:ml-64">
        <Topbar companyName={session.companyName} onMenuClick={() => setDrawerOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
          <Breadcrumbs className="mb-4" />
          <Outlet context={{ session, onboarding }} />
        </main>
      </div>
      <CoachTour status={onboarding.status} onFinish={onboarding.markTourSeen} />
    </div>
  )
}
