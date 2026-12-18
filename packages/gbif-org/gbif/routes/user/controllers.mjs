import logger from '../../config/logger.mjs';
import {
  generateGraphQLToken,
  generateToken,
  removeTokenCookie,
  setNoCache,
  setTokenCookie,
} from '../auth/utils.mjs';
import {
  changePassword,
  confirm as confirmUser,
  create as createUser,
  getClientUser,
  resetPassword as resetUserPassword,
  sanitizeUpdatedUser,
  updateForgottenPassword,
  update as updateUser,
  createDownload,
  deleteDownload as deleteUserDownload,
  postponeDownloadDeletion as postponeUserDownloadDeletion,
  cancelDownload as cancelUserDownload,
  changeEmail as changeUserEmail,
  createDerivedDataset as createUserDerivedDataset,
  updateDerivedDataset as updateUserDerivedDataset,
  getUserApiToken,
  userPathSegment,
} from './user.model.mjs';
import _ from 'lodash';
import { decryptJSON } from './encrypt.mjs';
/**
 * Gets the user associated with the token in the cookie
 */
export function whoAmI(req, res) {
  try {
    if (!req.user) {
      return res.sendStatus(204);
    }
    const user = getClientUser(req.user);
    let graphqlToken = generateGraphQLToken(user);
    res.json({ user, graphqlToken });
  } catch (err) {
    res.sendStatus(err.status ?? 500);
  }
}

/*
 * Logs the user out by removing the token cookie
 */
export function logout(req, res, next) {
  removeTokenCookie(res);
  res.send('Logged out');
}

/**
 * Ask for a new password to be sent to the user associated with the username or email
 */
export async function resetPassword(req, res) {
  const userNameOrEmail = trimmed(req.body?.userNameOrEmail);
  try {
    if (!userNameOrEmail) {
      return res.status(400).json({ message: 'Email is required' });
    }

    // Call the resetPassword function from user model
    await resetUserPassword(userNameOrEmail);

    res.json({ message: 'MAIL_CONFIRMATION' });
  } catch (error) {
    logger.logError(error, { context: 'password_reset', userNameOrEmail });
    // Always return success to prevent email enumeration attacks
    res.json({ message: 'MAIL_CONFIRMATION' });
  }
}

/**
 * Confirm user creation from mail link
 */
export async function confirmAccount(req, res) {
  confirmUser(req.body?.code, trimmed(req.body?.username))
    .then(function (user) {
      let token = generateToken(user); // Generate token with a 7-day expiration
      const clientUser = getClientUser(user);
      setTokenCookie(res, token);
      res.json({ user: clientUser });
    })
    .catch(handleError(res));
}

/**
 * Updates the password from a short lived token sent to the users email previously.
 * The token is validated and the new password is set.
 */
export async function updatePasswordFromChallengeCode(req, res) {
  updateForgottenPassword({ ...req.body, userName: trimmed(req.body?.userName) })
    .then(function (user) {
      let token = generateToken(user);
      user = getClientUser(user);
      setTokenCookie(res, token);
      res.json({ user });
    })
    .catch(handleError(res, 422));
}

/**
 * Change my password using the existing as authentication
 */
export function updateKnownPassword(req, res) {
  changePassword(req.get('authorization'), req.body.password)
    .then(function () {
      res.status(204);
      res.json({ type: 'PASSWORD_CHANGED' });
    })
    .catch(handleError(res, 401));
}

/**
 * Confirm email change request
 */
export function changeEmail(req, res) {
  changeUserEmail(req.body, req.user.userName)
    .then(function () {
      return res.json({ type: 'EMAIL_CHANGED' });
    })
    .catch(handleError(res, 403));
}

/**
 * Updates the user profile information
 */
export async function updateProfile(req, res) {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'User not authenticated' });
    }
    // Sanitize the user input first, similar to portal16
    let user = sanitizeUpdatedUser(req.body);
    // Preserve critical fields from the original user, users are not allowed to change username and system settings
    user.userName = req.user.userName;
    user.roles = req.user.roles;
    user.systemSettings = req.user.systemSettings;

    const response = await updateUser(req.user.userName, user);

    // Return the response from the API
    res.json(response);
  } catch (error) {
    logger.logError(error, { context: 'profile_update', userName: req.user?.userName });
    const status = error.status || error.statusCode || 500;
    res.status(status).json({ message: 'Profile update failed' });
  }
}

/**
 * Creates a new user
 */
export function create(req, res) {
  setNoCache(res);
  const body = req.body?.user;
  if (!body || typeof body !== 'object' || !body.settings || typeof body.settings !== 'object') {
    res.status(400);
    return res.json({ error: 'username, email and password and country are required' });
  }
  let user = {
    userName: body.username,
    email: body.email,
    password: body.password,
    settings: {
      country: body.settings.country,
      locale: body.settings.locale ?? 'en',
    },
  };
  if (!user.userName || !user.email || !user.password || !user.settings.country) {
    res.status(400);
    return res.json({ error: 'username, email and password and country are required' });
  }
  createUser(user)
    .then(function () {
      res.status(201);
      res.json({ type: 'CONFIRM_MAIL' });
    })
    .catch(function (err) {
      if (err.statusCode < 500) {
        res.status(err.statusCode || 422);
        res.json({ error: err.message ?? 'INVALID_REQUEST' });
      } else {
        logger.logError(err, { context: 'user_creation', userName: user.userName });
        res.sendStatus(500);
      }
    });
}

/**
 * Initiate a predicate download based on query parameters.
 */
