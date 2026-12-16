// Copyright The Perses Authors
// Licensed under the Apache License, Version 2.0 (the \"License\");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an \"AS IS\" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { isErrorBody, Korrel8rHTTPError, Korrel8rResponseError } from '../../model';

/** Troubleshooting advice for a failed graph request. */
export function errorAdvice(error: Error): string {
  if (error instanceof Korrel8rResponseError)
    return 'The response is not a valid graph. Check the Korrel8r API version.';
  if (error instanceof Korrel8rHTTPError) {
    if (error.status === 401 || error.status === 403)
      return error.source === 'proxy'
        ? 'Check the Perses proxy Secret, token permissions, and token expiry. The rejection may come from the proxy or Korrel8r.'
        : 'Check Korrel8r credentials and token permissions.';
    if (error.status === 404) return 'Check the datasource API URL and proxy endpoint allowlist.';
    if (error.status === 502 || error.status === 503 || error.status === 504)
      return 'Check the Korrel8r route, service endpoints, pods, and proxy configuration.';
    if (error.status >= 400 && error.status < 500) return 'Check the graph query and datasource configuration.';
    return 'Check the Korrel8r server and Perses proxy logs.';
  }
  if (/timed out/i.test(error.message)) return 'The request timed out. Check Korrel8r and the network, then refresh.';
  return 'Check the datasource URL, network connection, browser CORS, and Perses proxy.';
}

/** The response body retained by Korrel8r errors, if any. */
function errorBody(error: Error): unknown {
  return (error instanceof Korrel8rHTTPError || error instanceof Korrel8rResponseError) &&
    error.body !== '' &&
    error.body !== null &&
    error.body !== undefined
    ? error.body
    : undefined;
}

/** Korrel8r's own {"error": "..."} message, falling back to the JS message. */
function errorMessage(error: Error, body: unknown): string {
  if (isErrorBody(body) && typeof body.error === 'string' && body.error.trim()) return body.error;
  return error.message;
}

/**
 * One message describing a failed graph request: what failed, then what to check. Perses shows a
 * failed query as its `Error.message` only, so there is no separate title or advice field.
 */
export function graphErrorMessage(error: Error): string {
  const body = errorBody(error);
  // OpenShift's router serves this HTML page when a route has no endpoints.
  if (error instanceof Korrel8rHTTPError && error.status === 503 && typeof body === 'string')
    if (body.includes('Application is not available'))
      return 'Korrel8r is unavailable (HTTP 503). Check the route, service endpoints, pods, and proxy configuration.';
  return `${errorMessage(error, body).trim().replace(/\.+$/, '')}. ${errorAdvice(error)}`;
}
