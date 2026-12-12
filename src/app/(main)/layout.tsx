"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { AuthGate } from "@/components/AuthGate";

function MainLayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const shell = !pathname.endsWith("/cook");

  return <AuthGate shell={shell}>{children}</AuthGate>;
}

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <MainLayoutInner>{children}</MainLayoutInner>
    </Suspense>
  );
}
