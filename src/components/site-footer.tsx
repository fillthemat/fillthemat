import Link from "next/link";
import { COMPANY } from "@/lib/company";

export function SiteFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-2xl flex-col gap-2 px-6 py-8 text-sm text-page-500">
      <nav className="flex flex-wrap gap-4">
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/data-deletion">Data deletion</Link>
        <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
      </nav>
      <p>
        © {new Date().getFullYear()} {COMPANY.legalName}
        {COMPANY.address ? ` · ${COMPANY.address}` : ""}
      </p>
    </footer>
  );
}
