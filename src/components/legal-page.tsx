import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { COMPANY } from "@/lib/company";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 py-16 [&_a]:underline [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:text-page-300 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1 [&_ul]:text-page-300">
        <p className="text-sm tracking-eyebrow text-page-500 uppercase">{COMPANY.brand}</p>
        <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-page-500">Last updated {COMPANY.legalUpdatedAt}</p>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
