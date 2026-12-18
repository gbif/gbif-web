import { register as registerGitHub } from '../auth/github.ctrl.mjs';
import { register as registerGoogle } from '../auth/google.ctrl.mjs';
import { register as registerLocal } from '../auth/local.ctrl.mjs';
import { register as registerOrcid } from '../auth/orcid.ctrl.mjs';
import { appendUser, disableCache, isAuthenticated } from '../auth/utils.mjs';
import {
  confirmAccount,
  create,
  logout,
  resetPassword,
  updateKnownPassword,
  updatePasswordFromChallengeCode,
  updateProfile,
  whoAmI,
  mailToUser,
  showUserInRegistry,
  createPredicateDownload,
  createSqlDownload,
  cancelDownload,
  postponeDownloadDeletion,
  deleteDownload,
  changeEmail,
  createDerivedDataset,
  updateDerivedDataset,
  getApiToken,
} from './controllers.mjs';
import { getChallenge, requireProofOfWork } from './pow.mjs';
import { isProofOfWorkEnabled } from './proofOfWorkFlag.mjs';

export function register(app) {
  registerLocal(app);
  registerGoogle(app);
  registerGitHub(app);
  registerOrcid(app);

  // disable caching for user-related API endpoints
  app.use('/api/user', disableCache);

  app.post('/api/user/who-am-i', appendUser, whoAmI);
  app.post('/api/user/logout', logout);
  app.post('/api/user/reset-password', resetPassword);
  app.post('/api/user/confirm', confirmAccount);
  app.post('/api/user/update-forgotten-password', updatePasswordFromChallengeCode);
  app.post('/api/user/update-known-password', updateKnownPassword);
  app.put('/api/user/update-profile', appendUser, updateProfile);
  if (isProofOfWorkEnabled()) {
    app.put('/api/user/challenge', getChallenge);
    app.put('/api/user/create', requireProofOfWork, create);
  } else {
    app.put('/api/user/create', create);
  }
  app.put('/api/user/change-email', isAuthenticated, changeEmail);
  app.post('/api/user/token', isAuthenticated, getApiToken);

  app.get('/api/feedback/user/mailto/:user', appendUser, mailToUser);
  app.get('/api/feedback/user/:user', appendUser, showUserInRegistry);

  app.post('/api/user/download/predicate', isAuthenticated, createPredicateDownload);
  app.post('/api/user/download/sql', isAuthenticated, createSqlDownload);
  app.delete('/api/user/download/:key/cancel', isAuthenticated, cancelDownload);
  app.put('/api/user/download/:key/postpone', isAuthenticated, postponeDownloadDeletion);
  app.delete('/api/user/download/:key/delete', isAuthenticated, deleteDownload);

  app.post('/api/user/derived-dataset/register', isAuthenticated, createDerivedDataset);
  app.put('/api/user/derived-dataset/:doi', isAuthenticated, updateDerivedDataset);
}
