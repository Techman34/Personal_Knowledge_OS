import { NextResponse } from "next/server";
import { embedTexts, synthesizeKnowledge } from "@/lib/ai/openai";
import { chunkText } from "@/lib/ingestion/chunk";
import { extractContent, type ExtractInput } from "@/lib/ingestion/extract";
import { createClient } from "@/lib/supabase/server";
import { wordCount } from "@/lib/utils";
import type { SourceType } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const formData = await request.formData();
    const sourceType = formData.get("sourceType") as SourceType | null;
    const input = buildExtractInput(sourceType, formData);
    const extracted = await extractContent(input);

    if (wordCount(extracted.text) < 20) {
      return NextResponse.json({ error: "I need a little more text to summarize and index this source." }, { status: 400 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("personal_context")
      .eq("id", user.id)
      .maybeSingle();

    const synthesis = await synthesizeKnowledge({
      title: extracted.title,
      sourceType: extracted.sourceType,
      text: extracted.text,
      personalContext: profile?.personal_context ?? ""
    });

    const chunks = chunkText(extracted.text);
    const embeddings = await embedTexts(chunks);

    const { data: item, error: itemError } = await supabase
      .from("knowledge_items")
      .insert({
        user_id: user.id,
        title: synthesis.title,
        source_type: extracted.sourceType,
        source_url: extracted.sourceUrl,
        summary: synthesis.summary,
        key_learnings: synthesis.keyLearnings,
        personal_applications: synthesis.personalApplications,
        tags: synthesis.tags,
        word_count: wordCount(extracted.text)
      })
      .select("id,title,source_type,source_url,summary,key_learnings,personal_applications,tags,word_count,created_at")
      .single();

    if (itemError) throw itemError;

    const chunkRows = chunks.map((content, index) => ({
      item_id: item.id,
      user_id: user.id,
      chunk_index: index,
      content,
      embedding: embeddings[index],
      metadata: {
        title: item.title,
        sourceType: item.source_type
      }
    }));

    const { error: chunkError } = await supabase.from("knowledge_chunks").insert(chunkRows);
    if (chunkError) throw chunkError;

    return NextResponse.json({ item });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to ingest that source.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function buildExtractInput(sourceType: SourceType | null, formData: FormData): ExtractInput {
  if (sourceType === "youtube") {
    const url = formData.get("url");
    if (typeof url !== "string" || !url.trim()) throw new Error("Add a YouTube URL first.");
    return { sourceType, url: url.trim() };
  }

  if (sourceType === "article") {
    const url = formData.get("url");
    if (typeof url !== "string" || !url.trim()) throw new Error("Add an article URL first.");
    return { sourceType, url: url.trim() };
  }

  if (sourceType === "file") {
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new Error("Choose a file first.");
    return { sourceType, file };
  }

  const text = formData.get("text");
  const title = formData.get("title");
  if (typeof text !== "string" || !text.trim()) throw new Error("Paste some text first.");
  return {
    sourceType: "note",
    text: text.trim(),
    title: typeof title === "string" ? title : undefined
  };
}
