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

import type { GraphQueryContext } from '@perses-dev/plugin-system';

import type { Korrel8rDatasourceClient, Korrel8rGraphQuerySpec } from '../../model';
import { KORREL8R_DATASOURCE_KIND } from '../../model';
import { Korrel8rGraphQuery } from './Korrel8rGraphQuery';

vi.mock('./Korrel8rGraphQueryEditor', () => ({
  Korrel8rGraphQueryEditor: (): null => null,
}));

const timeRange = { start: new Date('2026-01-01T00:00:00Z'), end: new Date('2026-01-01T01:00:00Z') };

function context(
  variables: Record<string, string> = {},
  selectItems: unknown[] = [],
): {
  ctx: GraphQueryContext;
  getDatasourceClient: ReturnType<typeof vi.fn>;
  client: { graphNeighbors: ReturnType<typeof vi.fn>; graphGoals: ReturnType<typeof vi.fn> };
} {
  const client = {
    graphNeighbors: vi.fn().mockResolvedValue({
      nodes: [{ class: 'k8s:Pod.v1', count: 1, queries: [{ query: 'k8s:Pod.v1:{}', count: 1 }] }],
      edges: [],
    }),
    graphGoals: vi.fn().mockResolvedValue({ nodes: [], edges: [] }),
  };
  const getDatasourceClient = vi.fn().mockResolvedValue(client as unknown as Korrel8rDatasourceClient);
  const ctx = {
    timeRange,
    variableState: Object.fromEntries(
      Object.entries(variables).map(([name, value]) => [name, { value, loading: false }]),
    ),
    datasourceStore: {
      getDatasourceClient,
      listDatasourceSelectItems: vi.fn().mockResolvedValue(selectItems),
    },
  } as unknown as GraphQueryContext;
  return { ctx, getDatasourceClient, client };
}

describe('Korrel8rGraphQuery.getGraphData', () => {
  it('uses the default Korrel8r datasource when the spec names none, and converts the response', async () => {
    const { ctx, getDatasourceClient, client } = context();
    const data = await Korrel8rGraphQuery.getGraphData({ startQuery: 'k8s:Pod:{}' }, ctx);
    expect(getDatasourceClient).toHaveBeenCalledWith({ kind: KORREL8R_DATASOURCE_KIND });
    expect(client.graphNeighbors).toHaveBeenCalledTimes(1);
    expect(data.nodes.map((n) => n.id)).toEqual(['k8s:Pod.v1']);
  });

  it('selects the datasource named in the spec', async () => {
    const { ctx, getDatasourceClient } = context();
    await Korrel8rGraphQuery.getGraphData(
      { startQuery: 'k8s:Pod:{}', datasource: { kind: KORREL8R_DATASOURCE_KIND, name: 'other' } },
      ctx,
    );
    expect(getDatasourceClient).toHaveBeenCalledWith({ kind: KORREL8R_DATASOURCE_KIND, name: 'other' });
  });

  it('replaces dashboard variables in the start query and goals', async () => {
    const { ctx, client } = context({ ns: 'prod', goal: 'log:application' });
    await Korrel8rGraphQuery.getGraphData({ startQuery: 'k8s:Pod:{"namespace":"$ns"}' }, ctx);
    expect(client.graphNeighbors.mock.calls[0]?.[0].queries).toEqual(['k8s:Pod:{"namespace":"prod"}']);
    await Korrel8rGraphQuery.getGraphData({ startQuery: 'k8s:Pod:{}', mode: 'goals', goals: '${goal}' }, ctx);
    expect(client.graphGoals.mock.calls[0]?.[1]).toEqual(['log:application']);
  });

  it('passes the time range and abort signal on', async () => {
    const { ctx, client } = context();
    const signal = new AbortController().signal;
    await Korrel8rGraphQuery.getGraphData({ startQuery: 'k8s:Pod:{}' }, ctx, signal);
    expect(client.graphNeighbors.mock.calls[0]?.[0].constraint.start).toBe('2026-01-01T00:00:00.000Z');
    expect(client.graphNeighbors.mock.calls[0]?.[2]).toBe(signal);
  });

  it('does not request a datasource for an unconfigured query', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { ctx, client } = context();
    const data = await Korrel8rGraphQuery.getGraphData({}, ctx);
    expect(data).toEqual({ nodes: [], edges: [] });
    expect(client.graphNeighbors).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

const dependsOn = (spec: Korrel8rGraphQuerySpec): string[] => {
  if (!Korrel8rGraphQuery.dependsOn) throw new Error('dependsOn is not defined');
  return Korrel8rGraphQuery.dependsOn(spec, {} as GraphQueryContext).variables ?? [];
};

describe('Korrel8rGraphQuery', () => {
  it('depends on variables in the start query, goals and datasource, without duplicates', () => {
    expect(
      dependsOn({
        startQuery: 'k8s:Pod:{"namespace":"$ns"}',
        mode: 'goals',
        goals: '${goal}, log:application',
        datasource: '$ns',
      }),
    ).toEqual(['ns', 'goal']);
  });

  it('has no dependencies for an empty spec', () => {
    expect(dependsOn({})).toEqual([]);
  });

  it('starts with an empty neighbors query', () => {
    expect(Korrel8rGraphQuery.createInitialOptions()).toEqual({ startQuery: '', mode: 'neighbors', depth: 2 });
  });
});
