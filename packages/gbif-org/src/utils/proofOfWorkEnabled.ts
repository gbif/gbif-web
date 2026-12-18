declare global {
  // Whether the server requires proof of work on account creation. gbif/server.js sets it on the
  // server and inlines it into each page for the browser (see gbif/routes/user/proofOfWorkFlag.mjs),
  // so the sign-up form always matches what the server expects.
  // eslint-disable-next-line no-var
  var __GBIF_PROOF_OF_WORK__: boolean | undefined;
}

export function isProofOfWorkEnabled(): boolean {
  return globalThis.__GBIF_PROOF_OF_WORK__ === true;
}
