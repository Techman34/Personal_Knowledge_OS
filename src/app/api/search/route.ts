import { NextResponse } from "next/server";
import { z } from "zod";
import { answerWithSources, embedTexts } from "@/lib/ai/openai";
import { createClient } from "@/lib/supabase/server";
import type { SearchSource } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const searchSchema = z.object({
  query: z.string().min(2).max(1000)
});

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = searchSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Ask a longer question." }, { status: 400 });

  try {
    const [embedding] = await embedTexts([parsed.data.query]);
    const { data: sources, error } = await supabase.rpc("match_knowledge_chunks", {
      query_embedding: embedding,
      match_count: 8,
      similarity_threshold: 0.18
    });

    if (error) throw error;

    const { data: profile } = await supabase
      .from("profiles")
      .select("personal_context")
      .eq("id", user.id)
      .maybeSingle();

    const typedSources = (sources ?? []) as SearchSource[];
    const answer = await answerWithSources({
      query: parsed.data.query,
      sources: typedSources,
      personalContext: profile?.personal_context ?? ""
    });

    return NextResponse.json({ answer, sources: typedSources });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
