import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../auth/gbifAuthRequest.mjs', () => ({ authenticatedRequest: vi.fn() }));
vi.mock('../auth/utils.mjs', () => ({
  fetchWithRetry: vi.fn(),
  setNoCache: vi.fn(),
  generateGraphQLToken: vi.fn(),
  generateToken: vi.fn(),
  removeTokenCookie: vi.fn(),
  setTokenCookie: vi.fn(),
}));
vi.mock('./encrypt.mjs', () => ({ decryptJSON: vi.fn() }));
vi.mock('../../envConfig.mjs', () => ({
  secretEnv: { REGISTRY_API_V1: 'https://registry.test/v1', PUBLIC_API_V1: 'https://api.test/v1' },
}));
vi.mock('./user.model.mjs', async (importOriginal) => ({
  ...(await importOriginal()),
  create: vi.fn(),
}));

const { create: createUser } = await import('./user.model.mjs');
const { create } = await import('./controllers.mjs');

function fakeRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.sendStatus = vi.fn(() => res);
  return res;
}

beforeEach(() => {
  createUser.mockReset();
});

describe('create', () => {
  // Without proof of work in front of it, create sees request bodies nothing has checked yet.
  it.each([
    undefined,
    {},
    { user: null },
    { user: 'x' },
    { user: {} },
    { user: { settings: 'x' } },
  ])('answers 400 rather than throwing for the body %j', (body) => {
    const res = fakeRes();
    expect(() => create({ body }, res)).not.toThrow();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(createUser).not.toHaveBeenCalled();
  });

  it('creates the user from a complete body', async () => {
    createUser.mockResolvedValue({});
    const res = fakeRes();
    create(
      {
        body: {
          user: {
            username: 'jane',
            email: 'jane@example.org',
            password: 'secret',
            settings: { country: 'DK', locale: 'da' },
          },
        },
      },
      res
    );
    expect(createUser).toHaveBeenCalledWith({
      userName: 'jane',
      email: 'jane@example.org',
      password: 'secret',
      settings: { country: 'DK', locale: 'da' },
    });
    await vi.waitFor(() => expect(res.status).toHaveBeenCalledWith(201));
  });
});
