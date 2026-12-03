import Link from "next/link";
import { UserRoundX } from "lucide-react";

import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-surface-2 text-muted-foreground">
        <UserRoundX className="size-6" />
      </span>
      <h1 className="mt-4 text-xl font-semibold tracking-tight">
        We couldn&apos;t find that
      </h1>
      <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
        The page or client you are looking for may have been removed or the link
        is incorrect.
      </p>
      <div className="mt-5 flex items-center gap-2">
        <Link
          href="/dashboard"
          className={buttonClass({ variant: "outline", size: "sm" })}
        >
          Go to dashboard
        </Link>
        <Link href="/clients" className={buttonClass({ size: "sm" })}>
          View clients
        </Link>
      </div>
    </div>
  );
}
