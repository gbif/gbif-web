# How to add a chart

Charts live in `src/components/dashboard/`. Highcharts via `highcharts-react-official`. Views are
`COLUMN | PIE | TABLE | TIME | MAP`; a chart's `options` prop lists which it offers. Only the
occurrence search dashboard has a registry; every other dashboard hardcodes its charts.

**Reference commits:** `a1053ac` (standard enum chart, 4 files) and `70bea4c` (custom chart with a
level dropdown, `Custom.tsx`).

## First decide: standard or custom

| Kind          | Build with                                                                                                                                                                                                                                        | When                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Standard enum | `StandardEnumChart` in `charts/enumCharts.tsx`: `fieldName`, `options`, `includeMapPredicate`, optional `titleTranslationId`, `enumKeys`, `enableOther`                                                                                           | Field is a facet with enum values; title `filters.<field>.name`, labels `enums.<field>.<KEY>`     |
| Standard key  | `KeyChartGenerator` in `charts/keyCharts.tsx`: `fieldName`, `gqlEntity`, `transform` returning `{ key, title, count, filter: { <handle>: [key] } }`                                                                                               | Field is a facet on an entity key (dataset, publisher, ...)                                       |
| Custom        | Component in `Custom.tsx` or a folder under `charts/`, reusing `Card`, `CardHeader`, `ChartViewOptions`, `ChartView`, `ChartMessages` (`charts/OneDimensionalChart.tsx`), `useFacets` (`charts/GroupByTable.tsx`), wrapped in `ChartClickWrapper` | Own query, own controls (rank or level dropdown), own layout. Examples: `Taxa`, `GadmGid`, `Iucn` |

Standard builders assemble GraphQL as a runtime string, so no codegen. The facet field must exist in
graphql-api first (see [add-an-occurrence-filter.md](./add-an-occurrence-filter.md)). Custom charts
using typed `graphql()` need `npm run codegen`.

## Checklist

1. **Build it.** Prop contract: `predicate`, `q`, `interactive`, `visibilityThreshold`,
   `defaultOption`, `className`. A chart with its own setting (rank, level) reads it from props and
   persists via `onParamsChange({ rank })`; the dashboard stores it in the `layout` URL grammar
   (`layoutSerialization.ts`, e.g. `taxa.rank-GENUS.v-MAP`).
2. **Export twice.** From `_chartImpl.ts` (`ChartName` is derived from its exports) and as
   `export const Name = lazyChart('Name')` in `index.tsx`. Consumers import `* as charts` from the
   barrel; never import `_chartImpl`. Add to `lookup` in `StaticDashboard.tsx` if it should be
   addressable by id there.
3. **Register** in `src/routes/occurrence/search/views/dashboard/dashboard.jsx`
   (`preconfiguredCharts`): `id: { translation?, r?: true, component: ({ predicate, ...props }) =>
<charts.Name predicate={predicate} interactive {...props} /> }`. `translation` defaults to
   `filters.<id>.name`; `r` makes it resizable.
4. **Allow the id.** `dash.jsx` passes `chartsTypes` = hardcoded list + available filter handles.
   `Dashboard` drops ids not in that list. A non-filter id goes in the hardcoded list.
5. **Group it.** `chartGroups` in `DashboardBuilder.jsx`, `{ group: { values: [ids] } }`, drives the
   `<optgroup>`s in the add-chart select. Order from `groupOrdering`. Unlisted ids land in `other`.
   Groups mirror the filter groups.
6. **Translations.** Select label: `filters.<id>.name` or the `translation` key. Card title: the
   chart's `titleTranslationId`. Group label: `dashboard.group.<group>`. Shared strings
   (`dashboard.numberOfOccurrences`, `.other`, `.unknown`, `.noData`) exist. New keys go in
   `components/dashboard.json`; see [add-a-translation.md](./add-a-translation.md).
7. **Other dashboards** hardcode `<charts.Name predicate={...} />` inside `DashBoardLayout`:
   `routes/dataset/key/dashboard/sections.tsx`, `publisher/key/metrics.tsx`,
   `collection/key/Dashboard.tsx`, `taxon/key/Metrics.tsx`, `country/key/publishing.tsx`,
   `network/key/metrics.tsx`. Add it there if wanted.
8. **Verify.** `npm run type-check`, `npm run vitest`, codegen if needed. In the browser: add the
   chart from the select under the right group, click a bar (sets a filter when `interactive`),
   reload (layout restored from URL and localStorage), switch views.

## The two-dimensional chart (`crosstab`)

`charts/crosstab/` is a heatmap of any two dimensions: a count for each pair, coloured by count
(absolute) or by share of the row or column (relative). Add a dimension in `dimensions.ts`: it needs
an API facet (terms) or histogram (number) field, the filter handle a click sets, and a label id.
Dimension ids are in shared `layout` URLs (`crosstab.rows-basisOfRecord.cols-year.cInt-5`): do not
rename.

- **One query, no API change.** Each facet or histogram bucket has `occurrences`, a search limited to
  that bucket, so the rows are the outer facet and the columns a facet inside each row bucket
  (`plan.ts: buildQuery`). Labels come from the API's `label(language:)` on every facet bucket.
- **The same field on both axes** is allowed: for a multi-valued field it shows which values occur
  together. Two values of one field in a filter mean either, not both, so only a cell of a value
  with itself filters on click (`canFilterCell`).
