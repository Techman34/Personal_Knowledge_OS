import OpenAI from "openai";
import type { SearchSource, Synthesis } from "@/lib/types";
import { clampText } from "@/lib/utils";

const SUMMARY_MODEL = process.env.OPENAI_SUMMARY_MODEL || "gpt-5.2";
const EMBEDDING_MODEL = process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small";

function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

export async function embedTexts(texts: string[]) {
  const client = getClient();
  const response = await client.embeddings.create({
    model: EMBEDDING_MODEL,
    input: texts
  });

  return response.data.map((item) => item.embedding);
}

export async function synthesizeKnowledge(params: {
  title: string;
  sourceType: string;
  text: string;
  personalContext: string;
}): Promise<Synthesis> {
  const client = getClient();
  const response = await client.responses.create({
    model: SUMMARY_MODEL,
    input: [
      {
        role: "system",
        content:
          "You distill knowledge for a private personal knowledge base. Return only valid JSON with keys: title, summary, keyLearnings, personalApplications, tags."
      },
      {
        role: "user",
        content: `Source title: ${params.title}
Source type: ${params.sourceType}
Personal context:
${params.personalContext || "No personal context saved yet."}

Extract the critical learnings, remove fluff, and connect the material to the user's likely projects, interests, decisions, or habits when there is a genuine correlation. Avoid forcing weak connections.

Content:
${clampText(params.text, 32000)}`
      }
    ]
  });

  return parseSynthesis(response.output_text, params.title);
}

export async function answerWithSources(params: {
  query: string;
  sources: SearchSource[];
  personalContext: string;
}) {
  const client = getClient();
  const sourceText = params.sources
    .map(
      (source, index) =>
        `[${index + 1}] ${source.title} (${Math.round(source.similarity * 100)}% match)\n${clampText(source.content, 1400)}`
    )
    .join("\n\n");

  const response = await client.responses.create({
    model: SUMMARY_MODEL,
    input: [
      {
        role: "system",
        content:
          "Answer questions against a private personal knowledge base. Use the supplied sources, cite them inline like [1], and add practical personal application only when supported by the source or user context."
      },
      {
        role: "user",
        content: `Question: ${params.query}

Personal context:
${params.personalContext || "No personal context saved yet."}

Sources:
${sourceText || "No matching sources."}`
      }
    ]
  });

  return response.output_text.trim();
}

function parseSynthesis(raw: string, fallbackTitle: string): Synthesis {
  try {
    const parsed = JSON.parse(raw) as Partial<Synthesis>;
    return {
      title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : fallbackTitle,
      summary: typeof parsed.summary === "string" ? parsed.summary : "",
      keyLearnings: sanitizeList(parsed.keyLearnings),
      personalApplications: sanitizeList(parsed.personalApplications),
      tags: sanitizeList(parsed.tags).map((tag) => tag.toLowerCase().replace(/^#/, "")).slice(0, 8)
    };
  } catch {
    return {
      title: fallbackTitle,
      summary: raw.trim(),
      keyLearnings: [],
      personalApplications: [],
      tags: []
    };
  }
}

function sanitizeList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 12) : [];
}
