import { NextRequest, NextResponse } from "next/server";
import { getAuthedUserId } from "@/lib/supabase/requireUser";

export async function POST(req: NextRequest) {
  const userId = await getAuthedUserId(req);
  if (!userId) {
    return NextResponse.json({ valid: false, error: "Non authentifié" }, { status: 401 });
  }

  const { apiKey } = (await req.json()) as { apiKey: string };
  if (!apiKey?.trim()) {
    return NextResponse.json({ valid: false, error: "Clé vide" }, { status: 400 });
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": apiKey.trim(), "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: "claude-haiku-5-5",
      max_tokens: 1,
      messages: [{ role: "user", content: "." }],
    }),
  });

  if (res.status === 401 || res.status === 403) {
    return NextResponse.json({ valid: false, error: "Clé invalide" });
  }
  const data = await res.json();
  if (res.status === 400 && JSON.stringify(data).toLowerCase().includes("credit balance")) {
    return NextResponse.json({ valid: false, error: "Crédit insuffisant sur ce compte" });
  }
  if (!res.ok) {
    return NextResponse.json({ valid: false, error: "Échec de la vérification" });
  }
  return NextResponse.json({ valid: true });
}
