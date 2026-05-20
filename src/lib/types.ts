export type SourceType = "youtube" | "article" | "file" | "note";

export type KnowledgeItem = {
  id: string;
  title: string;
  source_type: SourceType;
  source_url: string | null;
  summary: string;
  key_learnings: string[];
  personal_applications: string[];
  tags: string[];
  word_count: number;
  created_at: string;
};

export type SearchSource = {
  chunk_id: string;
  item_id: string;
  title: string;
  source_type: SourceType;
  source_url: string | null;
  content: string;
  similarity: number;
};

export type Synthesis = {
  title: string;
  summary: string;
  keyLearnings: string[];
  personalApplications: string[];
  tags: string[];
};
