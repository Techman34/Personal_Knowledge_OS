"use client";

import { useMemo, useState } from "react";
import {
  BookOpen,
  Brain,
  FileText,
  LinkIcon,
  Loader2,
  LogOut,
  PlaySquare,
  Search,
  Sparkles,
  Upload,
  UserRound
} from "lucide-react";
import type { KnowledgeItem, SearchSource, SourceType } from "@/lib/types";

type Props = {
  userEmail: string | null;
  displayName: string;
  initialItems: KnowledgeItem[];
  initialPersonalContext: string;
  setupReady?: boolean;
};

const sourceOptions: Array<{ id: SourceType; label: string; icon: React.ElementType }> = [
  { id: "youtube", label: "YouTube", icon: PlaySquare },
  { id: "article", label: "Article", icon: LinkIcon },
  { id: "file", label: "File", icon: Upload },
  { id: "note", label: "Paste", icon: FileText }
];

export default function KnowledgeOS({
  userEmail,
  displayName,
  initialItems,
  initialPersonalContext,
  setupReady = true
}: Props) {
  const [items, setItems] = useState(initialItems);
  const [selectedSource, setSelectedSource] = useState<SourceType>("youtube");
  const [url, setUrl] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteText, setNoteText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [personalContext, setPersonalContext] = useState(initialPersonalContext);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<SearchSource[]>([]);
  const [busy, setBusy] = useState<"ingest" | "search" | "profile" | null>(null);
  const [message, setMessage] = useState("");

  const latestItem = items[0];
  const itemCountLabel = useMemo(() => `${items.length} source${items.length === 1 ? "" : "s"}`, [items.length]);

  async function ingest() {
    setBusy("ingest");
    setMessage("");

    const formData = new FormData();
    formData.set("sourceType", selectedSource);
    if (selectedSource === "youtube" || selectedSource === "article") formData.set("url", url);
    if (selectedSource === "note") {
      formData.set("title", noteTitle);
      formData.set("text", noteText);
    }
    if (selectedSource === "file" && file) formData.set("file", file);

    const response = await fetch("/api/ingest", {
      method: "POST",
      body: formData
    });
    const payload = await response.json();
    setBusy(null);

    if (!response.ok) {
      setMessage(payload.error ?? "Ingestion failed.");
      return;
    }

    setItems((current) => [payload.item, ...current]);
    setUrl("");
    setNoteTitle("");
    setNoteText("");
    setFile(null);
    setMessage("Added to your knowledge base.");
  }

  async function searchKnowledge(event?: React.FormEvent) {
    event?.preventDefault();
    if (!query.trim()) return;
    setBusy("search");
    setMessage("");

    const response = await fetch("/api/search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query })
    });
    const payload = await response.json();
    setBusy(null);

    if (!response.ok) {
      setMessage(payload.error ?? "Search failed.");
      return;
    }

    setAnswer(payload.answer);
    setSources(payload.sources ?? []);
  }

  async function saveProfile() {
    setBusy("profile");
    setMessage("");
    const response = await fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ personalContext, displayName })
    });
    setBusy(null);
    setMessage(response.ok ? "Personal context saved." : "Unable to save personal context.");
  }

  if (!setupReady) {
    return (
      <main className="app-shell signed-out">
        <section className="signin-panel">
          <div className="brand-mark">
            <Brain size={32} />
          </div>
          <h1>Personal Knowledge OS</h1>
          <p>Add your Supabase and OpenAI environment variables, then restart the dev server to unlock sign-in, ingestion, and search.</p>
          <code className="setup-code">.env.local</code>
        </section>
      </main>
    );
  }

  if (!userEmail) {
    return (
      <main className="app-shell signed-out">
        <section className="signin-panel">
          <div className="brand-mark">
            <Brain size={32} />
          </div>
          <h1>Personal Knowledge OS</h1>
          <p>Sign in with Google to keep your library private, cloud-backed, and available across devices.</p>
          <a className="primary-button" href="/api/auth/sign-in">
            <UserRound size={18} />
            Continue with Google
          </a>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Personal Knowledge OS</p>
          <h1>Capture, distill, apply.</h1>
        </div>
        <form className="searchbar" onSubmit={searchKnowledge}>
          <Search size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your knowledge base..."
          />
          <button type="submit" disabled={busy === "search"}>
            {busy === "search" ? <Loader2 className="spin" size={17} /> : "Ask"}
          </button>
        </form>
        <form action="/api/auth/sign-out" method="post">
          <button className="icon-button" aria-label="Sign out" title="Sign out">
            <LogOut size={18} />
          </button>
        </form>
      </header>

      <section className="workspace">
        <aside className="left-panel">
          <div className="panel-head">
            <h2>Add Source</h2>
            <span>{itemCountLabel}</span>
          </div>

          <div className="segmented">
            {sourceOptions.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.id}
                  className={selectedSource === option.id ? "active" : ""}
                  onClick={() => setSelectedSource(option.id)}
                  type="button"
                >
                  <Icon size={16} />
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="input-zone">
            {(selectedSource === "youtube" || selectedSource === "article") && (
              <label>
                <span>{selectedSource === "youtube" ? "Video URL" : "Article URL"}</span>
                <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://..." />
              </label>
            )}

            {selectedSource === "file" && (
              <label className="file-picker">
                <Upload size={18} />
                <span>{file?.name ?? "Choose PDF, DOCX, TXT, MD, CSV, or JSON"}</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.csv,.json"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
              </label>
            )}

            {selectedSource === "note" && (
              <>
                <label>
                  <span>Title</span>
                  <input value={noteTitle} onChange={(event) => setNoteTitle(event.target.value)} />
                </label>
                <label>
                  <span>Text</span>
                  <textarea value={noteText} onChange={(event) => setNoteText(event.target.value)} rows={8} />
                </label>
              </>
            )}
          </div>

          <button className="primary-button wide" onClick={ingest} disabled={busy === "ingest"}>
            {busy === "ingest" ? <Loader2 className="spin" size={18} /> : <Sparkles size={18} />}
            Summarize and Index
          </button>

          <div className="profile-box">
            <div className="panel-head">
              <h2>Personal Context</h2>
              <button onClick={saveProfile} disabled={busy === "profile"}>
                {busy === "profile" ? <Loader2 className="spin" size={15} /> : "Save"}
              </button>
            </div>
            <textarea
              value={personalContext}
              onChange={(event) => setPersonalContext(event.target.value)}
              rows={8}
              placeholder="Projects, companies, goals, interests, patterns, skills, decisions you are working through..."
            />
          </div>
        </aside>

        <section className="output-panel">
          {message && <div className="notice">{message}</div>}

          {answer && (
            <article className="answer-block">
              <div className="section-title">
                <Search size={18} />
                <h2>Answer</h2>
              </div>
              <p>{answer}</p>
              <div className="source-grid">
                {sources.map((source, index) => (
                  <a
                    className="source-card"
                    key={source.chunk_id}
                    href={source.source_url ?? "#"}
                    target={source.source_url ? "_blank" : undefined}
                  >
                    <strong>[{index + 1}] {source.title}</strong>
                    <span>{Math.round(source.similarity * 100)}% match</span>
                  </a>
                ))}
              </div>
            </article>
          )}

          {latestItem ? (
            <KnowledgeItemView item={latestItem} />
          ) : (
            <div className="empty-state">
              <BookOpen size={34} />
              <h2>Your first source will appear here.</h2>
              <p>Add a YouTube video, article, file, or pasted note to build the first searchable memory.</p>
            </div>
          )}

          <div className="library-list">
            <div className="section-title">
              <BookOpen size={18} />
              <h2>Library</h2>
            </div>
            {items.slice(0, 8).map((item) => (
              <button key={item.id} className="library-row" onClick={() => setItems([item, ...items.filter((x) => x.id !== item.id)])}>
                <span>{item.title}</span>
                <small>{item.source_type} · {item.word_count.toLocaleString()} words</small>
              </button>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}

function KnowledgeItemView({ item }: { item: KnowledgeItem }) {
  return (
    <article className="knowledge-card">
      <div className="item-kicker">
        <span>{item.source_type}</span>
        <span>{new Date(item.created_at).toLocaleDateString()}</span>
      </div>
      <h2>{item.title}</h2>
      <p className="summary">{item.summary}</p>

      <div className="two-col">
        <ListBlock title="Critical Learnings" items={item.key_learnings} />
        <ListBlock title="Personal Applications" items={item.personal_applications} />
      </div>

      {item.tags.length > 0 && (
        <div className="tags">
          {item.tags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      )}
    </article>
  );
}

function ListBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="list-block">
      <h3>{title}</h3>
      {items.length ? (
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p>No notes yet.</p>
      )}
    </div>
  );
}
