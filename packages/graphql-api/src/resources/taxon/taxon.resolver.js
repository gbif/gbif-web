import config from '@/config';
import { sanitizeFormattedName } from '@/helpers/sanitize-html';

const DEFAULT_CHECKLIST_KEY = config.defaultChecklist ?? 'd7dddbf4-2cf0-4f39-9b2a-bb099caae36c'; // Backbone key for classification
const COL_UUID = config.colUUID ?? '7ddf754f-d193-4cc9-b351-99906754a03b'; // COL key for classification

function stringCompare(a, b) {
  return (a ?? '').localeCompare(b ?? '', undefined, { sensitivity: 'base' });
}

/**
 * Convinent wrapper to generate the facet resolvers.
 * Given a string (facet name) then generate a query a map the result
 * @param {String} facetKey
 */
const getTaxonFacet =
  (facetKey) =>
  (parent, { limit = 10, offset = 0 }, { dataSources }) => {
    // generate the species search query, by inherting from the parent query, and map limit/offset to facet equivalents
    const query = {
      ...parent._query,
      limit: 0,
      facet: facetKey,
      facetLimit: limit,
      facetOffset: offset,
    };
    // query the API, and throw away anything but the facet counts
    return dataSources.taxonAPI.taxonSearch({ datasetKey: parent._datasetKey, query }).then((data) => [
      ...data.facets[0].counts.map((facet) => ({
        ...facet,
        // attach the query, but add the facet as a filter
        _query: {
          ...parent._query,
          [facetKey]: facet.name,
        },
        _datasetKey: parent._datasetKey,
      })),
    ]);
  };

function sortBreakdownRecursively(items) {
  if (!items) return items;
  return items
    .filter((t) => t.species > 0)
    .sort((a, b) => b.species - a.species)
    .map((item) => ({
      ...item,
      breakdown: sortBreakdownRecursively(item.breakdown),
    }));
}

// Taxon labels are HTML (the italic parts of the name in <i>) built from data that publishers control, and
// the portal renders them as is. Keep only inline formatting.
const label = ({ label: value }) => sanitizeFormattedName(value) ?? value;

const sharedTaxonFields = {
  label,
  dataset: ({ datasetKey }, args, { dataSources }) => dataSources.datasetAPI.getDatasetByKey({ key: datasetKey }),
  // sourceDataset: ({ sourceDatasetKey }, args, { dataSources }) =>
  //   dataSources.datasetAPI.getDatasetByKey({ key: sourceDatasetKey }),
  acceptedTaxon: ({ acceptedNameUsageID, datasetKey }, args, { dataSources }) => {
    if (!acceptedNameUsageID) return null;
    return dataSources.taxonAPI.getTaxon({
      key: acceptedNameUsageID,
      datasetKey,
    });
  },
  occurrenceMedia: ({ taxonID, datasetKey = DEFAULT_CHECKLIST_KEY }, args, { dataSources }) => {
    return dataSources.taxonAPI.getTaxonOccurrenceMedia({
      taxonKey: taxonID,
      checklistKey: datasetKey,
      limit: 10,
      offset: 0,
      mediaType: 'stillImage',
      ...args,
    });
  },
  breakdown: (
    { taxonID, taxonRank, datasetKey = DEFAULT_CHECKLIST_KEY }, // TODO: taxonapi the default value should never be relevant, but currently the API is unstable and only return a datasetKey once in a while.
    { sortByCount },
    { dataSources },
  ) => {
    if (taxonRank === 'SPECIES' || taxonRank === 'GENUS') return null; // Only above genus level, the breakdown is meaningful, since below that it is mostly a count of occurrences, which is not what we want to show in the breakdown
    return dataSources.taxonAPI
      .taxonBreakdown({ datasetKey, key: taxonID })
      .then((response) => {
        const breakdown = !sortByCount ? response?.breakdown : sortBreakdownRecursively(response.breakdown ?? []);
        return { ...response, breakdown };
      })
      .catch((e) => {
        if (e?.extensions?.response?.status === 404) {
          // in case this is due to the breakdown not being available, we want to return null, so that the UI can handle it gracefully, instead of showing an error message. This is a temporary solution until the API is more stable and always return a breakdown (even if it is empty).
          return null;
        }
        throw e;
      });
  },
  wikiData: ({ taxonID, datasetKey }, args, { dataSources }) => {
    if (!taxonID || !datasetKey) return null;
    if (datasetKey !== COL_UUID) return null; // wikidata is only available for CatalogueOfLife checklistKey
    return dataSources.taxonAPI.getRelatedEntryInWikidata({ taxonID }).then((wikidataEntry) => {
      if (!wikidataEntry) {
        return null;
      }
      const { id: wikidataTaxonID, datasetKey: wikidataDatasetKey } = wikidataEntry;
      return dataSources.taxonAPI
        .getTaxonInfo({ key: wikidataTaxonID, datasetKey: wikidataDatasetKey })
        .then((response) => {
          // if wikidataEntry has an identifiers list, then filter that to remove identifiers with scope=local
          if (response.identifiers && Array.isArray(response.identifiers)) {
            response.identifiers = response.identifiers.filter(
              (identifier) => identifier.scope !== 'local' && !!identifier.url && !!identifier.title,
            );
          }
          return response;
        });
    });
  },
  // dataSources.wikidataAPI.getWikiDataTaxonData(taxonID).then((response) => {
  //   // wikidata has been unpredictabel in what it returns. So be defensive
  //   const identifiers = response?.identifiers ?? [];
  //   const identifiersWithLabels = identifiers.filter((identifier) => {
  //     return identifier?.label?.value;
  //   });
  //   // sort them by label
  //   return {
  //     ...response,
  //     identifiers: identifiersWithLabels.sort((a, b) => stringCompare(a?.label?.value, b?.label?.value)),
  //   };
  // }),
  relatedInfo: ({ taxonID, taxonomicStatus, datasetKey = DEFAULT_CHECKLIST_KEY }, args, { dataSources }) => {
    // related fails with a 404 for some status
    if (taxonomicStatus === 'AMBIGUOUS_SYNONYM') return null;
    if (taxonomicStatus === 'SYNONYM') return null;
    return dataSources.taxonAPI.getRelatedTaxonInfo({ key: taxonID, datasetKey }).then((response) => {
      return {
        ...response,
        // sort griis list by countryCode
        griis: (response.griis ?? []).sort((a, b) => stringCompare(a.countryCode, b.countryCode)),
      };
    });
  },
  related: ({ taxonID, datasetKey = DEFAULT_CHECKLIST_KEY }, args, { dataSources }) =>
    dataSources.taxonAPI.getRelated({
      key: taxonID,
      datasetKey,
      query: args,
    }),
  children: ({ taxonID, datasetKey = DEFAULT_CHECKLIST_KEY }, args, { dataSources }) =>
    dataSources.taxonAPI.getChildren({
      key: taxonID,
      datasetKey,
      query: args,
    }),
  parentTree: ({ taxonID, datasetKey = DEFAULT_CHECKLIST_KEY }, args, { dataSources }) =>
    dataSources.taxonAPI.getParents({
      key: taxonID,
      datasetKey,
    }),
  mapCapabilities: ({ taxonID, datasetKey = DEFAULT_CHECKLIST_KEY }, args, { dataSources }) =>
    dataSources.occurrenceAPI.getMapCapabilities({
      taxonKey: taxonID,
      checklistKey: datasetKey,
    }),
};

