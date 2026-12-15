import { createSignedGetHeader } from '@/helpers/auth/authenticatedGet';
import { NotFoundError } from '@/helpers/GraphQL404Error';
import { isValidUuid } from '@/helpers/utils';
import { urlPath } from '@/helpers/urlPath';
import { RESTDataSource } from '@/RESTDataSource';

const ONE_HOUR = 3600;

class ValidationAPI extends RESTDataSource {
  constructor(config) {
    super();
    this.baseURL = config.apiValidator || `${config.apiv1}/validation`;
    this.config = config;
  }

  willSendRequest(path, request) {
    if (this.context.user) {
      const header = createSignedGetHeader(
        this.requestURL(path, request),
        this.config,
        { userName: this.context.user.userName },
      );
      Object.keys(header).forEach((x) => { request.headers[x] = header[x]; });
    }
  }

  async getUsersValidation({ query }) {
    // the base URL itself: a '' path would add a trailing slash
    return this.get(this.baseURL, query, {
      cacheOptions: { ttl: 0 },
    });
  }

  // the job is polled while it runs, so a cached answer would freeze its status
  async getValidation(key) {
    if (!isValidUuid(key)) throw new NotFoundError();
    return this.get(urlPath`/${key}`, undefined, {
      cacheOptions: { ttl: 0 },
    });
  }

  async getEml(key) {
    if (!isValidUuid(key)) throw new NotFoundError();
    return this.get(urlPath`/${key}/eml`, undefined, {
      cacheOptions: { ttl: 0 },
    });
  }

  // the validator stores one report per attempt and type; it only runs attempt 1
  async getValidationReport(key, { attempt = 1, reportType }) {
    if (!isValidUuid(key)) throw new NotFoundError();
    const report = await this.get(urlPath`/${key}/validationreport/${String(attempt)}/${reportType}`, undefined, {
      cacheOptions: { ttl: 0 },
    }).catch((err) => {
      if (err?.extensions?.response?.status === 404) return null;
      throw err;
    });
    return report && typeof report === 'object' ? report : null;
  }

  async getEvaluationCategories() {
    return this.get('/enumeration/EvaluationCategory', undefined, {
      cacheOptions: { ttl: ONE_HOUR },
    });
  }
}

export default ValidationAPI;
