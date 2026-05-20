import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";
import mammoth from "mammoth";
import pdf from "pdf-parse";
import { YoutubeTranscript } from "youtube-transcript";
import type { SourceType } from "@/lib/types";

export type ExtractInput =
  | { sourceType: "youtube"; url: string }
  | { sourceType: "article"; url: string }
  | { sourceType: "note"; text: string; title?: string }
  | { sourceType: "file"; file: File };

export type ExtractedContent = {
  title: string;
  text: string;
  sourceUrl: string | null;
  sourceType: SourceType;
};

export async function extractContent(input: ExtractInput): Promise<ExtractedContent> {
  if (input.sourceType === "youtube") return extractYouTube(input.url);
  if (input.sourceType === "article") return extractArticle(input.url);
  if (input.sourceType === "file") return extractFile(input.file);

  return {
    title: input.title?.trim() || "Untitled note",
    text: input.text.trim(),
    sourceUrl: null,
    sourceType: "note"
  };
}

async function extractYouTube(url: string): Promise<ExtractedContent> {
  const transcript = await YoutubeTranscript.fetchTranscript(url);
  const text = transcript.map((part) => part.text).join(" ").replace(/\s+/g, " ").trim();

  if (!text) {
    throw new Error("No transcript was found for that YouTube video.");
  }

  return {
    title: `YouTube: ${new URL(url).hostname}`,
    text,
    sourceUrl: url,
    sourceType: "youtube"
  };
}

async function extractArticle(url: string): Promise<ExtractedContent> {
  const response = await fetch(url, {
    headers: {
      "user-agent": "Personal Knowledge OS/0.1"
    }
  });

  if (!response.ok) {
    throw new Error(`Unable to fetch article (${response.status}).`);
  }

  const html = await response.text();
  const dom = new JSDOM(html, { url });
  const article = new Readability(dom.window.document).parse();

  const text = article?.textContent?.replace(/\s+\n/g, "\n").trim();
  if (!text) throw new Error("Unable to extract readable article text.");

  return {
    title: article?.title || new URL(url).hostname,
    text,
    sourceUrl: url,
    sourceType: "article"
  };
}

async function extractFile(file: File): Promise<ExtractedContent> {
  const extension = file.name.split(".").pop()?.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());

  if (extension === "pdf") {
    const parsed = await pdf(buffer);
    return {
      title: file.name,
      text: parsed.text.trim(),
      sourceUrl: null,
      sourceType: "file"
    };
  }

  if (extension === "docx") {
    const parsed = await mammoth.extractRawText({ buffer });
    return {
      title: file.name,
      text: parsed.value.trim(),
      sourceUrl: null,
      sourceType: "file"
    };
  }

  if (["txt", "md", "csv", "json"].includes(extension ?? "")) {
    return {
      title: file.name,
      text: buffer.toString("utf8").trim(),
      sourceUrl: null,
      sourceType: "file"
    };
  }

  throw new Error("Supported files for v1 are PDF, DOCX, TXT, Markdown, CSV, and JSON.");
}