function getVernacularName({ vernacularNames }, { language = 'eng' }) {
  if (!vernacularNames || vernacularNames.length < 1) return null;
  const filtered = vernacularNames.filter((item) => item.language === language);
  if (filtered.length === 0) return null;
  // count how frequent each vernacularName is used
  const counts = filtered.reduce((acc, item) => {
    acc[item.vernacularName] = (acc[item.vernacularName] || 0) + 1;
    return acc;
  }, {});
  // sort the list by the frequency of the vernacularName, this is simply to avoid the odd outliers that occasionally appear since it is a list stiched together from multiple sources
  filtered.sort((a, b) => counts[b.vernacularName] - counts[a.vernacularName]);
  return filtered[0];
}

/**
 * fieldName: (parent, args, context, info) => data;
 * parent: An object that contains the result returned from the resolver on the parent type
 * args: An object that contains the arguments passed to the field
 * context: An object shared by all resolvers in a GraphQL operation. We use the context to contain per-request state such as authentication information and access our data sources.
 * info: Information about the execution state of the operation which should only be used in advanced cases
 */
export default {
  Query: {
    taxonSearch: (parent, { datasetKey = DEFAULT_CHECKLIST_KEY, query, ...args }, { dataSources }) => {
      const { datasetKey: datasetKeyQuery, ...queryWithoutDataset } = query || {};
      const finalQuery = { ...args, ...queryWithoutDataset };
      const finalDatasetKey = datasetKeyQuery || datasetKey;

      return dataSources.taxonAPI.taxonSearch({
        query: finalQuery,
        datasetKey: finalDatasetKey,
      });
    },
    taxonInfo: (parent, { datasetKey = DEFAULT_CHECKLIST_KEY, key }, { dataSources }) =>
      dataSources.taxonAPI.getTaxonInfo({ datasetKey, key }),
    taxon: (parent, { datasetKey = DEFAULT_CHECKLIST_KEY, key }, { dataSources }) =>
      dataSources.taxonAPI.getTaxon({ datasetKey, key }),
    speciesMatchByUsageKey: (parent, { usageKey, checklistKey = DEFAULT_CHECKLIST_KEY }, { dataSources }) =>
      dataSources.taxonAPI.getSpeciesMatchByUsageKey({
        usageKey,
        checklistKey,
      }),
    checklistMetadata: (parent, { checklistKey }, { dataSources }) =>
      dataSources.taxonAPI.getChecklistMetadata({ checklistKey }),
    datasetRoots: (parent, { datasetKey = DEFAULT_CHECKLIST_KEY }, { dataSources }) =>
      dataSources.taxonAPI.getDatasetTree({ datasetKey }),
  },
  TaxonSearchResult: {
    facet: (parent) => ({
      _query: { ...parent._query, limit: undefined, offset: undefined },
      _datasetKey: parent._datasetKey,
    }),
  },
  TaxonFacet: {
    taxonRank: getTaxonFacet('taxonRank'),
    taxonomicStatus: getTaxonFacet('taxonomicStatus'),
    issue: getTaxonFacet('issue'),
    taxonId: getTaxonFacet('taxonId'),
  },
  TaxonResult: {
    label,
    fallbackID: ({ taxonID, scientificName, taxonomicStatus, taxonRank }) =>
      taxonID ?? `__${scientificName}-${taxonomicStatus}-${taxonRank}__`,
    vernacularName: getVernacularName,
    acceptedTaxon: ({ acceptedNameUsageID, datasetKey }, args, { dataSources }) => {
      if (!acceptedNameUsageID) return null;
      return dataSources.taxonAPI.getTaxon({
        key: acceptedNameUsageID,
        datasetKey,
      });
    },
    mapCapabilities: ({ taxonID, datasetKey = DEFAULT_CHECKLIST_KEY }, args, { dataSources }) =>
      dataSources.occurrenceAPI.getMapCapabilities({
        taxonKey: taxonID,
        checklistKey: datasetKey,
      }),
  },
  TaxonFacetResult_taxonId: {
    taxon: ({ name: key, _datasetKey }, args, { dataSources }) =>
      dataSources.taxonAPI.getTaxonInfo({ key, datasetKey: _datasetKey }),
    taxonSearch: ({ _datasetKey, _query }, { query, ...args }, { dataSources }) =>
      dataSources.taxonAPI.taxonSearch({
        datasetKey: _datasetKey,
        query: { ..._query, ...args, ...query },
      }),
  },
  Synonym: {
    label,
    // set by the taxonInfo enrichment; coerced as the source only sets it when the taxon has an originalNameUsageID
    isOriginalNameUsage: ({ isOriginalNameUsage }) => !!isOriginalNameUsage,
  },
  ChecklistMetaMainIndex: {
    version: async ({ clbDatasetKey }, args, { dataSources }) => {
      try {
        const response = await dataSources.taxonAPI.getChecklistBankDataset({
          clbDatasetKey,
        });
        return response?.version;
      } catch (e) {
        console.error(`Error fetching version from ChecklistBank for dataset ${clbDatasetKey}`, e);
        return null;
      }
    },
  },
  TaxonInfo: {
    ...sharedTaxonFields,
    vernacularName: getVernacularName,
    namePublishedIn: ({ namePublishedInID, bibliography }) => {
      if (!namePublishedInID) return null;
      return bibliography?.find((b) => b.referenceID === namePublishedInID)?.citation ?? null;
    },
    media: ({ media }, { limit = 20 }) => {
      // the api returns all possible images, but we want to limit it, so we do the limiting here
      return media?.slice(0, limit) ?? [];
    },
    groupIconSVG: ({ taxonomicGroup }, args, { dataSources }) =>
      taxonomicGroup
        ? dataSources.taxonAPI
            .getTaxGroups()
            .then((groups) => groups.find((g) => g.name.toLowerCase() === taxonomicGroup.toLowerCase()))
            .then((g) => g?.iconSVG ?? null)
        : null,
  },
  TaxonSimple: {
    ...sharedTaxonFields,
    acceptedNameUsage: ({ acceptedNameUsageID, datasetKey }, args, { dataSources }) => {
      if (!acceptedNameUsageID) return null;
      return dataSources.taxonAPI
        .getTaxon({
          key: acceptedNameUsageID,
          datasetKey,
        })
        .then((response) => {
          return response?.scientificName;
        });
    },
  },
  TaxonChild: {
    label,
    childrenTree: sharedTaxonFields.children,
  },
  TaxonTreeItem: { label },
  TaxonClassification: { label },
  Redlist: { label },
  ClbBreakdownTaxon: {
    labelHtml: ({ labelHtml }) => sanitizeFormattedName(labelHtml) ?? labelHtml,
  },
  // formattedName is HTML from the species match API that the portal renders as is
  SpeciesMatchUsage: {
    formattedName: ({ formattedName }) => sanitizeFormattedName(formattedName),
  },
  SpeciesMatchAcceptedUsage: {
    formattedName: ({ formattedName }) => sanitizeFormattedName(formattedName),
  },
  Griis: {
    dataset: ({ datasetKey }, args, { dataSources }) => dataSources.datasetAPI.getDatasetByKey({ key: datasetKey }),
    isCountry: ({ locationID, countryCode }) => {
      if (!countryCode) return false;
      if (!locationID) return true;
      return locationID.startsWith('iso:') && locationID.length === 6;
    },
  },
};
