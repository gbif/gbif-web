import { useConfig } from '@/config/config';
import { UserError, useUser } from '@/contexts/UserContext';
import { Card } from '@/components/ui/largeCard';
import {
  DatasetRawReport,
  datasetValidationReportUrl,
} from '@/routes/tools/validationReport/DatasetValidationReport';
import { ValidationReportView } from '@/routes/tools/validationReport/ValidationReportView';
import { useEffect, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import { isInProgress } from '../../data/pollingMachine';
import { DwcdpReport, fetchDwcdpReport } from '../../data/validatorGraphql';
import {
  ValidatorErrorKind,
  validatorErrorKind,
  ValidatorHttpError,
} from '../../data/validatorApi';
import { ValidatorErrorMessage } from '../../validatorErrorMessage';
import type { ReportRendererProps } from '../reportRenderers';
import { ReportSkeleton } from '../ReportSkeleton';

// the validator stores the analysis just after it marks the job as ended
const LATE_REPORT_RETRY_MS = 5000;

type ReportState =
  | { status: 'loading' }
  | { status: 'loaded'; report: DwcdpReport | null }
  | { status: 'error'; kind: ValidatorErrorKind };

function useDwcdpReport(validationKey: string, jobStatus: string, modified?: string | null) {
  const { getGraphqlToken } = useUser();
  const { graphqlEndpoint } = useConfig();
  const [state, setState] = useState<ReportState>({ status: 'loading' });
  const ended = !isInProgress(jobStatus);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async (forceRefresh: boolean) => {
      const token = await getGraphqlToken({ forceRefresh });
      return fetchDwcdpReport({
        graphqlEndpoint,
        token,
        key: validationKey,
        signal: controller.signal,
      });
    };
    const run = (retryIfMissing: boolean) =>
      load(false)
        .catch((error) => {
          const auth =
            error instanceof ValidatorHttpError && (error.status === 401 || error.status === 403);
          if (auth) return load(true);
          throw error;
        })
        .then((report) => {
          if (controller.signal.aborted) return;
          setState({ status: 'loaded', report });
          if (!report && retryIfMissing) timer = setTimeout(() => run(false), LATE_REPORT_RETRY_MS);
        })
        .catch((error) => {
          if (controller.signal.aborted) return;
          const kind =
            error instanceof UserError && error.type === 'UNKNOWN_USER'
              ? 'unauthorized'
              : validatorErrorKind(error);
          setState({ status: 'error', kind });
        });
    run(ended);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
    // getGraphqlToken changes identity with the user only
  }, [validationKey, graphqlEndpoint, getGraphqlToken, ended, modified]);

  return state;
}

export default function DwcDpReport({ validation }: ReportRendererProps) {
  const status = validation.status ?? '';
  const state = useDwcdpReport(validation.key, status, validation.modified);

  return (
    <>
      {state.status === 'loading' && <ReportSkeleton withSteps={false} />}
      {state.status === 'error' && (
        <Card className="g-p-6">
          <p role="alert" className="g-text-red-700">
            <ValidatorErrorMessage kind={state.kind} />
          </p>
        </Card>
      )}
      {state.status === 'loaded' && state.report && (
        <ValidationReportView
          report={state.report}
          downloadUrl={datasetValidationReportUrl(validation.key, state.report.attempt)}
          rawReport={
            <DatasetRawReport
              datasetKey={validation.key}
              attempt={state.report.attempt ?? undefined}
            />
          }
        />
      )}
      {state.status === 'loaded' && !state.report && !isInProgress(status) && (
        <Card className="g-p-6 g-text-slate-600">
          <FormattedMessage
            id="tools.dataValidator.noDwcdpReport"
            defaultMessage="No data package report is available for this validation."
          />
        </Card>
      )}
    </>
  );
}
