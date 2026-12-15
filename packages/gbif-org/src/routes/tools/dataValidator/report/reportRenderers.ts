import { ComponentType, lazy } from 'react';
import type { Validation } from '../data/types';

export type ReportRendererProps = { validation: Validation };

const LegacyReport = lazy(() => import('./legacy/LegacyReport'));
const DwcDpReport = lazy(() => import('./dwcdp/DwcDpReport'));

// One entry per file format. A format without a renderer still gets the status, the steps and the
// file information, so new formats degrade cleanly until they get their own view.
const renderers: Record<string, ComponentType<ReportRendererProps>> = {
  DWCA: LegacyReport,
  XML: LegacyReport,
  TABULAR: LegacyReport,
  SPREADSHEET: LegacyReport,
  COLDP: LegacyReport,
  DWCDP: DwcDpReport,
};

// Formats whose report does not come from the per-file metrics. Their renderer loads the report
// itself, at any job status: it is also written for a failed job, e.g. an invalid data package.
export const SEPARATE_REPORT_FORMATS = new Set(['DWCDP']);

export function getReportRenderer(
  fileFormat: string | null | undefined
): ComponentType<ReportRendererProps> | undefined {
  return fileFormat ? renderers[fileFormat] : undefined;
}
