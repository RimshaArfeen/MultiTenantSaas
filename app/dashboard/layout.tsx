// app/dashboard/layout.tsx
'use client';

import { useState, useEffect, type ElementType } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';

import {
     Bars3Icon,
     XMarkIcon,
     PlusIcon,
     ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline';
import {
     HomeIcon,
     DocumentTextIcon,
     UserGroupIcon,
} from '@heroicons/react/24/solid';

interface NavItem {
     name: string;
     href: string;
     icon: ElementType;
}

const NAVIGATION: NavItem[] = [
     { name: 'Home', href: '/dashboard', icon: HomeIcon },
     { name: 'Invoices', href: '/dashboard/invoices', icon: DocumentTextIcon },
     { name: 'Clients', href: '/dashboard/clients', icon: UserGroupIcon },
];

const QUICK_ACTIONS = [
     { name: 'New invoice', href: '/dashboard/invoices/new' },
     { name: 'Add client', href: '/dashboard/clients' },
];

// Home must match exactly; the others also match nested pages
const isActive = (pathname: string, href: string) =>
     href === '/dashboard' ? pathname === href : pathname.startsWith(href);

function getPageTitle(pathname: string) {
     if (pathname.startsWith('/dashboard/invoices/new')) return 'New invoice';
     return NAVIGATION.find((item) => isActive(pathname, item.href))?.name ?? 'Dashboard';
}

const Spinner = () => (
     <div className="min-h-screen flex items-center justify-center bg-bg-page">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-accent border-t-transparent" />
     </div>
);

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
     const pathname = usePathname();
     const router = useRouter();
     const { data: session, status } = useSession();
     const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

     // If the session ends, go to the login page
     useEffect(() => {
          if (status === 'unauthenticated') router.push('/auth?mode=signin');
     }, [status, router]);

     // Close the mobile menu after navigating
     useEffect(() => {
          setIsMobileMenuOpen(false);
     }, [pathname]);

     // Close the mobile menu with Esc
     useEffect(() => {
          const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsMobileMenuOpen(false);
          window.addEventListener('keydown', onKey);
          return () => window.removeEventListener('keydown', onKey);
     }, []);

     if (status === 'loading' || status === 'unauthenticated') return <Spinner />;

     const name = session?.user?.name || 'User';
     const initials = name
          .split(' ')
          .map((part) => part[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();

     return (
          <div className="flex h-dvh overflow-hidden bg-bg-page">
               {/* Sidebar */}
               <aside
                    aria-label="Sidebar"
                    className={`
                         fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col
                         border-r border-border-default bg-bg-surface
                         transition-transform duration-300 ease-in-out
                         lg:static lg:translate-x-0
                         ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
                    `}
               >
                    {/* Branding */}
                    <div className="flex items-center justify-between border-b border-border-subtle px-6 py-5">
                         <Link href="/dashboard" className="text-font-size-headline font-bold tracking-tight text-text-primary">
                              MultiTenant<span className="text-accent">SaaS</span>
                         </Link>
                         <button
                              onClick={() => setIsMobileMenuOpen(false)}
                              aria-label="Close menu"
                              className="rounded-lg p-1.5 transition-colors hover:bg-bg-subtle lg:hidden"
                         >
                              <XMarkIcon className="h-5 w-5 text-text-muted" />
                         </button>
                    </div>

                    <nav className="flex-1 space-y-6 overflow-y-auto px-4 py-5" aria-label="Main navigation">
                         {/* Main links */}
                         <div className="space-y-1">
                              {NAVIGATION.map((item) => {
                                   const active = isActive(pathname, item.href);
                                   return (
                                        <Link
                                             key={item.href}
                                             href={item.href}
                                             aria-current={active ? 'page' : undefined}
                                             className={`group flex items-center rounded-lg px-3 py-2.5 text-font-size-ui font-medium transition-colors ${active
                                                       ? 'bg-accent-muted text-accent'
                                                       : 'text-text-body hover:bg-bg-subtle hover:text-text-primary'
                                                  }`}
                                        >
                                             <item.icon
                                                  className={`mr-3 h-5 w-5 shrink-0 ${active ? 'text-accent' : 'text-text-muted group-hover:text-text-body'
                                                       }`}
                                             />
                                             {item.name}
                                        </Link>
                                   );
                              })}
                         </div>

                         {/* Quick actions */}
                         <div className="space-y-1 border-t border-border-subtle pt-5">
                              <p className="px-3 pb-1 text-font-size-caption font-medium uppercase tracking-wide text-text-muted">
                                   Quick actions
                              </p>
                              {QUICK_ACTIONS.map((action) => (
                                   <Link
                                        key={action.name}
                                        href={action.href}
                                        className="flex items-center rounded-lg px-3 py-2.5 text-font-size-ui text-text-body transition-colors hover:bg-bg-subtle hover:text-text-primary"
                                   >
                                        <PlusIcon className="mr-3 h-5 w-5 text-text-muted" />
                                        {action.name}
                                   </Link>
                              ))}
                         </div>
                    </nav>

                    {/* User + logout */}
                    <div className="border-t border-border-default bg-bg-subtle p-4">
                         <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-font-size-ui font-medium text-text-inverse">
                                   {initials}
                              </div>
                              <div className="min-w-0 flex-1">
                                   <p className="truncate text-font-size-ui font-medium text-text-primary">{name}</p>
                                   <p className="truncate text-font-size-caption text-text-muted">
                                        {session?.user?.email}
                                   </p>
                              </div>
                              <button
                                   onClick={() => signOut({ callbackUrl: '/auth?mode=signin' })}
                                   aria-label="Log out"
                                   title="Log out"
                                   className="rounded-lg p-2 text-text-muted transition-colors hover:bg-bg-card hover:text-red-600"
                              >
                                   <ArrowRightOnRectangleIcon className="h-5 w-5" />
                              </button>
                         </div>
                    </div>
               </aside>

               {/* Main */}
               <div className="flex min-w-0 flex-1 flex-col">
                    <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-border-default bg-bg-page/80 px-4 py-4 backdrop-blur-md sm:px-6">
                         <button
                              onClick={() => setIsMobileMenuOpen(true)}
                              aria-label="Open menu"
                              className="rounded-lg p-2 transition-colors hover:bg-bg-subtle lg:hidden"
                         >
                              <Bars3Icon className="h-6 w-6 text-text-body" />
                         </button>
                         <h1 className="text-font-size-headline font-semibold text-text-primary">
                              {getPageTitle(pathname)}
                         </h1>
                    </header>

                    <main className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</main>
               </div>

               {/* Mobile overlay */}
               {isMobileMenuOpen && (
                    <div
                         className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm lg:hidden"
                         onClick={() => setIsMobileMenuOpen(false)}
                         aria-hidden="true"
                    />
               )}
          </div>
     );
}