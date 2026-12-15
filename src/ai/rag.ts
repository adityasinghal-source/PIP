import { KNOWLEDGE, type KnowledgeEntry } from "@/data/knowledge-base/entries";
import { VERIFIED_EXAMPLES, type VerifiedExample } from "@/data/knowledge-base/examples";
import type { GenerationRequest } from "@/schemas/generation-schema";

/**
 * Retrieval step of the Architect (the "R" in RAG).
 *
 * The knowledge base is small and hand-curated, so retrieval is transparent tag
 * scoring rather than embeddings: core rules are always included, then entries
 * are ranked by how many of the request's tags they match. This keeps the prompt
 * focused on the mechanics actually requested and is easy to debug and extend.
 */

export interface Retrieval {
  entries: KnowledgeEntry[];
  examples: VerifiedExample[];
  tags: string[];
}

/** Expand a request into the tag vocabulary used by the knowledge base. */
export function requestTags(req: GenerationRequest): string[] {
  const tags = new Set<string>([req.difficulty, `theme-${req.theme}`]);
  for (const m of req.mechanics) {
    switch (m) {
      case "bridge":
        tags.add("bridge").add("lever");
        break;
      case "crate":
        tags.add("crate").add("plate");
        break;
      case "grate":
        tags.add("grate").add("hazard");
        break;
      case "stairs":
        tags.add("stairs").add("heights");
        break;
      case "gears":
        tags.add("gears");
        break;
    }
  }
  return [...tags];
}

const KIND_WEIGHT: Record<KnowledgeEntry["kind"], number> = {
  rule: 3,
  mechanic: 3,
  pitfall: 2,
  difficulty: 2,
  design: 1,
};

export function retrieveKnowledge(req: GenerationRequest, maxEntries = 18): Retrieval {
  const tags = requestTags(req);
  const tagSet = new Set(tags);

  const scored = KNOWLEDGE.map((e) => {
    const overlap = e.tags.filter((t) => tagSet.has(t)).length;
    return { e, score: e.core ? 100 : overlap === 0 ? 0 : overlap * KIND_WEIGHT[e.kind] };
  })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  const entries = scored.slice(0, maxEntries).map((s) => s.e);

  // Examples: prefer the same difficulty, then the most shared mechanics.
  const examples = [...VERIFIED_EXAMPLES]
    .map((ex) => ({
      ex,
      score: (ex.tags.includes(req.difficulty) ? 10 : 0) + ex.tags.filter((t) => tagSet.has(t)).length,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((s) => s.ex);

  return { entries, examples, tags };
}
