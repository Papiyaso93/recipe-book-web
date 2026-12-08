"use client";

import { usePathname } from "next/navigation";
import { AuthGate } from "@/components/AuthGate";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const shell = !pathname.endsWith("/cook");

  return <AuthGate shell={shell}>{children}</AuthGate>;
}
