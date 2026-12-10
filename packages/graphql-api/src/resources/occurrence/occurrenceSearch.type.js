import { gql } from 'graphql-tag';

const typeDef = gql`
  extend type Query {
    occurrenceSearch(apiKey: String, predicate: Predicate, q: String, size: Int, from: Int): OccurrenceSearchResult
    occurrence(key: ID!): Occurrence
    globe(cLat: Float, cLon: Float, pLat: Float, pLon: Float, sphere: Boolean, graticule: Boolean, land: Boolean): Globe
    occurrenceDatasetSuggest(q: String, size: Int, predicate: Predicate): [OccurrenceDatasetSuggestResult]
    occurrencePublisherSuggest(q: String, size: Int, predicate: Predicate): [OccurrencePublisherSuggestResult]
  }

  type OccurrenceDatasetSuggestResult {
    key: String!
    count: Long!
    dataset: Dataset!
  }

  type OccurrencePublisherSuggestResult {
    key: String!
    count: Long!
    publisher: Organization!
  }

  enum OccurrenceSortBy {
    basisOfRecord
    catalogNumber
    collectionCode
    collectionKey
    continent
    coordinatePrecision
    coordinateUncertaintyInMeters
    countryCode
    datasetID
    publishingCountry
    datasetKey
    degreeOfEstablishment
    depth
    distanceFromCentroidInMeters
    elevation
    establishmentMeans
    eventDate
    eventId
    fieldNumber
    taxonKey
    gbifId
    gbifRegion
    bed
    biostratigraphy
    identifiedBy
    individualCount
    institutionCode
    institutionKey
    isClustered
    isSequenced
    island
    license
    lifeStage
    locality
    month
    occurrenceId
    occurrenceStatus
    organismId
    organismQuantity
    preparations
    recordNumber
    recordedBy
    sex
    waterBody
    year
    iucnRedListCategoryCode
    stateProvince
  }

  type OccurrenceSearchResult {
    """
    The occurrences that match the filter
    """
    documents(
      size: Int
      from: Int
      sortBy: OccurrenceSortBy
      sortOrder: SortOrder
      checklistKey: ID
      shuffle: Int
    ): OccurrenceDocuments!
    """
    Get number of occurrences per distinct values in a field. E.g. how many occurrences per year.
    """
    facet: OccurrenceFacet
    """
    Get statistics for a numeric field. Minimimum value, maximum etc.
    """
    stats: OccurrenceStats
    """
    Get number of distinct values for a field. E.g. how many distinct datasetKeys in this result set
    """
    cardinality: OccurrenceCardinality
    """
    Get histogram for a numeric field with the option to specify an interval size
    """
    histogram: OccurrenceHistogram
    autoDateHistogram: OccurrenceAutoDateHistogram
    _predicate: JSON
    _meta: JSON
    """
    Register the search predicate with the v1 endpoints and get a hash back. This can be used to query e.g. the tile API.
    """
    metaPredicate: JSON
  }

  type OccurrenceMetaPredicate {
    predicateHash: String
    predicate: JSON
  }

  type OccurrenceDocuments {
    size: Int!
    from: Int!
    total: Long!
    results: [Occurrence]!
  }

  type OccurrenceStats {
    year: Stats!
    decimalLatitude: Stats!
    decimalLongitude: Stats!
    eventDate: Stats!
    startDayOfYear: Stats!
    endDayOfYear: Stats!
    elevation: Stats!
    depth: Stats!
    coordinatePrecision: Stats!
    coordinateUncertaintyInMeters: Stats!
    day: Stats!
    depthAccuracy: Stats!
    elevationAccuracy: Stats!
    individualCount: Stats!
    maximumDepthInMeters: Stats!
    maximumDistanceAboveSurfaceInMeters: Stats!
    maximumElevationInMeters: Stats!
    minimumDepthInMeters: Stats!
    minimumDistanceAboveSurfaceInMeters: Stats!
    minimumElevationInMeters: Stats!
    organismQuantity: Stats!
    relativeOrganismQuantity: Stats!
    sampleSizeValue: Stats!
  }

  type OccurrenceCardinality {
    datasetKey: Long!
    datasetId: Long!
    publishingOrg: Long!
    hostingOrganizationKey: Long!
    recordedBy: Long!
    catalogNumber: Long!
    identifiedBy: Long!
    locality: Long!
    waterBody: Long!
    stateProvince: Long!
    samplingProtocol: Long!
    sampleSizeUnit: Long!
    verbatimScientificName: Long!
    eventId: Long!
    month: Long!
    license: Long!
    basisOfRecord: Long!
    nucleotideSequenceTargetGene: Long!
    nucleotideSequenceNucleotideSequenceID: Long!
    issue: Long!
    taxonomicIssue: Long!
    collectionKey: Long!
    institutionKey: Long!
    collectionCode: Long!
    institutionCode: Long!
    networkKey: Long!
    programme: Long!
    year: Long!
    # Checklist-scoped cardinalities are nullable: the metric can be unavailable for a given
    # checklist (e.g. es-api index_not_found for a rank not indexed in that checklist). Nullable so
    # one failing rank returns null instead of nulling the whole OccurrenceCardinality object.
    taxonKey(checklistKey: ID): Long
    classKey(checklistKey: ID): Long
    familyKey(checklistKey: ID): Long
    genusKey(checklistKey: ID): Long
    kingdomKey(checklistKey: ID): Long
    orderKey(checklistKey: ID): Long
    phylumKey(checklistKey: ID): Long
    speciesKey(checklistKey: ID): Long
    usageKey(checklistKey: ID): Long
    acceptedTaxonKey(checklistKey: ID): Long
    preparations: Long!
    iucnRedListCategory(checklistKey: ID): Long
    establishmentMeans: Long!
    countryCode: Long!
    publishingCountry: Long!
    continent: Long!
    dwcaExtension: Long!
    mediaType: Long!
    protocol: Long!
    typeStatus: Long!
    fieldNumber: Long!
    repatriated: Long!
    gadmGid: Long!
    gadmLevel0Gid: Long!
    gadmLevel1Gid: Long!
    gadmLevel2Gid: Long!
    gadmLevel3Gid: Long!
    organismId: Long!
    projectId: Long!
    higherGeography: Long!
    isSequenced: Long!
    sex: Long!
    lifeStage: Long!
    pathway: Long!
    datasetCategory: Long!
    degreeOfEstablishment: Long!
    islandGroup: Long!
    island: Long!
    georeferencedBy: Long!
    datasetName: Long!
    publishedByGbifRegion: Long!
    gbifRegion: Long!
    organismQuantityType: Long!
    biostratigraphy: Long!
    lithostratigraphy: Long!
    datasetPublishingCountry: Long!
    endorsingNodeKey: Long!
    installationKey: Long!
    mediaLicenses: Long!
    occurrenceId: Long!
    parentEventId: Long!
    recordNumber: Long!
    occurrenceStatus: Long!
    typifiedName: Long!
    isInCluster: Long!
    startDayOfYear: Long!
    endDayOfYear: Long!
  }

  type OccurrenceHistogram {
    decimalLongitude(interval: Float): LongitudeHistogram!
    year(interval: Float): Histogram
    elevation(interval: Float): Histogram
    decimalLatitude(interval: Float): Histogram
    geologicalTime(interval: Float): Histogram
    depth(interval: Float): Histogram
    startDayOfYear(interval: Float): Histogram
    endDayOfYear(interval: Float): Histogram
    nucleotideSequenceSequenceLength(interval: Float): Histogram
  }

  type OccurrenceAutoDateHistogram {
    eventDate(buckets: Float, minimum_interval: String): AutoDateHistogramResult!
  }

  type AutoDateHistogramResult {
    bucketSize: Int!
    buckets: [AutoDateHistogramBucket]
    interval: String!
  }

  type AutoDateHistogramBucket {
    date: DateTime!
    key: ID!
    count: Long!
  }

  type LongitudeHistogram {
    interval: Long
    buckets: [HistogramBucket!]!
    # bounds: JSON
  }

  type Histogram {
    interval: Long
    buckets: [HistogramBucket!]
  }

  type HistogramBucket {
    key: ID!
    count: Long!
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacet {
    # datasetTitle(size: Int): [OccurrenceFacetResult_string]
    # publisherTitle(size: Int): [OccurrenceFacetResult_string]

    basisOfRecord(size: Int, from: Int): [OccurrenceFacetResult_string]
    catalogNumber(size: Int, from: Int): [OccurrenceFacetResult_string]
    collectionCode(size: Int, from: Int): [OccurrenceFacetResult_string]
    continent(size: Int, from: Int): [OccurrenceFacetResult_string]
    countryCode(size: Int, from: Int): [OccurrenceFacetResult_string]
    datasetPublishingCountry(size: Int, from: Int): [OccurrenceFacetResult_string]
    dwcaExtension(size: Int, from: Int): [OccurrenceFacetResult_string]
    eventId(size: Int, from: Int): [OccurrenceFacetResult_string]
    fieldNumber(size: Int, from: Int): [OccurrenceFacetResult_string]
    higherGeography(size: Int, from: Int): [OccurrenceFacetResult_string]
    id(size: Int, from: Int): [OccurrenceFacetResult_string]
    institutionCode(size: Int, from: Int): [OccurrenceFacetResult_string]
    issue(size: Int, from: Int): [OccurrenceFacetResult_string]
    taxonomicIssue(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_string]
    license(size: Int, from: Int): [OccurrenceFacetResult_string]
    lifeStage(size: Int, from: Int): [OccurrenceFacetResult_lifeStage]
    locality(size: Int, from: Int): [OccurrenceFacetResult_string]
    mediaLicenses(size: Int, from: Int): [OccurrenceFacetResult_string]
    mediaType(size: Int, from: Int): [OccurrenceFacetResult_string]
    # notIssues(size: Int, from: Int): [OccurrenceFacetResult_string]
    occurrenceId(size: Int, from: Int): [OccurrenceFacetResult_string]
    organismId(size: Int, from: Int): [OccurrenceFacetResult_string]
    organismQuantityType(size: Int, from: Int): [OccurrenceFacetResult_string]
    parentEventId(size: Int, from: Int): [OccurrenceFacetResult_string]
    preparations(size: Int, from: Int, include: String): [OccurrenceFacetResult_string]
    biostratigraphy(size: Int, from: Int, include: String): [OccurrenceFacetResult_string]
    lithostratigraphy(size: Int, from: Int, include: String): [OccurrenceFacetResult_string]
    programme(size: Int, from: Int): [OccurrenceFacetResult_string]
    projectId(size: Int, from: Int): [OccurrenceFacetResult_string]
    protocol(size: Int, from: Int): [OccurrenceFacetResult_string]
    publishingCountry(size: Int, from: Int): [OccurrenceFacetResult_string]
    recordNumber(size: Int, from: Int): [OccurrenceFacetResult_string]
    sampleSizeUnit(size: Int, from: Int): [OccurrenceFacetResult_string]
    samplingProtocol(size: Int, from: Int): [OccurrenceFacetResult_string]
    sex(size: Int, from: Int): [OccurrenceFacetResult_sex]
    pathway(size: Int, from: Int): [OccurrenceFacetResult_pathway]
    datasetCategory(size: Int, from: Int): [OccurrenceFacetResult_datasetCategory]
    degreeOfEstablishment(size: Int, from: Int): [OccurrenceFacetResult_degreeOfEstablishment]
    stateProvince(size: Int, from: Int): [OccurrenceFacetResult_string]
    typeStatus(size: Int, from: Int): [OccurrenceFacetResult_typeStatus]
    typifiedName(size: Int, from: Int): [OccurrenceFacetResult_string]
    waterBody(size: Int, from: Int): [OccurrenceFacetResult_string]
    agentIds_type(size: Int, from: Int): [OccurrenceFacetResult_string]
    agentIds_value(size: Int, from: Int): [OccurrenceFacetResult_string]
    datasetId(size: Int, from: Int): [OccurrenceFacetResult_string]
    islandGroup(size: Int, from: Int): [OccurrenceFacetResult_string]
    island(size: Int, from: Int): [OccurrenceFacetResult_string]
    georeferencedBy(size: Int, from: Int): [OccurrenceFacetResult_string]
    datasetName(size: Int, from: Int): [OccurrenceFacetResult_string]
    gbifRegion(size: Int, from: Int): [OccurrenceFacetResult_string]
    publishedByGbifRegion(size: Int, from: Int): [OccurrenceFacetResult_string]

    gbifClassification_classificationPath(size: Int, from: Int): [OccurrenceFacetResult_string]
    verbatimScientificName(size: Int, from: Int): [OccurrenceFacetResult_string]
    iucnRedListCategory(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_string]
    occurrenceStatus(size: Int): [OccurrenceFacetResult_string]

    coordinatePrecision(size: Int, from: Int): [OccurrenceFacetResult_float]
    coordinateUncertaintyInMeters(size: Int, from: Int): [OccurrenceFacetResult_float]
    crawlId(size: Int, from: Int): [OccurrenceFacetResult_float]
    day(size: Int, from: Int): [OccurrenceFacetResult_float]
    decimalLatitude(size: Int, from: Int): [OccurrenceFacetResult_float]
    decimalLongitude(size: Int, from: Int): [OccurrenceFacetResult_float]
    depth(size: Int, from: Int): [OccurrenceFacetResult_float]
    depthAccuracy(size: Int, from: Int): [OccurrenceFacetResult_float]
    elevation(size: Int, from: Int): [OccurrenceFacetResult_float]
    elevationAccuracy(size: Int, from: Int): [OccurrenceFacetResult_float]
    endDayOfYear(size: Int, from: Int): [OccurrenceFacetResult_float]
    individualCount(size: Int, from: Int): [OccurrenceFacetResult_float]
    maximumDepthInMeters(size: Int, from: Int): [OccurrenceFacetResult_float]
    maximumDistanceAboveSurfaceInMeters(size: Int, from: Int): [OccurrenceFacetResult_float]
    maximumElevationInMeters(size: Int, from: Int): [OccurrenceFacetResult_float]
    minimumDepthInMeters(size: Int, from: Int): [OccurrenceFacetResult_float]
    minimumDistanceAboveSurfaceInMeters(size: Int, from: Int): [OccurrenceFacetResult_float]
    minimumElevationInMeters(size: Int, from: Int): [OccurrenceFacetResult_float]
    month(size: Int, from: Int): [OccurrenceFacetResult_float]
    organismQuantity(size: Int, from: Int): [OccurrenceFacetResult_float]
    relativeOrganismQuantity(size: Int, from: Int): [OccurrenceFacetResult_float]
    sampleSizeValue(size: Int, from: Int): [OccurrenceFacetResult_float]
    startDayOfYear(size: Int, from: Int): [OccurrenceFacetResult_float]
    year(size: Int, from: Int): [OccurrenceFacetResult_float]

    hasCoordinate(size: Int): [OccurrenceFacetResult_boolean]
    hasGeospatialIssue(size: Int): [OccurrenceFacetResult_boolean]
    repatriated(size: Int): [OccurrenceFacetResult_boolean]

    isInCluster(size: Int, from: Int): [OccurrenceFacetResult_boolean]
    isSequenced(size: Int, from: Int): [OccurrenceFacetResult_boolean]

    """
    Facet on the target gene of nucleotide sequences attached to the occurrence
    (e.g. COI, ITS_region). Counts are the number of matching occurrences.
    """
    nucleotideSequenceTargetGene(
      size: Int
      from: Int
      """
      Restrict the facet to the target genes of a specific set of nucleotideSequenceIDs (e.g.
      those matched by the "Similar sequences" filter), so counts reflect only those sequences'
      genes rather than every gene present on the matched occurrences.
      """
      sequenceIds: [String]
    ): [OccurrenceFacetResult_targetGene]
    """
    Facet on whether attached nucleotide sequences were flagged invalid. Counts are the
    number of matching occurrences.
    """
    nucleotideSequenceInvalid(size: Int, from: Int): [OccurrenceFacetResult_boolean]
    """
    Facet on the length of attached nucleotide sequences. Counts are the number of
    matching occurrences.
    """
    nucleotideSequenceSequenceLength(size: Int, from: Int): [OccurrenceFacetResult_float]
    """
    Facet on the nucleotideSequenceID of attached nucleotide sequences. Pass include to
    restrict the aggregation to a known set of IDs (for example similarity-search hits); the
    buckets returned are those IDs that still occur under the current predicate. Counts are the
    number of matching occurrences.
    """
    nucleotideSequenceNucleotideSequenceID(size: Int, from: Int, include: [String!]): [OccurrenceFacetResult_string]

    datasetKey(size: Int, from: Int): [OccurrenceFacetResult_dataset]
    endorsingNodeKey(size: Int, from: Int): [OccurrenceFacetResult_node]
    installationKey(size: Int, from: Int): [OccurrenceFacetResult_installation]
    networkKey(size: Int, from: Int): [OccurrenceFacetResult_network]
    publishingOrg(size: Int, from: Int): [OccurrenceFacetResult_organization]
    hostingOrganizationKey(size: Int, from: Int): [OccurrenceFacetResult_organization]

    establishmentMeans(size: Int, from: Int): [OccurrenceFacetResult_establishmentMeans]

    gadmGid(size: Int, from: Int): [OccurrenceFacetResult_gadm]
    gadmLevel0Gid(size: Int, from: Int): [OccurrenceFacetResult_gadm]
    gadmLevel1Gid(size: Int, from: Int): [OccurrenceFacetResult_gadm]
    gadmLevel2Gid(size: Int, from: Int): [OccurrenceFacetResult_gadm]
    gadmLevel3Gid(size: Int, from: Int): [OccurrenceFacetResult_gadm]

    taxonID(size: Int, from: Int): [OccurrenceFacetResult_string]
    collectionKey(size: Int, from: Int): [OccurrenceFacetResult_collection]
    institutionKey(size: Int, from: Int): [OccurrenceFacetResult_institution]
    recordedBy(size: Int, from: Int, include: String): [OccurrenceFacetResult_recordedBy]
    identifiedBy(size: Int, from: Int, include: String): [OccurrenceFacetResult_identifiedBy]

    taxonKey(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_taxon]
    classKey(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_taxon]
    familyKey(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_taxon]
    genusKey(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_taxon]
    kingdomKey(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_taxon]
    orderKey(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_taxon]
    phylumKey(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_taxon]
    speciesKey(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_taxon]
    acceptedTaxonKey(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_taxon]
    usageKey(size: Int, from: Int, checklistKey: ID): [OccurrenceFacetResult_taxon]
  }

  type OccurrenceFacetResult_float {
    key: Float!
    count: Long!
    """
    Display label for this facet bucket. For most numeric facets this is just the key formatted as a string and the \`language\` argument has no effect. For the small set of enum-valued numeric facets (currently \`month\`) the label is looked up in the bundled enum translations for the given language, falling back to the raw key.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_establishmentMeans {
    key: String!
    count: Long!
    concept: VocabularyConcept!
    """
    Display label for this facet bucket. Returns the vocabulary concept's translated ui label, falling back to the concept name. The \`language\` argument selects the translation (defaults to \`en\`).
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_gadm {
    key: String!
    count: Long!
    gadm: Gadm!
    """
    Display label for this facet bucket. Returns the GADM region name. The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_boolean {
    key: Boolean!
    count: Long!
    """
    Display label for this facet bucket. Returns the boolean key as the string "true" or "false". The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_string {
    key: String!
    count: Long!
    """
    Display label for this facet bucket. For enum-valued facets (basisOfRecord, license, mediaType, occurrenceStatus, continent, countryCode, gbifRegion, dwcaExtension, iucnRedListCategory, issue, taxonomicIssue, and the country/license-aliased fields) the label is looked up in the bundled enum translations for the given language, falling back to the raw key. For free-text facets (catalogNumber, locality, recordedBy, ...) the label is the raw key and the \`language\` argument has no effect.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_typeStatus {
    key: String!
    count: Long!
    concept: VocabularyConcept
    """
    Display label for this facet bucket. Returns the vocabulary concept's translated ui label, falling back to the concept name. The \`language\` argument selects the translation (defaults to \`en\`).
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_sex {
    key: String!
    count: Long!
    concept: VocabularyConcept
    """
    Display label for this facet bucket. Returns the vocabulary concept's translated ui label, falling back to the concept name. The \`language\` argument selects the translation (defaults to \`en\`).
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_targetGene {
    key: String!
    count: Long!
    concept: VocabularyConcept
    """
    Display label for this facet bucket. Returns the target_gene vocabulary concept's translated ui label, falling back to the concept name. The \`language\` argument selects the translation (defaults to \`en\`).
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_lifeStage {
    key: String!
    count: Long!
    concept: VocabularyConcept
    """
    Display label for this facet bucket. Returns the LifeStage vocabulary concept's translated ui label, falling back to the concept name. The \`language\` argument selects the translation (defaults to \`en\`).
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_datasetCategory {
    key: String!
    count: Long!
    concept: VocabularyConcept
    """
    Display label for this facet bucket. Returns the DatasetCategory vocabulary concept's translated ui label, falling back to the concept name. The \`language\` argument selects the translation (defaults to \`en\`).
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_pathway {
    key: String!
    count: Long!
    concept: VocabularyConcept
    """
    Display label for this facet bucket. Returns the vocabulary concept's translated ui label, falling back to the concept name. The \`language\` argument selects the translation (defaults to \`en\`).
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_degreeOfEstablishment {
    key: String!
    count: Long!
    concept: VocabularyConcept
    """
    Display label for this facet bucket. Returns the vocabulary concept's translated ui label, falling back to the concept name. The \`language\` argument selects the translation (defaults to \`en\`).
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_dataset {
    key: String!
    count: Long!
    dataset: Dataset
    """
    Display label for this facet bucket. Returns the dataset title. The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult
    _predicate: JSON
  }

  type OccurrenceFacetResult_node {
    key: String!
    count: Long!
    node: Node!
    """
    Display label for this facet bucket. Returns the node title. The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_installation {
    key: String!
    count: Long!
    installation: Node!
    """
    Display label for this facet bucket. Returns the installation title. The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_taxon {
    key: String!
    count: Long!
    taxonInfo: TaxonInfo
    taxon: TaxonSimple
    """
    Get whatever minimum shared data we can compile for both backbone and other checklists. The idea is to allow UIs to generate a nice diaplay label with classification
    """
    taxonMatch(checklistKey: ID): SpeciesMatchResult
    """
    Display label for this facet bucket. Returns the taxon's scientific name. The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceTaxonFacetSummary {
    name: String!
    classification: [Classification!]
  }

  type OccurrenceFacetResult_network {
    key: String!
    count: Long!
    network: Network!
    """
    Display label for this facet bucket. Returns the network title. The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_organization {
    key: String!
    count: Long!
    publisher: Organization!
    """
    Display label for this facet bucket. Returns the publishing organization title. The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_institution {
    key: String!
    count: Long!
    institution: Institution!
    """
    Display label for this facet bucket. Returns the institution name. The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_collection {
    key: String!
    count: Long!
    collection: Collection!
    """
    Display label for this facet bucket. Returns the collection name. The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_recordedBy {
    key: String!
    count: Long!
    """
    Display label for this facet bucket. Returns the key verbatim (the recorder name string). The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    occurrencesIdentifiedBy(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type OccurrenceFacetResult_identifiedBy {
    key: String!
    count: Long!
    """
    Display label for this facet bucket. Returns the key verbatim (the identifier name string). The \`language\` argument is accepted for API consistency across all OccurrenceFacetResult_* types but has no effect here.
    """
    label(language: String): String
    occurrences(size: Int, from: Int): OccurrenceSearchResult!
    occurrencesRecordedBy(size: Int, from: Int): OccurrenceSearchResult!
    _predicate: JSON
  }

  type Stats {
    count: Float!
    min: Float
    max: Float
    avg: Float
    sum: Float
  }
`;

export default typeDef;
