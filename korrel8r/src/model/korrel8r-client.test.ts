// Copyright The Perses Authors
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// https://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import type { MockedFunction } from 'vitest';

import { Korrel8rHTTPError } from './api-types';
import { createKorrel8rClient } from './korrel8r-client';

const mockFetch = vi.fn() as MockedFunction<typeof fetch>;
const originalFetch = globalThis.fetch;
beforeAll(() => {
  globalThis.fetch = mockFetch;
});
afterAll(() => {
  globalThis.fetch = originalFetch;
});
beforeEach(() => {
  mockFetch.mockReset();
});

test('loads domains and domain classes through the proxy', async () => {
  mockFetch
    .mockResolvedValueOnce({
      ok: true,
      json: async () => [{ name: 'k8s' }],
    } as Response)
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ['Pod', 'Deployment'],
    } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  expect(await client.listDomains()).toEqual([{ name: 'k8s' }]);
  expect(await client.listClasses('k8s')).toEqual(['Pod', 'Deployment']);
  expect(mockFetch).toHaveBeenNthCalledWith(1, '/proxy/korrel8r/domains', {
    method: 'GET',
    signal: expect.any(AbortSignal),
  });
  expect(mockFetch).toHaveBeenNthCalledWith(2, '/proxy/korrel8r/domain/k8s/classes', {
    method: 'GET',
    signal: expect.any(AbortSignal),
  });
});

test("preserves a metadata request's proxy 403 response", async () => {
  const body = { error: 'Endpoint not allowed' };
  mockFetch.mockResolvedValue({
    ok: false,
    status: 403,
    statusText: 'Forbidden',
    text: async () => JSON.stringify(body),
  } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  await expect(client.listDomains()).rejects.toMatchObject({
    name: 'Korrel8rHTTPError',
    status: 403,
    body,
    source: 'proxy',
  });
});

test('posts a neighbors request to the configured Perses proxy', async () => {
  const graph = { nodes: [], edges: [] };
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => graph,
  } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  const start = { queries: ['k8s:Pod:example'], constraint: { limit: 10 } };
  const signal = new AbortController().signal;

  expect(await client.graphNeighbors(start, 2, signal)).toEqual(graph);
  expect(mockFetch).toHaveBeenCalledWith('/proxy/korrel8r/graphs/neighbors?rules=true', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ start, depth: 2 }),
    signal: expect.any(AbortSignal),
  });
});

test('omits depth when unset and sends an explicit depth of 0', async () => {
  const graph = { nodes: [], edges: [] };
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => graph,
  } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  const start = { queries: ['k8s:Pod:example'] };

  // No depth: Korrel8r picks its own default.
  await client.graphNeighbors(start);
  expect(mockFetch).toHaveBeenLastCalledWith(
    '/proxy/korrel8r/graphs/neighbors?rules=true',
    expect.objectContaining({ body: JSON.stringify({ start }) }),
  );

  // Depth 0: only the start query results, no neighbors.
  await client.graphNeighbors(start, 0);
  expect(mockFetch).toHaveBeenLastCalledWith(
    '/proxy/korrel8r/graphs/neighbors?rules=true',
    expect.objectContaining({ body: JSON.stringify({ start, depth: 0 }) }),
  );
});

test('posts a goal graph request with multiple goal classes', async () => {
  const graph = { nodes: [], edges: [{ start: 'mock:foo', goal: 'mock:bar' }] };
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => graph,
  } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  const start = { queries: ['mock:foo:x'] };
  const goals = ['mock:bar', 'mock:baz'];
  const signal = new AbortController().signal;
  expect(await client.graphGoals(start, goals, signal)).toEqual(graph);
  expect(mockFetch).toHaveBeenCalledWith(
    '/proxy/korrel8r/graphs/goals?rules=true',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ start, goals }),
      signal: expect.any(AbortSignal),
    }),
  );
});

test('preserves the entire JSON body of an unsuccessful goals request', async () => {
  const body = { error: 'Forbidden', details: { missing: ['graphs/goals'] } };
  mockFetch.mockResolvedValue({
    ok: false,
    status: 403,
    statusText: 'Forbidden',
    text: async () => JSON.stringify(body),
  } as Response);
  const client = createKorrel8rClient({ directUrl: 'https://example.test/api/v1alpha1/' }, {});
  const request = client.graphGoals({ queries: ['k8s:Pod:example'] }, ['log:record']);
  await expect(request).rejects.toBeInstanceOf(Korrel8rHTTPError);
  await expect(request).rejects.toMatchObject({
    status: 403,
    statusText: 'Forbidden',
    body,
  });
  expect(mockFetch).toHaveBeenCalledWith(
    'https://example.test/api/v1alpha1/graphs/goals?rules=true',
    expect.objectContaining({
      body: JSON.stringify({
        start: { queries: ['k8s:Pod:example'] },
        goals: ['log:record'],
      }),
    }),
  );
});

