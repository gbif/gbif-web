import { Classification } from '@/components/classification';
import React from 'react';
import { conceptNames, ConceptWithParents } from './conceptNames';

// Vocabulary facets count by lineage, so a bucket counts its narrower concepts too (Type includes
// Holotype). Labelling each bucket with its path (Type ❯ Holotype), as taxon and GADM rows are,
// shows which rows overlap. Only the table shows the path.
export function conceptPath(
  key: string,
  concept?: ConceptWithParents | null
): { title: React.ReactNode; plainTextTitle: string } {
  const names = conceptNames(key, concept);
  return {
    title:
      names.length > 1 ? (
        <Classification as="span">
          {names.map((name, i) => (
            <span key={i}>{name}</span>
          ))}
        </Classification>
      ) : (
        names[0]
      ),
    // the pie and column charts label with the concept alone: a path is too long there
    plainTextTitle: names[names.length - 1],
  };
}
