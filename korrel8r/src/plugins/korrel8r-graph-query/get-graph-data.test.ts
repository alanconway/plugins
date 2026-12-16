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

import type { AbsoluteTimeRange, GraphData } from '@perses-dev/spec';
import type { Mock } from 'vitest';

import type { Korrel8rDatasourceClient, Korrel8rGraph, Korrel8rGraphQuerySpec } from '../../model';
import { Korrel8rHTTPError } from '../../model';
import { getGraphData } from './get-graph-data';
import { graphErrorMessage } from './graphError';

const timeRange: AbsoluteTimeRange = { start: new Date('2026-01-01T00:00:00Z'), end: new Date('2026-01-01T01:00:00Z') };

function fakeClient(graph: Korrel8rGraph): { client: Korrel8rDatasourceClient; neighbors: Mock; goals: Mock } {
  const neighbors = vi.fn().mockResolvedValue(graph);
  const goals = vi.fn().mockResolvedValue(graph);
  const client = {
    graphNeighbors: neighbors,
    graphGoals: goals,
    listDomains: vi.fn(),
    listClasses: vi.fn(),
  } as unknown as Korrel8rDatasourceClient;
  return { client, neighbors, goals };
}

const spec = (extra: Korrel8rGraphQuerySpec = {}): Korrel8rGraphQuerySpec => ({ startQuery: 'k8s:Pod:{}', ...extra });
const q = (
  query: string,
  count: number,
  statuses?: Array<{ status: string; count: number }>,
): NonNullable<Korrel8rGraph['nodes'][number]['queries']>[number] => ({
  query,
  count,
  ...(statuses ? { statuses } : {}),
});

describe('getGraphData requests', () => {
  it('requests neighbors with the default depth, the time range and the limit', async () => {
    const { client, neighbors } = fakeClient({ nodes: [], edges: [] });
    const signal = new AbortController().signal;
    await getGraphData(client, spec({ limit: 50 }), timeRange, signal);
    expect(neighbors).toHaveBeenCalledWith(
      {
        queries: ['k8s:Pod:{}'],
        constraint: { start: '2026-01-01T00:00:00.000Z', end: '2026-01-01T01:00:00.000Z', limit: 50 },
      },
      2,
      signal,
    );
  });

  it('passes an explicit depth, including 0', async () => {
    const { client, neighbors } = fakeClient({ nodes: [], edges: [] });
    await getGraphData(client, spec({ depth: 0 }), timeRange);
    expect(neighbors.mock.calls[0]?.[1]).toBe(0);
  });

  it('requests goals in goals mode', async () => {
    const { client, goals, neighbors } = fakeClient({ nodes: [], edges: [] });
    await getGraphData(client, spec({ mode: 'goals', goals: 'log:application, alert:alert\n' }), timeRange);
    expect(neighbors).not.toHaveBeenCalled();
    expect(goals.mock.calls[0]?.[1]).toEqual(['log:application', 'alert:alert']);
  });

  it('omits the limit from the constraint when unset', async () => {
    const { client, neighbors } = fakeClient({ nodes: [], edges: [] });
    await getGraphData(client, spec(), timeRange);
    expect(neighbors.mock.calls[0]?.[0].constraint).not.toHaveProperty('limit');
  });
});

describe('getGraphData unconfigured', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ['no start query', {}],
    ['a blank start query', { startQuery: '   ' }],
    ['an invalid start query', { startQuery: 'k8s:Pod' }],
    ['goals mode with no goals', { startQuery: 'k8s:Pod:{}', mode: 'goals' as const }],
    ['goals mode with blank goals', { startQuery: 'k8s:Pod:{}', mode: 'goals' as const, goals: ' , \n ' }],
  ])('returns an empty graph without a request for %s', async (_name, unconfigured) => {
    const { client, neighbors, goals } = fakeClient({ nodes: [], edges: [] });
    const result = await getGraphData(client, unconfigured, timeRange);
    expect(result).toEqual({ nodes: [], edges: [] });
    expect(neighbors).not.toHaveBeenCalled();
    expect(goals).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });
});

describe('getGraphData errors', () => {
  it('rejects with one folded message', async () => {
    const error = new Korrel8rHTTPError(400, 'Bad Request', { error: 'bad class' });
    const { client, neighbors } = fakeClient({ nodes: [], edges: [] });
    neighbors.mockRejectedValue(error);
    await expect(getGraphData(client, spec(), timeRange)).rejects.toThrow(new Error(graphErrorMessage(error)));
  });

  it('keeps the distinct unavailable message for the router 503 page', async () => {
    const error = new Korrel8rHTTPError(503, 'Service Unavailable', '<h1>Application is not available</h1>');
    const { client, neighbors } = fakeClient({ nodes: [], edges: [] });
    neighbors.mockRejectedValue(error);
    await expect(getGraphData(client, spec(), timeRange)).rejects.toThrow(/^Korrel8r is unavailable \(HTTP 503\)/);
  });
});

