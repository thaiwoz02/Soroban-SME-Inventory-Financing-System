'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';

const smeLinks = [
  { href: '/dashboard', label: 'Dashboard', icon: '▦' },
  { href: '/dashboard/inventory', label: 'Inventory', icon: '📦' },
  { href: '/dashboard/loans', label: 'My Loans', icon: '💳' },
  { href: '/dashboard/credit', label: 'Credit Score', icon: '📊' },
];

const lenderLinks = [
  { href: '/dashboard', label: 'Dashboard', icon: '▦' },
  { href: '/dashboard/marketplace', label: 'Marketplace', icon: '🏪' },
  { href: '/dashboard/portfolio', label: 'Portfolio', icon: '💼' },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, clearAuth } = useAuthStore();

  const links = user?.role === 'lender' ? lenderLinks : smeLinks;

  return (
    <aside className="flex h-full w-64 flex-col border-r border-slate-200 bg-white">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2 border-b border-slate-200 px-6">
        <span className="text-xl font-bold text-brand-700">⬡ SME Finance</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span>{link.icon}</span>
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* User footer */}
      <div className="border-t border-slate-200 p-4">
        <div className="mb-2">
          <p className="text-sm font-medium text-slate-900 truncate">{user?.company_name}</p>
          <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          <span className="mt-1 inline-block rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-700 capitalize">
            {user?.role}
          </span>
        </div>
        <button
          onClick={clearAuth}
          className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 transition-colors"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
