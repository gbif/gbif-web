import type {
  DataValidatorDwcdpRawReportQuery,
  DataValidatorDwcdpRawReportQueryVariables,
  DataValidatorDwcdpReportQuery,
  DataValidatorDwcdpReportQueryVariables,
  DataValidatorEmlQuery,
  DataValidatorEmlQueryVariables,
  DataValidatorStatusQuery,
  DataValidatorStatusQueryVariables,
  DataValidatorValidationQuery,
  DataValidatorValidationQueryVariables,
} from '@/gql/graphql';
import { GraphQLService } from '@/services/graphQLService';
import type { Validation } from './types';
import { isValidationKey, ValidatorHttpError } from './validatorApi';

const VALIDATION_QUERY = /* GraphQL */ `
  query DataValidatorValidation($key: ID!) {
    validation(key: $key) {
      key
      created
      modified
      file
      fileSize
      fileFormat
      status
      metrics {
        indexeable
        error
        stepTypes {
          stepType
          status
          executionOrder
          message
        }
        files {
          fileType
          fileName
          rowType
          count
          indexedCount
          extension {
            identifier
            title
            description
            url
          }
          terms {
            term
            rawIndexed
            interpretedIndexed
          }
          issues {
            issue
            issueCategory
            count
            severity
            samples {
              recordId
              relatedData
            }
          }
        }
      }
    }
  }
`;

// enough to tell whether the full result changed: the validator sets modified on every update
const STATUS_QUERY = /* GraphQL */ `
  query DataValidatorStatus($key: ID!) {
    validation(key: $key) {
      key
      status
      modified
    }
  }
`;

const EML_QUERY = /* GraphQL */ `
  query DataValidatorEml($key: ID!) {
    validation(key: $key) {
      key
      eml
    }
  }
`;

// the report as the validator stored it, for the download and the unsupported-version fallback
const DWCDP_RAW_REPORT_QUERY = /* GraphQL */ `
  query DataValidatorDwcdpRawReport($key: ID!) {
    validation(key: $key) {
      key
      dwcdpReport {
        raw
      }
    }
  }
`;

// the same selection as the dataset validation report, so the result fits that report's view
const DWCDP_REPORT_QUERY = /* GraphQL */ `
  query DataValidatorDwcdpReport($key: ID!) {
    validation(key: $key) {
      key
      dwcdpReport {
        datasetKey
        attempt
        version
        metadata {
          started
          finished
          valid
        }
        result {
          descriptorValidation {
            isValid
            hasDataAnalysis
            issues {
              severity
              violationType
              message
              detail
              location
            }
          }
          emlValidation {
            isValid
            isPresent
            issues {
              severity
              violationType
              message
              detail
              location
            }
          }
          resourceAnalysisResults {
            name
            totalRows
            columnStatistics {
              name
              populatedValues
              uniqueValues
            }
            dataTypeViolations {
              resource
              field
              declaredType
              violationCount
              sampleValues
            }
            foreignKeyViolations {
              resource
              fields
              referenceResource
              referenceFields
              violationCount
              sampleRows
            }
            primaryKeyViolation {
              resource
              fields
              violationCount
              sampleRows
            }
          }
        }
      }
    }
  }
`;

type GraphQLErrorLike = {
  extensions?: { code?: string; response?: { status?: number } };
};

const STATUS_BY_CODE: Record<string, number> = {
  NOT_FOUND: 404,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
};

// the GraphQL API passes the validator's HTTP status on in the error extensions
export function upstreamStatus(errors: GraphQLErrorLike[] | undefined): number | undefined {
  for (const error of errors ?? []) {
    const status =
      error.extensions?.response?.status ?? STATUS_BY_CODE[error.extensions?.code ?? ''];
    if (status) return status;
  }
  return undefined;
}

type QueryBase = { graphqlEndpoint: string; token: string; signal?: AbortSignal };

