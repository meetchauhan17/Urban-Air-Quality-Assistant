"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Callout } from "@/components/ui";
import { useAppState } from "@/components/shell/AppStateProvider";

export function RequireProfile({ children }: { children: React.ReactNode }) {
  const { hasProfile } = useAppState();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!hasProfile) {
      router.replace(`/setup?from=${encodeURIComponent(pathname || "/today")}`);
    }
  }, [hasProfile, router, pathname]);

  if (!hasProfile) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-ink">
          Personalise your profile first
        </h1>
        <Callout tone="info" title="Redirecting to Setup">
          <p>
            Taking you to the 4-step household setup so advice matches your
            family, home, and daily commute.{" "}
            <Link href="/setup" className="font-semibold underline">
              Go to Setup now
            </Link>
            .
          </p>
        </Callout>
      </div>
    );
  }

  return <>{children}</>;
}