- **Yes/no fields are columns only** (`columnsOnly`): the API rejects a facet inside a yes/no bucket.
  So are latitude and longitude: as rows, the search in an end bucket runs past ±90 or ±180, which
  the API refuses. Their labels are kept within those `bounds`.
- **Numbers are histograms** with a bucket size: automatic (about ten buckets) or set by the user
  (`rInt`, `cInt`), raised to a round size if it would give more than 24. The minimum and maximum come first, in their
  own request (`useCrosstab.ts`). The axis always covers every value: outliers (elevation typos)
  stretch the scale and show as such, for users to filter out, rather than being left out unseen.
- **Columns** come from a top-level facet on the column field under the filter, not from the rows
  shown, so every page of rows has the same columns. Each row's column facet asks for 40 values
  (`LIMITS.nested`), so this is only exact when the column has at most 40 values: the query also asks
  for the column's cardinality (`fitsOverall`). Then every value is a column, biggest first, and the
  table scrolls sideways when they don't fit. A column a row lacks is zero. Above 40 values, the same
  data is shown as each row's own 40 most frequent values (all its facet returns), which are exact,
  and the card says why. There is no setting for this.
- **Rows** come 12 at a time, with Previous and Next under the table, using the facet's `from` and
  the row field's cardinality. Histogram rows come whole, and `occurrenceStatus` (no `from`) is
  marked `noPaging`. The page isn't saved in the layout; a new filter or axis starts on page one.
- **Shares** divide by true totals: a row's count from its own search (`documents { total }` inside
  the row bucket, exact, where the facet's count is approximate), a column's from the top-level column
  facet. With a multi-valued field a row's or column's shares can add up to more than 100%.
- **Other and no value** are separate columns. No value is counted per row shown, in a second request
  once the rows are in (`buildNoValueQuery`): each row's own filter (its bucket's `_predicate`, the
  same search its cells come from) and `isNull` on the column field, plus one count over all rows.
  Other is the rest: the row's records less no value and the cells shown. A multi-valued column has no
  "other", as one record can be in several cells. Each column is shown only when the whole filtered
  data has something for it, so every page of rows has the same columns. With the same field on both axes there
  is no "no value" column: every row has a value of it.
- **Colour** is by rank among the cells shown (`makeIntensity`), not by value: one huge cell must not
  turn the rest pale. A share ranks as it is shown (`asShown`: a whole percentage, all of "<1%" one
  value, all of ">99%" another; 100% only for all), so cells that read the same have the same colour. The rank picks a colour along the theme's `heatmapColors` (colour stops from
  fewest to most records, `#rgb` or `#rrggbb`; default in `config/theme/heatmapColors.ts`, a
  softened "plasma" scale from cream to deep indigo). `src/gbif/config.ts` runs from GBIF's chart orange to its purple and lists three other scales,
  commented out, to try. Ink is white below a relative luminance of 0.31 and black above (`colour.ts`): white reads better on saturated mid tones than the WCAG contrast ratio suggests.
- **Cells** sit on a light grey, with a thin line around every cell and label. An empty cell shows a
  muted 0. With a share shown, cells show only the share. A cell's tooltip has its column label, the
  count and the share of the row (or column). Column labels longer than 60 characters end in "…"
  (`MAX_LABEL`), and long row labels are cut at 16rem; the whole label is in the tooltip.
- Logic that does not need React is in `plan.ts` and tested in `plan.test.ts`. A GraphQL variable
  that is declared and unused makes the whole query fail, so `buildQuery` declares `$language` and
  `$checklistKey` only when used.

## Caveats

- **Chart id is a public contract.** It is in shared `layout` URLs and in localStorage
  (`occurrenceDashboardLayout`). Do not rename.
- **Portals cannot pick charts.** Config only hides the dashboard tab (`occurrenceSearch.tabs`) or
  excludes filters, which also removes the matching charts.
- **MAP view** renders only inside `MapChartsEnabledContext` and when
  `PUBLIC_DEFAULT_ENABLE_MAP_CHARTS` is true.
- **`map`, `table`, `gallery`** ignore `predicate` and read the search context.
- **Charts are lazy.** Heavy dependencies go in the chart file, not the barrel.
- **Stale fallbacks.** `src/config/fallback/messages/` lags the translation source. A raw
  `dashboard.group.*` id in dev may only mean the snapshot needs `npm run update-fallbacks`.

## Clicks

A click narrows the search (`charts/clickFilter.ts: applyClick`, used by `ChartClickWrapper`):

- A value among the field's current values replaces them (Denmark or Sweden, click Denmark).
- Another value is added to the predicate filter and the field's filter stays, as replacing could
  widen the search (Aves, click Animalia). The predicate is built by `filter2predicate` with the
  occurrence search's config, so taxon fields keep the checklist.
- A histogram bucket follows the same rule: with a range already on the field, the bucket is added
  to the predicate (years 1993–2024, click 1990–1994: both hold). A bucket with an exclusive end
  (decimal fields) always goes in the predicate, as the range filter includes both ends. This needs
  the occurrence API to apply two ranges on one field together; at the time of writing it keeps only
  the last one.
- Literature search has no predicate filter, so there a click replaces (`predicateFilter: false`).
