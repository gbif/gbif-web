import { useConfig } from '@/config/config';
import { UserError, useUser } from '@/contexts/UserContext';
import { useEffect, useState } from 'react';
import { isInProgress } from '../data/pollingMachine';
import type { Validation } from '../data/types';
import { ValidatorErrorKind, validatorErrorKind, ValidatorHttpError } from '../data/validatorApi';
import { fetchEml } from '../data/validatorGraphql';
import { emlAdapter, EmlView } from './emlAdapter';

export type EmlState =
  | { status: 'loading' }
  | { status: 'loaded'; view: EmlView }
  | { status: 'error'; kind: ValidatorErrorKind };

// an invalid data package ends as FAILED; its EML is still worth reading
export function mayHaveMetadata(validation?: Validation | null) {
  if (!validation) return false;
  if (validation.fileFormat === 'DWCA') return validation.status === 'FINISHED';
  if (validation.fileFormat === 'DWCDP') return !isInProgress(validation.status);
  return false;
}

// no key, no request
export function useEml(validationKey?: string): EmlState {
  const { getGraphqlToken } = useUser();
  const { graphqlEndpoint } = useConfig();
  const [state, setState] = useState<EmlState>({ status: 'loading' });

  useEffect(() => {
    if (!validationKey) return;
    const controller = new AbortController();
    setState({ status: 'loading' });
    const load = async (forceRefresh: boolean): Promise<unknown> => {
      const token = await getGraphqlToken({ forceRefresh });
      return fetchEml({
        graphqlEndpoint,
        token,
        key: validationKey,
        signal: controller.signal,
      });
    };
    load(false)
      .catch((error) => {
        const auth =
          error instanceof ValidatorHttpError && (error.status === 401 || error.status === 403);
        if (auth) return load(true);
        throw error;
      })
      .then((eml) => setState({ status: 'loaded', view: emlAdapter(eml) }))
      .catch((error) => {
        if (controller.signal.aborted) return;
        const kind =
          error instanceof UserError && error.type === 'UNKNOWN_USER'
            ? 'unauthorized'
            : validatorErrorKind(error);
        setState({ status: 'error', kind });
      });
    return () => controller.abort();
    // getGraphqlToken changes identity with the user only
  }, [validationKey, graphqlEndpoint, getGraphqlToken]);

  return state;
}
