create extension if not exists vector with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  personal_context text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.knowledge_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  source_type text not null check (source_type in ('youtube', 'article', 'file', 'note')),
  source_url text,
  summary text not null,
  key_learnings jsonb not null default '[]'::jsonb,
  personal_applications jsonb not null default '[]'::jsonb,
  tags text[] not null default '{}',
  word_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.knowledge_items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  embedding extensions.vector(1536) not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (item_id, chunk_index)
);

alter table public.profiles enable row level security;
alter table public.knowledge_items enable row level security;
alter table public.knowledge_chunks enable row level security;

create policy "Profiles are private"
  on public.profiles
  for all
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "Knowledge items are private"
  on public.knowledge_items
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Knowledge chunks are private"
  on public.knowledge_chunks
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create index if not exists knowledge_items_user_created_idx
  on public.knowledge_items (user_id, created_at desc);

create index if not exists knowledge_chunks_user_item_idx
  on public.knowledge_chunks (user_id, item_id);

create index if not exists knowledge_chunks_embedding_idx
  on public.knowledge_chunks
  using ivfflat (embedding extensions.vector_cosine_ops)
  with (lists = 100);

create or replace function public.match_knowledge_chunks(
  query_embedding extensions.vector(1536),
  match_count int default 8,
  similarity_threshold float default 0.2
)
returns table (
  chunk_id uuid,
  item_id uuid,
  title text,
  source_type text,
  source_url text,
  content text,
  similarity float
)
language sql
stable
as $$
  select
    kc.id as chunk_id,
    ki.id as item_id,
    ki.title,
    ki.source_type,
    ki.source_url,
    kc.content,
    1 - (kc.embedding <=> query_embedding) as similarity
  from public.knowledge_chunks kc
  join public.knowledge_items ki on ki.id = kc.item_id
  where kc.user_id = auth.uid()
    and ki.user_id = auth.uid()
    and 1 - (kc.embedding <=> query_embedding) >= similarity_threshold
  order by kc.embedding <=> query_embedding
  limit match_count;
$$;

grant execute on function public.match_knowledge_chunks(
  extensions.vector(1536),
  int,
  float
) to authenticated;
