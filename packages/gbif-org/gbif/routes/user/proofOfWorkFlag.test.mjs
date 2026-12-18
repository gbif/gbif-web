import { describe, expect, it } from 'vitest';
import { isProofOfWorkEnabled, renderProofOfWorkScript } from './proofOfWorkFlag.mjs';

describe('isProofOfWorkEnabled', () => {
  it('is disabled unless ENABLE_PROOF_OF_WORK is exactly "true"', () => {
    expect(isProofOfWorkEnabled({})).toBe(false);
    expect(isProofOfWorkEnabled({ ENABLE_PROOF_OF_WORK: 'false' })).toBe(false);
    expect(isProofOfWorkEnabled({ ENABLE_PROOF_OF_WORK: '1' })).toBe(false);
    expect(isProofOfWorkEnabled({ ENABLE_PROOF_OF_WORK: 'true' })).toBe(true);
  });

  it('ignores PUBLIC_ENABLE_PROOF_OF_WORK, which Vite would bake into the bundle', () => {
    expect(isProofOfWorkEnabled({ PUBLIC_ENABLE_PROOF_OF_WORK: 'true' })).toBe(false);
  });
});

describe('renderProofOfWorkScript', () => {
  it('writes only a boolean', () => {
    expect(renderProofOfWorkScript(true, 'abc')).toBe(
      '<script nonce="abc">window.__GBIF_PROOF_OF_WORK__=true;</script>'
    );
    expect(renderProofOfWorkScript('true', 'abc')).toBe(
      '<script nonce="abc">window.__GBIF_PROOF_OF_WORK__=false;</script>'
    );
  });
});
