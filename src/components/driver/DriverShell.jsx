import { NavLink, Outlet } from 'react-router';
import { Bike, MapPin, User } from 'lucide-react';
import { ROUTES } from '../../lib/routes';

const DriverShell = () => {
  return (
    <div className="min-h-dvh bg-[var(--color-ink)] pb-[max(1rem,env(safe-area-inset-bottom))] text-[var(--color-paper)]">
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--color-border-subtle)] bg-[var(--color-ink)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-2xl grid-cols-3 px-3 py-2">
          <NavLink
            to={ROUTES.driverHome}
            end
            className={({ isActive }) =>
              `flex min-h-12 flex-col items-center justify-center gap-1 text-xs font-medium ${
                isActive ? 'text-[var(--color-route-cyan)]' : 'text-[var(--color-paper-dim)]'
              }`
            }
          >
            <Bike size={18} />
            Home
          </NavLink>
          <NavLink
            to={ROUTES.driverRoutes}
            className={({ isActive }) =>
              `flex min-h-12 flex-col items-center justify-center gap-1 text-xs font-medium ${
                isActive ? 'text-[var(--color-route-cyan)]' : 'text-[var(--color-paper-dim)]'
              }`
            }
          >
            <MapPin size={18} />
            Routes
          </NavLink>
          <NavLink
            to={ROUTES.driverProfile}
            className={({ isActive }) =>
              `flex min-h-12 flex-col items-center justify-center gap-1 text-xs font-medium ${
                isActive ? 'text-[var(--color-route-cyan)]' : 'text-[var(--color-paper-dim)]'
              }`
            }
          >
            <User size={18} />
            Profile
          </NavLink>
        </div>
      </nav>

      <div className="pb-20">
        <Outlet />
      </div>
    </div>
  );
};

export default DriverShell;
