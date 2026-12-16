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

import { Korrel8rHTTPError, Korrel8rResponseError } from '../../model';
import { errorAdvice, graphErrorMessage } from './graphError';

describe('graphErrorMessage', () => {
  it("uses Korrel8r's own error body and appends the 4xx advice", () => {
    const error = new Korrel8rHTTPError(400, 'Bad Request', { error: 'bad class' });
    expect(graphErrorMessage(error)).toBe('bad class. Check the graph query and datasource configuration.');
  });

  it('does not double a trailing full stop', () => {
    const error = new Korrel8rHTTPError(400, 'Bad Request', { error: 'bad class.' });
    expect(graphErrorMessage(error)).toBe('bad class. Check the graph query and datasource configuration.');
  });

  it('falls back to the error message for blank or non-JSON bodies', () => {
    for (const body of ['', null, 'plain text', { error: '  ' }])
      expect(graphErrorMessage(new Korrel8rHTTPError(500, 'Oops', body))).toBe(
        'Korrel8r request failed: 500 Oops. Check the Korrel8r server and Perses proxy logs.',
      );
  });

  it('gives the distinct message for the 503 "Application is not available" router page', () => {
    const error = new Korrel8rHTTPError(503, 'Service Unavailable', '<h1>Application is not available</h1>');
    expect(graphErrorMessage(error)).toBe(
      'Korrel8r is unavailable (HTTP 503). Check the route, service endpoints, pods, and proxy configuration.',
    );
  });

  it('gives a 503 without the router page the generic 5xx advice', () => {
    const error = new Korrel8rHTTPError(503, 'Service Unavailable', { error: 'overloaded' });
    expect(graphErrorMessage(error)).toBe(
      'overloaded. Check the Korrel8r route, service endpoints, pods, and proxy configuration.',
    );
  });

  it('explains an invalid graph response, with the body error when there is one', () => {
    expect(graphErrorMessage(new Korrel8rResponseError({ error: 'backend' }))).toBe(
      'backend. The response is not a valid graph. Check the Korrel8r API version.',
    );
    expect(graphErrorMessage(new Korrel8rResponseError({}))).toBe(
      'Korrel8r returned an invalid graph response. The response is not a valid graph. Check the Korrel8r API version.',
    );
  });

  it('explains a timeout', () => {
    expect(graphErrorMessage(new Error('Korrel8r request timed out after 60 seconds'))).toBe(
      'Korrel8r request timed out after 60 seconds. The request timed out. Check Korrel8r and the network, then refresh.',
    );
  });

  it('gives any other error the generic advice', () => {
    expect(graphErrorMessage(new Error('network down'))).toBe(
      'network down. Check the datasource URL, network connection, browser CORS, and Perses proxy.',
    );
  });
});

describe('errorAdvice', () => {
  it.each([
    [new Korrel8rHTTPError(401, '', '', 'proxy'), /Perses proxy Secret/],
    [new Korrel8rHTTPError(403, '', '', 'direct'), /Korrel8r credentials/],
    [new Korrel8rHTTPError(404, '', ''), /allowlist/],
    [new Korrel8rHTTPError(502, '', ''), /service endpoints/],
    [new Korrel8rHTTPError(504, '', ''), /service endpoints/],
    [new Korrel8rHTTPError(500, '', ''), /server and Perses proxy logs/],
    [new Korrel8rResponseError({}), /API version/],
    [new Error('Korrel8r request timed out'), /timed out/],
  ])('advice for %p', (error, advice) => {
    expect(errorAdvice(error)).toMatch(advice);
  });
});
