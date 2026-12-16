import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { COMPANY } from "@/lib/company";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between md:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
          <Logo className="text-foreground" />
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Terms
            </Link>
            <Link href="/data-deletion" className="hover:text-foreground">
              Data deletion
            </Link>
            <a href={`mailto:${COMPANY.email}`} className="hover:text-foreground">
              {COMPANY.email}
            </a>
          </nav>
        </div>
        <p>
          © {new Date().getFullYear()} {COMPANY.legalName}
          {COMPANY.address ? ` · ${COMPANY.address}` : ""}
        </p>
      </div>
    </footer>
  );
}
