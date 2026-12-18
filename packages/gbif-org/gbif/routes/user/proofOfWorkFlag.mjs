import { secretEnv } from '../../envConfig.mjs';

// Proof of work on account creation is opt-in: set ENABLE_PROOF_OF_WORK=true to enable it.
// Deliberately not a PUBLIC_* variable: Vite would bake those into the browser bundle at build
// time, and the browser could then disagree with the server. Instead the server reads it at start
// and inlines its value into each page (see renderProofOfWorkScript), so both always agree.
export function isProofOfWorkEnabled(env = secretEnv) {
  return env.ENABLE_PROOF_OF_WORK === 'true';
}

// The inline script that tells the browser whether the server requires proof of work
// (read by src/utils/proofOfWorkEnabled.ts). Only a boolean is ever written, so no escaping.
export function renderProofOfWorkScript(enabled, nonce) {
  return `<script nonce="${nonce}">window.__GBIF_PROOF_OF_WORK__=${enabled === true};</script>`;
}