function toError(errors: GraphQLErrorLike[] | undefined, fallbackMessage?: string): Error {
  const status = upstreamStatus(errors);
  if (status) return new ValidatorHttpError(status);
  if (fallbackMessage) return new Error(fallbackMessage);
  return new ValidatorHttpError(404);
}

async function queryValidation<TData extends { validation?: unknown }, TVariables>(
  { graphqlEndpoint, token, signal }: QueryBase,
  query: string,
  variables: TVariables
): Promise<{ validation: NonNullable<TData['validation']>; errors?: GraphQLErrorLike[] }> {
  const service = new GraphQLService({
    endpoint: graphqlEndpoint,
    // nothing in a validation result is localised
    locale: 'en',
    abortSignal: signal,
    authorization: `Bearer ${token}`,
  });
  const response = await service.query<TData, TVariables>(query, variables);
  const body = await response.json();
  const errors = body.errors as GraphQLErrorLike[] | undefined;
  // a field error inside the validation still leaves a usable result
  if (body.data?.validation) {
    return { validation: body.data.validation as NonNullable<TData['validation']>, errors };
  }
  throw toError(errors, body.errors?.[0]?.message);
}

export async function fetchValidation({
  key,
  ...base
}: QueryBase & { key: string }): Promise<Validation> {
  if (!isValidationKey(key)) throw new ValidatorHttpError(404, 'Not a validation key');
  const { validation } = await queryValidation<
    DataValidatorValidationQuery,
    DataValidatorValidationQueryVariables
  >(base, VALIDATION_QUERY, { key });
  return validation;
}

// Polls cheaply: the full result is only fetched again when the job has changed since `previous`.
export async function fetchValidationUpdate({
  previous,
  ...args
}: QueryBase & { key: string; previous?: Validation }): Promise<Validation> {
  if (!previous || !previous.modified) return fetchValidation(args);
  if (!isValidationKey(args.key)) throw new ValidatorHttpError(404, 'Not a validation key');
  const { key, ...base } = args;
  const { validation } = await queryValidation<
    DataValidatorStatusQuery,
    DataValidatorStatusQueryVariables
  >(base, STATUS_QUERY, { key });
  if (validation.status === previous.status && validation.modified === previous.modified) {
    return previous;
  }
  return fetchValidation(args);
}

export async function fetchEml({ key, ...base }: QueryBase & { key: string }): Promise<unknown> {
  if (!isValidationKey(key)) throw new ValidatorHttpError(404, 'Not a validation key');
  const { validation, errors } = await queryValidation<
    DataValidatorEmlQuery,
    DataValidatorEmlQueryVariables
  >(base, EML_QUERY, { key });
  if (validation.eml == null) throw toError(errors);
  return validation.eml;
}

export type DwcdpReport = NonNullable<
  NonNullable<DataValidatorDwcdpReportQuery['validation']>['dwcdpReport']
>;

// null until the validator has stored the analysis
export async function fetchDwcdpReport({
  key,
  ...base
}: QueryBase & { key: string }): Promise<DwcdpReport | null> {
  if (!isValidationKey(key)) throw new ValidatorHttpError(404, 'Not a validation key');
  const { validation, errors } = await queryValidation<
    DataValidatorDwcdpReportQuery,
    DataValidatorDwcdpReportQueryVariables
  >(base, DWCDP_REPORT_QUERY, { key });
  if (validation.dwcdpReport) return validation.dwcdpReport;
  if (errors?.length) throw toError(errors, (errors[0] as { message?: string }).message);
  return null;
}

export async function fetchDwcdpRawReport({
  key,
  ...base
}: QueryBase & { key: string }): Promise<unknown> {
  if (!isValidationKey(key)) throw new ValidatorHttpError(404, 'Not a validation key');
  const { validation, errors } = await queryValidation<
    DataValidatorDwcdpRawReportQuery,
    DataValidatorDwcdpRawReportQueryVariables
  >(base, DWCDP_RAW_REPORT_QUERY, { key });
  const raw = validation.dwcdpReport?.raw;
  if (raw == null) throw toError(errors);
  return raw;
}
