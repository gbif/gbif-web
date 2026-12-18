import compress from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { randomBytes } from 'node:crypto';
import fsp from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { merge } from 'ts-deepmerge';
import { loadEnv } from 'vite';
import { renderCommitScript } from './config/buildInfo.mjs';
import { DIST_DIR } from './config/distDir.mjs';
import logger, { commit } from './config/logger.mjs';
import { helmetConfig } from './helmetConfig.js';
import { register as registerRobots } from './routes/robots/index.mjs';
import { register as registerSitemaps } from './routes/sitemaps/endpoints.mjs';
import { register as registerUser } from './routes/user/endpoints.mjs';
import { isProofOfWorkEnabled, renderProofOfWorkScript } from './routes/user/proofOfWorkFlag.mjs';
import { register as registerAdmin } from './routes/admin/endpoints.mjs';
import { register as registerProxies } from './routes/proxy/proxy.mjs';
import { register as registerResourceSearch } from './routes/resourceSearch/endpoints.mjs';
import { getRuntimeSettings } from './config/runtimeSettings.mjs';
import { renderEarlyErrorScript } from './routes/clientErrors/clientErrors.mjs';
import { register as registerClientErrors } from './routes/clientErrors/endpoints.mjs';
import { escapeForScript as escapeScriptText } from '../src/utils/escapeForScript.js';
import { toSafeLocation } from '../src/utils/localPath.js';
import {
  createGetPostRenderRedirect,
  createGetPreRenderRedirect,
  getRenamedSearchParamRedirect,
} from './middleware/redirects.mjs';
import { requestLogger } from './middleware/requestLogger.mjs';
import { createStaticHeaders } from './middleware/staticHeaders.mjs';
// Load environment variables from .env files and merge them with process.env.
const envFile = loadEnv('', process.cwd(), ['PUBLIC_']);
const env = merge(envFile, process.env);

const IS_PRODUCTION = env.NODE_ENV === 'production';
// The server bundle is built with source maps. Use them so logged stack traces from server-side
// rendering point at src/ files rather than the bundled entry.server.js. Not free: Node parses the
// ~7 MB map when the bundle loads, and the first stack trace read takes about 100 ms. Measured
// at roughly 50 MB extra heap per process.
if (IS_PRODUCTION) process.setSourceMapsEnabled(true);
// Read by the server render (graphQLService sends it to graphql-api) and inlined into each page
// for the browser. See getBuildCommit.
globalThis.__GBIF_COMMIT__ = commit;
// Read at runtime, not baked into the bundle, so the sign-up form always matches the server.
// Inlined into each page for the browser. See src/utils/proofOfWorkEnabled.ts.
const proofOfWorkEnabled = isProofOfWorkEnabled();
globalThis.__GBIF_PROOF_OF_WORK__ = proofOfWorkEnabled;
const PORT = parseInt(env.PORT || 3000);

// The early error script, which also switches on error reporting in the page (see
// src/utils/clientErrorReporting.ts). Left out while reporting is switched off from Backstage.
const earlyErrorScript = (nonce) =>
  getRuntimeSettings().clientErrorReporting ? renderEarlyErrorScript(nonce) : '';

const getPostRenderRedirect = createGetPostRenderRedirect(env);
const getPreRenderRedirect = createGetPreRenderRedirect(env);

// The built HTML template is a static build artifact in production; it cannot
// change without a redeploy (which restarts the process and clears this cache),
// so read it once instead of on every SSR request. Dev re-reads per request so
// template edits show up on reload.
let cachedProdTemplate;

