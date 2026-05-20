import KnowledgeOS from "@/components/knowledge-os";
import { createClient } from "@/lib/supabase/server";
import type { KnowledgeItem } from "@/lib/types";

export default async function Page() {
  const hasSupabaseConfig = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseConfig) {
    return (
      <KnowledgeOS
        userEmail={null}
        displayName=""
        initialItems={[]}
        initialPersonalContext=""
        setupReady={false}
      />
    );
  }

  const supabase = createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  let items: KnowledgeItem[] = [];
  let personalContext = "";
  let displayName = "";

  if (user) {
    const [{ data: profile }, { data: rows }] = await Promise.all([
      supabase.from("profiles").select("display_name, personal_context").eq("id", user.id).maybeSingle(),
      supabase
        .from("knowledge_items")
        .select("id,title,source_type,source_url,summary,key_learnings,personal_applications,tags,word_count,created_at")
        .order("created_at", { ascending: false })
        .limit(20)
    ]);

    personalContext = profile?.personal_context ?? "";
    displayName = profile?.display_name ?? user.user_metadata?.name ?? user.email ?? "";
    items = (rows ?? []) as KnowledgeItem[];
  }

  return (
    <KnowledgeOS
      userEmail={user?.email ?? null}
      displayName={displayName}
      initialItems={items}
      initialPersonalContext={personalContext}
      setupReady
    />
  );
}