async function nodesOf(graph: Korrel8rGraph, extra: Korrel8rGraphQuerySpec = {}): Promise<GraphData['nodes']> {
  const { client } = fakeClient(graph);
  return (await getGraphData(client, spec(extra), timeRange)).nodes;
}

describe('getGraphData nodes', () => {
  it('leaves a node whose queries report no statuses without a status', async () => {
    const nodes = await nodesOf({
      nodes: [{ class: 'k8s:Pod.v1', count: 4, queries: [q('a', 4)] }],
    });
    expect(nodes[0]?.status).toBeUndefined();
  });

  it('maps a single-query node', async () => {
    const query = 'k8s:Pod.v1:{"a":1}';
    const [node] = await nodesOf({ nodes: [{ class: 'k8s:Pod.v1', count: 4, queries: [q(query, 4)] }] });
    expect(node).toMatchObject({
      id: 'k8s:Pod.v1',
      label: 'Pod',
      icon: 'CubeOutline',
      attributes: { query, class: 'k8s:Pod.v1' },
      menu: { title: 'k8s:Pod.v1', items: [{ label: query, attributes: { query, class: 'k8s:Pod.v1' } }] },
    });
    expect(node?.badges).toEqual([{ text: '4' }, { text: 'start', status: 'info' }]);
  });

  it('sorts queries by count itself and reads highest/sum from the sorted list', async () => {
    const [node] = await nodesOf({
      nodes: [
        {
          class: 'k8s:Pod.v1',
          count: 999, // deliberately not the sum: node.count must not be used
          queries: [q('q5', 5), q('q2', 2), q('q9', 9)],
        },
      ],
    });
    expect(node?.badges?.[0]).toEqual({ text: '9/16' });
    expect(node?.attributes).toEqual({ query: 'q9', class: 'k8s:Pod.v1' });
    expect(node?.menu?.items.map((item) => item.label)).toEqual(['q9', 'q5', 'q2']);
    expect(node?.menu?.items[0]?.badges?.[0]).toEqual({ text: '9' });
  });

  it('keeps Korrel8r order for tied counts', async () => {
    const [node] = await nodesOf({
      nodes: [{ class: 'k8s:Pod.v1', count: 10, queries: [q('first', 5), q('second', 5)] }],
    });
    expect(node?.menu?.items.map((item) => item.label)).toEqual(['first', 'second']);
    expect(node?.attributes?.query).toBe('first');
  });

  it('takes the node status from the worst severity across all queries', async () => {
    const [node] = await nodesOf({
      nodes: [
        {
          class: 'alert:alert',
          count: 12,
          queries: [
            q('top', 9, [{ status: 'info', count: 9 }]),
            q('mid', 2, [{ status: 'Warning', count: 2 }]),
            q('low', 1, [{ status: 'critical', count: 1 }]),
          ],
        },
      ],
    });
    expect(node?.status).toBe('error');
    expect(node?.tooltip).toContain('critical: 1');
  });

  it('takes a warning status over info', async () => {
    const [node] = await nodesOf({
      nodes: [
        {
          class: 'alert:alert',
          count: 3,
          queries: [q('a', 2, [{ status: 'firing', count: 2 }]), q('b', 1, [{ status: 'warn', count: 1 }])],
        },
      ],
    });
    expect(node?.status).toBe('warning');
  });

  it('classifies severities per the status rule', async () => {
    const [node] = await nodesOf({
      nodes: [
        {
          class: 'alert:alert',
          count: 6,
          queries: [
            q('q', 6, [
              { status: 'fatal', count: 1 },
              { status: 'warn', count: 2 },
              { status: 'firing', count: 3 },
            ]),
          ],
        },
      ],
    });
    expect(node?.menu?.items[0]?.badges).toEqual([
      { text: '6' },
      { text: 'fatal: 1', status: 'error' },
      { text: 'warn: 2', status: 'warning' },
      { text: 'firing: 3', status: 'info' },
    ]);
  });

  it('gives a node with no queries only a class attribute and no menu', async () => {
    const [node] = await nodesOf({ nodes: [{ class: 'k8s:Pod.v1', count: 0 }] });
    expect(node?.attributes).toEqual({ class: 'k8s:Pod.v1' });
    expect(node?.attributes).not.toHaveProperty('query');
    expect(node?.menu).toBeUndefined();
    expect(node?.badges?.[0]).toEqual({ text: '0' });
    expect(node?.status).toBeUndefined();
  });

  it('marks start and goal classes, matching versionless k8s names', async () => {
    const nodes = await nodesOf(
      {
        nodes: [
          { class: 'k8s:Pod.v1', count: 1, queries: [q('a', 1)] },
          { class: 'k8s:Deployment.v1.apps', count: 1, queries: [q('b', 1)] },
          { class: 'log:application', count: 1, queries: [q('c', 1)] },
        ],
      },
      { mode: 'goals', goals: 'k8s:Deployment.apps, log:application', startQuery: 'k8s:Pod:{"x":"y"}' },
    );
    expect(nodes.map((n) => n.badges?.slice(1))).toEqual([
      [{ text: 'start', status: 'info' }],
      [{ text: 'goal', status: 'info' }],
      [{ text: 'goal', status: 'info' }],
    ]);
  });

  it('does not mark goals in neighbors mode', async () => {
    const nodes = await nodesOf({ nodes: [{ class: 'log:application', count: 1 }] }, { goals: 'log:application' });
    expect(nodes[0]?.badges).toEqual([{ text: '1' }]);
  });

  it('labels per the display-name rule', async () => {
    const classes = ['k8s:ReplicaSet.v1.apps', 'log:application', `k8s:${'x'.repeat(40)}`, 'metric:cpu'];
    const nodes = await nodesOf({ nodes: classes.map((c) => ({ class: c, count: 1 })) });
    expect(nodes.map((n) => n.label)).toEqual(['ReplicaSet', 'Application Log', `X${'x'.repeat(26)}…`, 'Cpu']);
  });

  it('preserves server order and gives unknown classes no icon', async () => {
    const nodes = await nodesOf({
      nodes: [
        { class: 'zzz:b', count: 1 },
        { class: 'aaa:a', count: 1 },
      ],
    });
    expect(nodes.map((n) => n.id)).toEqual(['zzz:b', 'aaa:a']);
    expect(nodes[0]?.icon).toBeUndefined();
  });
});

