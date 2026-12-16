import React from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { BookOpen, Home, Library, LifeBuoy, User, WifiOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

const PRIMARY_TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/vault', label: 'Vault', icon: Library, end: false },
  { to: '/commons', label: 'Commons', icon: BookOpen, end: false },
  { to: '/support', label: 'Support', icon: LifeBuoy, end: false },
  { to: '/profile', label: 'Profile', icon: User, end: false },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useApp();
  const isOnline = useOnlineStatus();
  const location = useLocation();

  const isPrivilegedRoute =
    location.pathname.startsWith('/admin') || location.pathname.startsWith('/welfare');

  const initials = (currentUser?.fullName || 'RA')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const privilegedLink = (() => {
    if (!currentUser) return null;
    if (isPrivilegedRoute) {
      return { to: '/', label: 'Home' };
    }
    if (currentUser.roles.includes('welfare_officer') && !currentUser.roles.includes('admin')) {
      return { to: '/welfare', label: 'Welfare Overview' };
    }
    if (currentUser.roles.includes('admin')) {
      return { to: '/admin', label: 'Administration' };
    }
    return null;
  })();

  return (
    <div className="min-h-screen bg-white text-[#202938] flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex h-13 md:h-15 max-w-5xl items-center justify-between gap-3 sm:gap-8 px-4 sm:px-6">
          <Link
            to="/"
            className="font-serif text-lg sm:text-xl font-bold tracking-tight text-[#102340] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#94701E]"
          >
            RAC Ally
          </Link>

          <nav
            aria-label="Primary campus navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {PRIMARY_TABS.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `relative py-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#94701E] ${
                    isActive
                      ? 'text-[#102340] font-semibold'
                      : 'text-[#5F6B7A] hover:text-[#102340]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{tab.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#C8A95B]"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {privilegedLink && (
              <Link
                to={privilegedLink.to}
                className="hidden sm:inline-flex min-h-[36px] items-center justify-center border border-[#E5E7EB] bg-white px-3 py-1 text-xs font-medium text-[#102340] rounded-md hover:border-[#C8A95B] whitespace-nowrap"
              >
                {privilegedLink.label}
              </Link>
            )}
            <Link
              to="/profile"
              aria-label={`Open profile for ${currentUser?.fullName || 'campus account'}`}
              title={currentUser?.fullName || 'Profile'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#C8A95B] bg-[#102340] text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#94701E]"
            >
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.fullName}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <span className="font-serif tracking-wide text-white">{initials}</span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-24 md:pb-12">{children}</main>

      {/* Offline indicator */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-md items-center gap-2.5 rounded-md border border-[#C8A95B] bg-[#102340] px-4 py-2.5 text-xs text-white md:bottom-6"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-[#C8A95B]" />
          <span>Offline connection. Live campus data requires an internet connection.</span>
        </div>
      )}

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5E7EB] bg-white py-6 pb-24 md:pb-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p className="font-serif text-base font-bold text-[#102340]">RAC Ally</p>
            <p className="text-xs text-[#5F6B7A]">Your campus. Your community. Your ally.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#5F6B7A]">
            <Link to="/vault" className="hover:text-[#102340]">
              Academic Resources
            </Link>
            <Link to="/commons" className="hover:text-[#102340]">
              Commons
            </Link>
            <Link to="/support" className="hover:text-[#102340]">
              Support
            </Link>
            <Link to="/profile" className="hover:text-[#102340]">
              Profile
            </Link>
            {currentUser?.roles.includes('admin') && (
              <Link to="/admin" className="hover:text-[#102340]">
                Administration
              </Link>
            )}
            {currentUser?.roles.includes('welfare_officer') && (
              <Link to="/welfare" className="hover:text-[#102340]">
                Welfare Overview
              </Link>
            )}
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      {currentUser && (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E5E7EB] bg-white pb-safe md:hidden"
        >
          <div className="grid h-[58px] grid-cols-5 items-center">
            {PRIMARY_TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    `flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[10px] sm:text-[11px] font-medium transition-colors ${
                      isActive ? 'text-[#102340]' : 'text-[#5F6B7A]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`h-[18px] w-[18px] ${
                          isActive ? 'text-[#102340]' : 'text-[#5F6B7A]'
                        }`}
                        strokeWidth={isActive ? 2.2 : 1.65}
                      />
                      <span
                        className={`max-w-full truncate leading-none ${
                          isActive ? 'font-semibold text-[#102340]' : ''
                        }`}
                      >
                        {tab.label}
                      </span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