async function main() {
  const app = express();
  // Share a single HTTP server between Express and Vite's HMR. Without this, Vite's
  // middleware mode spins up its own server for HMR on a different port, and the
  // browser-side HMR client can't reach it — repeated WS reconnect failures cause
  // @vite/client to fall back to full reloads in a loop when PORT is not the default.
  const httpServer = createHttpServer(app);

  // Errors reported by browsers. Before the body parsers below, so its own size limit applies.
  registerClientErrors(app, { logger });

  // Add middleware for parsing requests
  app.use(
    express.json({
      limit: '1mb',
    })
  );
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(compress());

  // Middleware to set default Cache-Control header
  app.use((req, res, next) => {
    res.set('Cache-Control', 'public, max-age=600, must-revalidate'); // Default cache for 10 minutes
    next();
  });

  app.use(requestLogger);

  // Middleware to set shorter cache for responses with status code above 400
  app.use((req, res, next) => {
    const originalSend = res.send;
    res.send = function (body) {
      if (res.statusCode >= 400) {
        res.set('Cache-Control', 'public, max-age=10, must-revalidate'); // Short cache for 10 seconds
      }
      originalSend.call(this, body);
    };
    next();
  });

  // A fresh nonce per response, for the Content-Security-Policy and the inline scripts in the page.
  app.use((req, res, next) => {
    res.locals.cspNonce = randomBytes(16).toString('base64');
    next();
  });

  if (IS_PRODUCTION) {
    const environmentEndpoints = [
      env.PUBLIC_BASE_URL,
      env.PUBLIC_TRANSLATIONS_ENTRY_ENDPOINT,
      env.PUBLIC_COUNT_ENDPOINT,
      env.PUBLIC_V1_ENDPOINT,
      env.PUBLIC_VALIDATOR_API,
      env.PUBLIC_GRAPHQL_ENDPOINT,
      env.PUBLIC_GRAPHQL_ENDPOINT_CLIENT,
      env.PUBLIC_FORMS_ENDPOINT,
      env.PUBLIC_FEEDBACK_ENDPOINT,
      env.PUBLIC_FORMS_ENDPOINT_CLIENT,
    ].filter((endpoint) => typeof endpoint === 'string');

    // A local production run (npm start) may point any PUBLIC_* service at localhost. Allow the
    // origins of those, now that the CSP no longer allows localhost:* wholesale. Deployed
    // environments never use localhost, so this adds nothing there.
    // *_SERVER settings are only used server-side (the browser never calls them), so skip those.
    const localOrigins = Object.entries(env)
      .filter(
        ([key, value]) =>
          key.startsWith('PUBLIC_') && !key.endsWith('_SERVER') && typeof value === 'string'
      )
      .map(([, value]) => {
        try {
          const url = new URL(value.trim());
          const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
          const isWeb = ['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol);
          return isLocal && isWeb ? url.origin : null;
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    helmetConfig.contentSecurityPolicy.directives.defaultSrc.push(
      ...new Set([...environmentEndpoints, ...localOrigins])
    );

    app.use(helmet(helmetConfig));
  }

  // Widget routes must be embeddable in third-party iframes.
  // Run after helmet so we can surgically override only the framing headers.
  // Set PUBLIC_WIDGET_FRAME_ANCESTORS to restrict to specific origins, e.g.
  // "https://www.example.com https://partner.org". Defaults to * (same as old site behaviour).
  const widgetFrameAncestors = env.PUBLIC_WIDGET_FRAME_ANCESTORS || '*';
  app.use('/api/widgets', (req, res, next) => {
    res.removeHeader('X-Frame-Options');
    const csp = res.getHeader('Content-Security-Policy');
    if (typeof csp === 'string') {
      const updated = csp.includes('frame-ancestors')
        ? csp.replace(/frame-ancestors[^;]*/g, `frame-ancestors ${widgetFrameAncestors}`)
        : `${csp}; frame-ancestors ${widgetFrameAncestors}`;
      res.setHeader('Content-Security-Policy', updated);
    } else {
      res.setHeader('Content-Security-Policy', `frame-ancestors ${widgetFrameAncestors}`);
    }
    next();
  });

  // Images in public/img/public are meant to be hotlinked by third-party sites (e.g. logos).
  // Helmet defaults to Cross-Origin-Resource-Policy: same-origin, which makes browsers refuse
  // to load them from other origins. Override it for this path only, and allow CORS so they
  // can also be fetched or drawn to a canvas.
  app.use('/img/public', (req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Access-Control-Allow-Origin', '*');
    next();
  });

  // Set up middleware based on the environment.
  let viteDevServer;

  if (!IS_PRODUCTION) {
    const vite = await import('vite');

    viteDevServer = await vite.createServer({
      root: process.cwd(),
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'custom',
      configFile: './gbif/vite.config.ts',
    });

    app.use(viteDevServer.middlewares);
  } else {
    const clientDir = path.join(DIST_DIR, 'client');
    app.use(
      express.static(clientDir, { index: false, setHeaders: createStaticHeaders(clientDir) })
    );
    app.use(express.static('public', { index: false }));
  }

  registerUser(app);
  registerAdmin(app);
  registerProxies(app);
  registerResourceSearch(app);
  registerSitemaps(app);
  registerRobots(app);

  // add middleware to add referer as a short lived cookie (5 minutes)
  app.use('*/download/request', (req, res, next) => {
    // if there is a source query param, then use that as a fallback referer
    const referer = req.get('Referer');
    let source = req.query.source;
    if (referer && referer !== '') {
      try {
        // get domain from referer
        const refererUrl = new URL(referer);
        const refererDomain = refererUrl.hostname;
        source = refererDomain;
      } catch (e) {
        // do nothing
      }
    }

    if (source && source !== '') {
      res.cookie('refererSource', source, {
        maxAge: 5 * 60 * 1000,
        httpOnly: false,
        secure: false,
      });
    }

    // External sites can POST a predicate here (form submission) instead of putting it in
    // the URL, since predicates can be far larger than URLs safely support. It's embedded
    // directly into the rendered page below (window.__INITIAL_PREDICATE__) rather than
    // stored server-side, so there's no cookie size limit and no shared cache to maintain.
    if (
      req.method === 'POST' &&
      typeof req.body?.predicate === 'string' &&
      req.body.predicate.trim() !== ''
    ) {
      // Only ever inject something that actually parses as JSON - malformed input is silently
      // dropped rather than handed to the client, since it can't be a real predicate anyway.
      try {
        JSON.parse(req.body.predicate);
        res.locals.initialPredicate = req.body.predicate;
      } catch (e) {
        // not valid JSON - ignore it, the editor just starts empty
      }
    }

    next();
  });

  // Redirects that can be decided before rendering, saving the cost of an SSR pass. Only safe for
  // paths that are known never to match a route in the React app.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const redirectTo = getRenamedSearchParamRedirect(req) ?? getPreRenderRedirect(req);
    if (redirectTo) return res.redirect(302, toSafeLocation(redirectTo));
    next();
  });

  // Handle server-side rendering.
  app.use('*', async (req, res, next) => {
    const url = req.originalUrl;

    try {
      let template;
      let render;

      if (!IS_PRODUCTION) {
        template = await fsp.readFile('gbif/index.html', 'utf8');
        template = await viteDevServer.transformIndexHtml(url, template);
        render = (await viteDevServer.ssrLoadModule('src/gbif/entry.server.tsx')).render;
      } else {
        cachedProdTemplate ??= await fsp.readFile(
          path.join(DIST_DIR, 'client/gbif/index.html'),
          'utf8'
        );
        template = cachedProdTemplate;
        render = (await import(pathToFileURL(path.join(DIST_DIR, 'server/entry.server.js')).href))
          .render;
      }

      try {
        const {
          appHtml,
          headHtml,
          htmlAttributes,
          bodyAttributes,
          statusCode,
          cacheControl,
          rootDir,
          messagesPath,
          messagesClientUrl,
        } = await render(req, { nonce: res.locals.cspNonce });
        if (cacheControl) {
          res.set('Cache-Control', cacheControl);
        }
        if (req?.query?.preview === 'true') {
          res.set('Cache-Control', 'public, max-age=0, must-revalidate, no-cache, no-store');
        }

        const testClass = env.PUBLIC_TEST_SITE === 'true' ? 'gbif-test-site' : '';

        // Inline the tiny versioned messages path (not the ~438 KB dictionary) and kick off the
        // fetch here in <head> so it goes out at HTML-parse time, parallel with the JS downloads -
        // rather than inside hydrate(), which can't run until the route bundle has loaded.
        // entry.client.tsx reuses this promise; it resolves to null on failure so the client falls
        // back to the path-based load. Escaping `<` keeps the value inside the script element.
        const escapeForScript = (value) => escapeScriptText(JSON.stringify(value));
        const nonceAttr = `nonce="${res.locals.cspNonce}"`;
        const i18nScript = messagesPath
          ? `<script ${nonceAttr}>window.__I18N_MESSAGES_PATH__=${escapeForScript(messagesPath)};` +
            (messagesClientUrl
              ? `window.__I18N_MESSAGES_PROMISE__=fetch(${escapeForScript(
                  messagesClientUrl
                )}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});`
              : '') +
            `</script>`
          : '';

        // First in <head>: the commit, and catching errors from before the app starts.
        const commitScript =
          renderCommitScript(commit, res.locals.cspNonce) +
          renderProofOfWorkScript(proofOfWorkEnabled, res.locals.cspNonce) +
          earlyErrorScript(res.locals.cspNonce);

        // Predicate posted to */download/request (see the referer-source middleware above),
        // inlined so the client can pick it up once on this response - see consumeInitialPredicate.
        const predicateScript = res.locals.initialPredicate
          ? `<script ${nonceAttr}>window.__INITIAL_PREDICATE__=${escapeForScript(
              res.locals.initialPredicate
            )};</script>`
          : '';

        const html = template
          .replace(
            '<html class="g-m-0 g-p-0">',
            `<html ${htmlAttributes} class="g-m-0 g-p-0 ${testClass}">`
          )
          .replace(
            '<body style="margin: 0; padding: 0" class="gbif">',
            `<body ${bodyAttributes} style="margin: 0; padding: 0" class="gbif">`
          )
          .replace(
            '<div id="app" class="gbif">',
            `<div id="app" class="gbif" dir="${rootDir ?? 'ltr'}">`
          )
          .replace('<!--head-html-->', headHtml + commitScript + i18nScript + predicateScript)
          .replace('<!--app-html-->', appHtml);

        res.setHeader('Content-Type', 'text/html');

        // Redirects checked after the render. These could move to getPreRenderRedirect above
        // over time to skip the render cost.
        const { redirectTo, force } = getPostRenderRedirect(req, res);

        // Path-only redirects only apply when the route would otherwise 404. Forced redirects
        // (e.g. query-param redirects like /resource/search?contentType=literature) target a path
        // that may be a valid route on its own, so they must fire even on a 200 response.
        if (redirectTo && (force || statusCode === 404)) {
          res.redirect(302, toSafeLocation(redirectTo));
        } else {
          res.status(statusCode).end(html);
        }
        // return statusCode === 404 ? res.status(statusCode).end(html);
      } catch (e) {
        // Handle possible redirections thrown by the render function. Loaders can build the
        // Location from URL params, so it is checked before it is sent.
        if (e instanceof Response && e.status >= 300 && e.status <= 399) {
          return res.redirect(e.status, toSafeLocation(e.headers.get('Location')));
        }

        // Try to extract a status property from the error. If no status is provided just fall back to status 500.
        let status = 500;
        if (
          typeof e === 'object' &&
          'status' in e &&
          typeof e.status === 'number' &&
          Number.isInteger(e.status)
        ) {
          status = e.status;
        }

        // Log the server-side render failure before serving the fallback page. Without this the
        // server silently swallowed render errors, leaving no trace of why a user got the fallback.
        // 4xx statuses (e.g. a 404 thrown by a route loader) are expected, so they are logged at
        // 'warn'; anything else is an unexpected render failure logged at 'error' with the full stack.
        const renderError =
          e instanceof Error
            ? e
            : new Error(typeof e === 'string' ? e : 'Server-side render failed');
        if (status >= 500) {
          logger.logError(renderError, { url, status });
        } else {
          logger.warn(`Server-side render returned ${status} for ${url}`, {
            url,
            status,
            errors: [
              {
                message: renderError.message,
              },
            ],
          });
        }

        // Lazily load the fallback HTML only when render fails. Doing the read +
        // viteDevServer.transformIndexHtml on every request was wasted work on the happy path
        // and exposed a race with graphql-codegen --watch where the inline <style> block in
        // fallback.html is processed by PostCSS/Tailwind while a generated .json/.ts is being
        // rewritten — surfacing as "Failed to parse JSON file" mid-startup.
        let fallbackHtmlFile = await fsp.readFile(
          IS_PRODUCTION ? path.join(DIST_DIR, 'client/gbif/fallback.html') : 'gbif/fallback.html',
          'utf8'
        );
        if (!IS_PRODUCTION) {
          fallbackHtmlFile = await viteDevServer.transformIndexHtml(url, fallbackHtmlFile);
        }
        // The fallback renders the whole app in the browser, so it needs the commit and the
        // proof-of-work flag too.
        fallbackHtmlFile = fallbackHtmlFile.replace(
          '<!--head-html-->',
          renderCommitScript(commit, res.locals.cspNonce) +
            renderProofOfWorkScript(proofOfWorkEnabled, res.locals.cspNonce) +
            earlyErrorScript(res.locals.cspNonce)
        );

        res
          .setHeader('Content-Type', 'text/html')
          .setHeader('Cache-Control', 'no-cache')
          .status(status)
          .send(fallbackHtmlFile);

        return;
      }
    } catch (error) {
      // This catch block could be reached and is not a pretty view for the end user, but is i very unlikely as it will only happen if the build files can't be found.
      // This will never happen in real life once our end to end tests are in use as the entire site wouldn't work.

      if (!IS_PRODUCTION) {
        viteDevServer.ssrFixStacktrace(error);
      }

      logger.logError(error instanceof Error ? error : new Error(String(error)), {
        url,
        response: {
          statusCode: 500,
        },
        message: 'Failed to load SSR template or render module',
      });
      res.status(500).end(error.stack);
    }
  });

  httpServer.listen(PORT, () => {
    logger.info('Server started successfully', { port: PORT, environment: env.NODE_ENV });
  });

  process.on('unhandledRejection', function (reason, p) {
    logger.logError(new Error('Unhandled Promise Rejection'), {
      reason: reason?.toString(),
      promise: p?.toString(),
    });
    // There is not much else to do here. Keep track of the logs and make sure this never happens. There should be no unhandled rejections.
  });
  process.on('uncaughtException', function (err) {
    // eslint-disable-next-line no-console
    console.error('FATAL: Uncaught exception.');
    console.error(err.stack || err);
    setTimeout(function () {
      process.exit(1);
    }, 200);
    // log.error('FATAL: Uncaught exception.');
    // log.error(err.stack || err);
  });
}

main();
