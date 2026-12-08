"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/providers";
import { Login } from "@/components/login";

const NAV = [
  { href: "/today", label: "Today" },
  { href: "/map", label: "Map & stock" },
  { href: "/pipeline", label: "Pipeline" },
  { href: "/tasks", label: "Tasks" },
  { href: "/reports", label: "Reports" },
  { href: "/automations", label: "Automations" },
  { href: "/brand-video", label: "Brand video" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const pathname = usePathname();

  if (!user) return <Login />;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-[3px] border-quay-yellow bg-quay-blue px-4 py-2 text-white">
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold uppercase tracking-[0.18em]">Commercial</span>
          <span className="h-6 w-px bg-white/30" />
          <Image src="/quay1-logo.png" alt="Quay 1" width={120} height={34} className="h-8 w-auto" />
        </div>
        {/* Quick add: one tap away for brokers cold-walking a street. Always visible, including on mobile. */}
        <Link
          href="/quick-add"
          className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm font-bold shadow-sm transition ${
            pathname.startsWith("/quick-add")
              ? "border-quay-yellow bg-quay-yellow text-quay-navy"
              : "border-quay-yellow bg-quay-yellow text-quay-navy hover:brightness-105"
          }`}
        >
          + Quick add
        </Link>
        <nav className="order-5 flex w-full gap-1 overflow-x-auto md:order-none md:w-auto">
          {NAV.map((n) => {
            const active = pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium ${
                  active ? "bg-white/20 font-semibold text-white" : "text-quay-light-blue hover:bg-white/10 hover:text-white"
                }`}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden text-right text-xs leading-tight sm:block">
            <b className="block font-semibold">{user.name}</b>
            <span className="text-white/70">{user.email}</span>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold text-white" style={{ background: user.color }}>
            {user.name[0]}
          </span>
          <button onClick={signOut} className="text-xs text-white/60 hover:text-white">Sign out</button>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
