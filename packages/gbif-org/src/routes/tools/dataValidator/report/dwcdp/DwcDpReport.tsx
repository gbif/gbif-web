import { useConfig } from '@/config/config';
import { UserError, useUser } from '@/contexts/UserContext';
import { Card } from '@/components/ui/largeCard';
import {
  RawReportJson,
  ValidationReportView,
} from '@/routes/tools/validationReport/ValidationReportView';
import { useCallback, useEffect, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import { isInProgress } from '../../data/pollingMachine';
import { DwcdpReport, fetchDwcdpRawReport, fetchDwcdpReport } from '../../data/validatorGraphql';
import {
  ValidatorErrorKind,
  validatorErrorKind,
  ValidatorHttpError,
} from '../../data/validatorApi';
import { ValidatorErrorMessage } from '../../validatorErrorMessage';
import type { ReportRendererProps } from '../reportRenderers';
import { ReportSkeleton } from '../ReportSkeleton';
import { useLabels } from '../useLabels';

// the validator stores the analysis just after it marks the job as ended
const LATE_REPORT_RETRY_MS = 5000;

function isAuthError(error: unknown) {
  return error instanceof ValidatorHttpError && (error.status === 401 || error.status === 403);
}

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
          if (isAuthError(error)) return load(true);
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

function useLoadRawReport(validationKey: string) {
  const { getGraphqlToken } = useUser();
  const { graphqlEndpoint } = useConfig();

  return useCallback(
    async (signal?: AbortSignal) => {
      const load = async (forceRefresh: boolean) =>
        fetchDwcdpRawReport({
          graphqlEndpoint,
          token: await getGraphqlToken({ forceRefresh }),
          key: validationKey,
          signal,
        });
      return load(false).catch((error) => {
        if (isAuthError(error)) return load(true);
        throw error;
      });
    },
    [validationKey, graphqlEndpoint, getGraphqlToken]
  );
}

function saveJson(value: unknown, fileName: string) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // revoking in the same task can cancel the download in some browsers
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function RawReport({ validationKey }: { validationKey: string }) {
  const loadRawReport = useLoadRawReport(validationKey);
  const [raw, setRaw] = useState<{ loading: boolean; value?: unknown }>({ loading: true });

  useEffect(() => {
    const controller = new AbortController();
    setRaw({ loading: true });
    loadRawReport(controller.signal)
      .then((value) => setRaw({ loading: false, value }))
      .catch(() => {
        if (!controller.signal.aborted) setRaw({ loading: false });
      });
    return () => controller.abort();
  }, [loadRawReport]);

  return <RawReportJson raw={raw.value} loading={raw.loading} />;
}

// the report is stored when the package check ends, so a later step can still fail the job
function FailedAfterValidPackage({ validation }: ReportRendererProps) {
  const labels = useLabels();
  const failedStep = validation.metrics?.stepTypes?.find((step) => step?.status === 'FAILED');
  const step = failedStep?.stepType && (
    <span className="g-font-medium g-text-slate-800">
      {labels.step(failedStep.stepType, 'PENDING')}
    </span>
  );

  return (
    <Card className="g-p-6 g-mb-4">
      <p className="g-text-slate-600">
        {step ? (
          <FormattedMessage
            id="tools.dataValidator.dwcdpFailedAfterValid"
            defaultMessage="The data package is valid, but the validation failed afterwards, at the step {step}."
            values={{ step }}
          />
        ) : (
          <FormattedMessage
            id="tools.dataValidator.dwcdpFailedAfterValidNoStep"
            defaultMessage="The data package is valid, but the validation failed afterwards."
          />
        )}
      </p>
    </Card>
  );
}

export default function DwcDpReport({ validation }: ReportRendererProps) {
  const status = validation.status ?? '';
  const state = useDwcdpReport(validation.key, status, validation.modified);
  const loadRawReport = useLoadRawReport(validation.key);
  const downloadReport = useCallback(
    async () => saveJson(await loadRawReport(), `validation-report-${validation.key}.json`),
    [loadRawReport, validation.key]
  );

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
      {state.status === 'loaded' &&
        state.report?.metadata?.isValid === true &&
        status === 'FAILED' && <FailedAfterValidPackage validation={validation} />}
      {state.status === 'loaded' && state.report && (
        <ValidationReportView
          report={state.report}
          download={{ onDownload: downloadReport }}
          rawReport={<RawReport validationKey={validation.key} />}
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
