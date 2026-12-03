"use client";

import Image from "next/image";
import { useData, useAuth } from "@/components/providers";

/** Split-screen login. Account cards restricted to the Quay 1 workspace. */
export function Login() {
  const { users } = useData();
  const { signIn } = useAuth();
  const brokers = users.filter((u) => u.isBroker).slice(0, 4);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <div className="flex flex-1 flex-col justify-end border-b-4 border-quay-yellow bg-gradient-to-br from-quay-blue via-quay-blue-dark to-quay-navy p-10 text-white md:border-b-0 md:border-r-[6px] md:p-16">
        <div>
          <Image src="/quay1-logo.png" alt="Quay 1 International Realty" width={220} height={130} className="mb-8 h-14 w-auto rounded" />
          <div className="mb-4 text-sm font-bold uppercase tracking-[0.2em] text-quay-yellow">Commercial Division</div>
          <h1 className="mb-5 max-w-[11ch] text-4xl font-extrabold uppercase leading-tight tracking-tight md:text-5xl">
            Every building, owner and lease on the book. In one place.
          </h1>
          <p className="max-w-[46ch] text-base leading-relaxed text-quay-light-blue">
            The Quay 1 commercial platform for brokers and principals across the Cape Town northern suburbs.
          </p>
        </div>
        <div className="mt-10 text-xs text-white/60">Quay 1 International Realty, Restricted workspace</div>
      </div>

      <div className="flex flex-1 items-center justify-center bg-surface-2 p-8">
        <div className="w-full max-w-[420px]">
          <h2 className="mb-2 text-3xl font-extrabold uppercase tracking-tight text-quay-navy">Sign in</h2>
          <p className="mb-6 text-sm text-muted">Choose your Quay 1 Google Workspace account.</p>
          <div className="flex flex-col gap-3">
            {brokers.map((u) => (
              <button
                key={u.id}
                onClick={() => signIn(u)}
                className="flex items-center gap-4 rounded-xl2 border border-line bg-surface p-4 text-left transition hover:border-quay-blue hover:shadow-md"
              >
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full font-bold text-white" style={{ background: u.color }}>
                  {u.name[0]}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[15px] font-semibold text-quay-navy">{u.name}</b>
                  <span className="text-[13px] text-muted">{u.email}</span>
                </span>
                <span className="flex-none text-sm font-bold text-quay-blue">Continue</span>
              </button>
            ))}
          </div>
          <div className="mt-6 flex items-start gap-3 rounded-xl2 border border-[#d7e0f1] bg-quay-light-blue/20 p-4 text-[13px] leading-relaxed text-ink">
            <span className="mt-1 h-2.5 w-2.5 flex-none rounded-full bg-quay-yellow" />
            <span>Only <b>@quay1.co.za</b> accounts are permitted. Personal Gmail and other domains are blocked.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