describe('getGraphData edges', () => {
  it('maps an edge', async () => {
    const { client } = fakeClient({
      nodes: [],
      edges: [{ start: 'k8s:Pod.v1', goal: 'alert:alert', rules: [{ name: 'PodToAlert' }] }],
    });
    const { edges } = await getGraphData(client, spec(), timeRange);
    expect(edges).toEqual([
      {
        source: 'k8s:Pod.v1',
        target: 'alert:alert',
        tooltip: 'PodToAlert',
        attributes: { source: 'k8s:Pod.v1', target: 'alert:alert', ruleNames: ['PodToAlert'] },
      },
    ]);
    expect(edges[0]).not.toHaveProperty('id');
    expect(edges[0]).not.toHaveProperty('label');
  });

  it('merges a repeated pair into one edge with joined rule names, in first-seen order', async () => {
    const { client } = fakeClient({
      nodes: [],
      edges: [
        { start: 'a:x', goal: 'b:y', rules: [{ name: 'R1' }] },
        { start: 'c:z', goal: 'b:y', rules: [{ name: 'R3' }] },
        { start: 'a:x', goal: 'b:y', rules: [{ name: 'R2' }, { name: 'R1' }] },
      ],
    });
    const { edges } = await getGraphData(client, spec(), timeRange);
    expect(edges).toHaveLength(2);
    expect(edges[0]).toMatchObject({
      source: 'a:x',
      target: 'b:y',
      tooltip: 'R1, R2',
      attributes: { ruleNames: ['R1', 'R2'] },
    });
    expect(edges[1]?.source).toBe('c:z');
  });

  it('gives an edge with no rules no tooltip', async () => {
    const { client } = fakeClient({ nodes: [], edges: [{ start: 'a:x', goal: 'b:y' }] });
    const { edges } = await getGraphData(client, spec(), timeRange);
    expect(edges[0]?.tooltip).toBeUndefined();
    expect(edges[0]?.attributes).toEqual({ source: 'a:x', target: 'b:y', ruleNames: [] });
  });

  it('treats an absent edge list as empty', async () => {
    const { client } = fakeClient({ nodes: [{ class: 'k8s:Pod.v1', count: 1 }] });
    expect((await getGraphData(client, spec(), timeRange)).edges).toEqual([]);
  });
});
