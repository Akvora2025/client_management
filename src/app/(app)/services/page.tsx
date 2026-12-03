import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { ServicesManager } from "@/components/services/services-manager";
import { buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { listServicesWithUsage } from "@/lib/queries";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Services" };
export const dynamic = "force-dynamic";

export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, services, settings] = await Promise.all([
    searchParams,
    listServicesWithUsage(),
    getSettings(),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Services"
        description="Your service catalog. Prices here are defaults — each client can have their own."
        actions={
          <Link
            href="/services?new=1"
            className={buttonClass({ variant: "default", size: "sm" })}
          >
            <Plus />
            Add service
          </Link>
        }
      />

      <ServicesManager
        key={params.new === "1" ? "create" : "list"}
        services={services}
        currency={settings.currency}
        initialNew={params.new === "1"}
      />
    </div>
  );
}