export function createPredicateDownload(req, res) {
  createDownload(req.user, req.body, req?.query?.source)
    .then(function (download) {
      res.status(201);
      setNoCache(res);
      res.json({ downloadKey: download });
    })
    .catch(handleError(res, 422));
}

/**
 * Initiate a predicate download based on query parameters.
 */
export function createSqlDownload(req, res) {
  if (!req.body.sql || req.body.format !== 'SQL_TSV_ZIP') {
    res.status(400);
    return res.json({ error: 'SQL query and format are required for this download type' });
  }
  createDownload(req.user, req.body, req?.query?.source)
    .then(function (download) {
      res.status(201);
      setNoCache(res);
      res.json({ downloadKey: download });
    })
    .catch(handleError(res, 422));
}

export function cancelDownload(req, res) {
  setNoCache(res);
  const username = _.get(req, 'user.userName');
  if (!username) {
    res.status(401);
    return res.send();
  }
  cancelUserDownload({ key: req.params.key, type: req.query.type, username })
    .then(function () {
      res.status(204);
      res.send();
    })
    .catch(function (err) {
      res.status(err.statusCode || 500);
      res.send();
    });
}

export function postponeDownloadDeletion(req, res) {
  setNoCache(res);
  const username = _.get(req, 'user.userName');
  if (!username) {
    res.status(401);
    return res.send();
  }
  postponeUserDownloadDeletion({ key: req.params.key, type: req.query.type, username })
    .then(function () {
      res.status(204);
      res.send();
    })
    .catch(function (err) {
      res.status(err.statusCode || 500);
      res.send();
    });
}

export function deleteDownload(req, res) {
  setNoCache(res);
  const username = _.get(req, 'user.userName');
  if (!username) {
    res.status(401);
    return res.send();
  }
  deleteUserDownload({ key: req.params.key, type: req.query.type, username })
    .then(function () {
      res.sendStatus(204);
    })
    .catch(function (err) {
      console.log(err);
      res.status(err.statusCode || 500);
      res.send();
    });
}

export async function createDerivedDataset(req, res) {
  setNoCache(res);
  try {
    const response = await createUserDerivedDataset(req.body, req.user.userName);
    return res.send(response);
  } catch (error) {
    const code = error.statusCode || 500;
    const message = error.body || error.message || 'Unknown error';
    res.status(code).json({ message, code });
  }
}

export async function updateDerivedDataset(req, res) {
  setNoCache(res);
  try {
    const response = await updateUserDerivedDataset(req.body, req.params.doi, req.user.userName);
    return res.send(response);
  } catch (error) {
    const code = error.statusCode || 500;
    const message = error.body || error.message || 'Unknown error';
    res.status(code).json({ message, code });
  }
}

/**
 * User names and emails typed into a form (or filled in by autofill) often carry a stray space.
 * Trim them here, so the model's strict check only rejects values that are really wrong. Only
 * spaces and tabs are removed. Other whitespace, like a non-breaking space, which the registry
 * would not trim either, is left for the check to reject rather than quietly dropped.
 */
function trimmed(value) {
  return typeof value === 'string' ? value.replace(/^[ \t]+|[ \t]+$/g, '') : value;
}

export async function getApiToken(req, res) {
  setNoCache(res);
  try {
    const { token, expiresAt } = await getUserApiToken(req.user.userName);
    res.json({ token, expiresAt });
  } catch (err) {
    logger.warn('Could not get an API token for the user', {
      status: err?.statusCode,
      error: err?.message,
    });
    res.status(502).json({ message: 'Could not get an API token' });
  }
}

/*
General handler for errors. Essentially return no information but an error code and log the error.
The front end will have to provide generic error handling.
*/
function handleError(res, statusCode = 500) {
  return function (err) {
    const status = err.status || err.statusCode || statusCode;
    if (status < 500) {
      logger.warn('Request error (client side)', { error: err.message, status });
    } else {
      logger.logError(err, { context: 'server_error', status });
    }
    res.sendStatus(status);
  };
}

export function showUserInRegistry(req, res) {
  if (!req?.user?.email?.endsWith('@gbif.org')) {
    res.sendStatus(403); // this test doesn't matter much as the registry requires a login to show the data anyhow. But it does avoid leaking the username of the person creating the issue.
  } else {
    const userCode = req.params.user;
    try {
      const user = decryptJSON(userCode);
      res.redirect(302, `${process.env.PUBLIC_REGISTRY}/user/${userPathSegment(user.userName)}`);
    } catch (err) {
      res.sendStatus(500);
    }
  }
}

export function mailToUser(req, res) {
  if (!req?.user?.email?.endsWith('@gbif.org')) {
    res.sendStatus(403); // this test doesn't matter much as the registry requires a login to show the data anyhow
  } else {
    const userCode = req.params.user;
    try {
      const referer = req?.headers?.referer;
      if (!referer) {
        res.status(500);
        return res.send(
          'No referer present. Perhaps you copy pasted the link or opened it in a new tab.'
        );
      }
      const issueNr = referer.substring(referer.lastIndexOf('/') + 1);
      const user = decryptJSON(userCode);
      const body = `There has been activity on the message you logged via the GBIF feedback system: ${referer}

          You need a Github account to participate in the discussion.
          Did you know you can link your Github user profile to GBIF?

          Thanks,
          GBIF Helpdesk`;
      res.redirect(
        302,
        `mailto:${
          user.email
        }?subject=GBIF Feedback system - ticket ${issueNr}&body=${encodeURIComponent(body)}`
      );
    } catch (err) {
      res.sendStatus(500);
    }
  }
}
