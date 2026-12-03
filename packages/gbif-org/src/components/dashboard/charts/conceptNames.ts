export type ConceptWithParents = {
  title?: string | null;
  parents?: Array<{ name?: string | null; title?: string | null }> | null;
};

// A concept's labels from the broadest to itself. The vocabulary API lists parents nearest first
// (Paratopotype: Paratype, Type), so they are reversed.
export function conceptNames(key: string, concept?: ConceptWithParents | null): string[] {
  return [
    ...(concept?.parents ?? []).map((p) => p.title ?? p.name ?? '').reverse(),
    concept?.title ?? key,
  ].filter(Boolean);
}

// GraphQL fragment for a facet bucket's concept: its label and its broader concepts' labels.
export const conceptWithParents = (language: string) => `concept {
  title: uiLabel(language: ${language})
  parents {
    name
    title: uiLabel(language: ${language})
  }
}`;