test('preserves invalid successful graph bodies for diagnosis', async () => {
  const body = { nodes: [{ class: 'mock:foo', count: 1, queries: 'wrong' }] };
  mockFetch.mockResolvedValue({ ok: true, json: async () => body } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  await expect(client.graphNeighbors({ queries: ['mock:foo:x'] })).rejects.toMatchObject({
    name: 'Korrel8rResponseError',
    body,
  });
});

test.each([
  { nodes: [{ class: 'mock:foo', count: -1 }] },
  { nodes: [{ class: 'mock:foo', count: 1.5 }] },
  {
    nodes: [
      {
        class: 'mock:foo',
        count: 1,
        queries: [{ query: 'x', count: 1, statuses: [{ status: 'ok', count: -2 }] }],
      },
    ],
  },
  {
    nodes: [{ class: 'mock:foo', count: 1 }],
    edges: [{ start: '', goal: 'mock:foo' }],
  },
])('rejects malformed graph variants while retaining the response: %j', async (body) => {
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => body,
  } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  await expect(client.graphNeighbors({ queries: ['mock:foo:x'] })).rejects.toMatchObject({
    name: 'Korrel8rResponseError',
    body,
  });
});

test('accepts an empty graph and optional edges', async () => {
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => ({ nodes: [] }),
  } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  await expect(client.graphNeighbors({ queries: ['mock:foo:x'] })).resolves.toEqual({ nodes: [], edges: [] });
});

test.each([
  [{}, { nodes: [], edges: [] }],
  [
    { nodes: null, edges: null },
    { nodes: [], edges: [] },
  ],
  [
    { nodes: [], edges: null },
    { nodes: [], edges: [] },
  ],
  [
    { nodes: null, edges: undefined },
    { nodes: [], edges: [] },
  ],
])('accepts an empty graph encoded as %j', async (body, expected) => {
  mockFetch.mockResolvedValue({ ok: true, json: async () => body } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  await expect(client.graphNeighbors({ queries: ['mock:foo:x'] })).resolves.toEqual(expected);
});

test('accepts null for nested optional lists', async () => {
  const body = {
    nodes: [
      {
        class: 'k8s:Pod.v1',
        count: 1,
        queries: [{ query: 'q', count: 1, statuses: null }],
      },
      { class: 'a:b', count: 0, queries: null },
    ],
    edges: [{ start: 'k8s:Pod.v1', goal: 'a:b', rules: null }],
  };
  mockFetch.mockResolvedValue({ ok: true, json: async () => body } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  await expect(client.graphNeighbors({ queries: ['mock:foo:x'] })).resolves.toMatchObject({ edges: [{ rules: null }] });
});

test('does not interpret a successful error body as an empty graph', async () => {
  const body = { error: 'query failed' };
  mockFetch.mockResolvedValue({ ok: true, json: async () => body } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  await expect(client.graphNeighbors({ queries: ['mock:foo:x'] })).rejects.toMatchObject({
    name: 'Korrel8rResponseError',
    body,
  });
});

test('preserves query parameters on the configured URL', async () => {
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => ({ nodes: [] }),
  } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r?token=abc' });
  await client.graphNeighbors({ queries: ['mock:foo:x'] });
  expect(mockFetch).toHaveBeenCalledWith('/proxy/korrel8r/graphs/neighbors?token=abc&rules=true', expect.anything());
});

test('preserves non-JSON HTTP errors as text', async () => {
  mockFetch.mockResolvedValue({
    ok: false,
    status: 502,
    statusText: 'Bad Gateway',
    text: async () => 'upstream unavailable',
  } as Response);
  const client = createKorrel8rClient({}, { proxyUrl: '/proxy/korrel8r' });
  await expect(client.graphNeighbors({ queries: ['mock:foo:x'] }, 1)).rejects.toMatchObject({
    status: 502,
    body: 'upstream unavailable',
  });
});

describe('request timeout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // A fetch that only settles when its AbortSignal fires, like the browser's.
    mockFetch.mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }) as Promise<Response>,
    );
  });
  afterEach(() => vi.useRealTimers());

  test('aborts a hanging request after the configured timeout', async () => {
    const client = createKorrel8rClient({ directUrl: 'http://korrel8r:8080', timeoutSeconds: 5 }, {});
    const pending = client.listDomains();
    const failure = expect(pending).rejects.toThrow('Korrel8r request timed out after 5 seconds');
    vi.advanceTimersByTime(5000);
    await failure;
  });

  test('waits for the 60-second default, not the configured timeout', async () => {
    const client = createKorrel8rClient({ directUrl: 'http://korrel8r:8080' }, {});
    let rejected = false;
    const pending = client.listDomains().catch((error: Error) => {
      rejected = true;
      throw error;
    });
    vi.advanceTimersByTime(59999);
    expect(rejected).toBe(false);
    const failure = expect(pending).rejects.toThrow('Korrel8r request timed out after 60 seconds');
    vi.advanceTimersByTime(1);
    await failure;
  });

  test('falls back to the default for invalid timeout values', async () => {
    for (const timeoutSeconds of [0, -5, 1.5]) {
      const client = createKorrel8rClient({ directUrl: 'http://korrel8r:8080', timeoutSeconds }, {});
      const pending = client.listDomains();
      const failure = expect(pending).rejects.toThrow('Korrel8r request timed out after 60 seconds');
      vi.advanceTimersByTime(60000);
      // oxlint-disable-next-line no-await-in-loop -- each iteration drives its own fake-timer deadline in order
      await failure;
    }
  });
});
