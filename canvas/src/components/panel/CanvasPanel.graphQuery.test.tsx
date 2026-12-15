// Copyright The Perses Authors
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { ChartsProvider, testChartsTheme } from '@perses-dev/components';
import type { VariableStateMap } from '@perses-dev/components';
import type * as PluginSystemModule from '@perses-dev/plugin-system';
import type { PanelData } from '@perses-dev/plugin-system';
import type { GraphData, TimeSeriesData } from '@perses-dev/spec';
import { render, screen, waitFor } from '@testing-library/react';

import type { CanvasSpec, QueryData } from '../../model';
import { CanvasPanel } from './CanvasPanel';

vi.mock('@perses-dev/plugin-system', async (importOriginal) => ({
  ...(await importOriginal<typeof PluginSystemModule>()),
  useAllVariableValues: (): VariableStateMap => ({}),
}));

const mockGraphData: GraphData = {
  nodes: [
    { id: 'a', label: 'A', icon: 'Server', status: 'error', badges: [{ text: '2' }] },
    { id: 'b', label: 'B' },
  ],
  edges: [{ source: 'a', target: 'b', label: 'rel' }],
};

function graphResult(data: GraphData): PanelData<QueryData> {
  return {
    definition: { kind: 'GraphQuery', spec: { plugin: { kind: 'MockGraphQuery', spec: {} } } },
    data,
  };
}

const timeSeriesResult: PanelData<TimeSeriesData> = {
  definition: { kind: 'TimeSeriesQuery', spec: { plugin: { kind: 'MockTimeSeriesQuery', spec: {} } } },
  data: {
    timeRange: { start: new Date(0), end: new Date(60_000) },
    stepMs: 1000,
    series: [{ name: 's', labels: { id: 'from-series' }, values: [[0, 1]] }],
  },
};

function renderPanel(queryResults: Array<PanelData<QueryData>>, spec: CanvasSpec = {}): ReturnType<typeof render> {
  return render(
    <ChartsProvider chartsTheme={testChartsTheme}>
      <CanvasPanel spec={spec} queryResults={queryResults} contentDimensions={{ width: 800, height: 600 }} />
    </ChartsProvider>,
  );
}

describe('CanvasPanel with a GraphQuery result', () => {
  it('renders nodes, badges and edge labels from the result', async () => {
    renderPanel([graphResult(mockGraphData)]);
    await waitFor(() => expect(screen.getByText('A')).toBeTruthy());
    expect(screen.getByText('B')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('rel')).toBeTruthy();
  });

  it('renders an empty result as an empty canvas with a notice, without throwing', () => {
    expect(() => renderPanel([graphResult({ nodes: [], edges: [] })])).not.toThrow();
    expect(screen.getByText('Graph is empty.')).toBeTruthy();
    expect(screen.queryByText('A')).toBeNull();
  });

  it('shows the notice for a result with a nil node list, without throwing', () => {
    expect(() => renderPanel([graphResult({ nodes: null, edges: null } as unknown as GraphData)])).not.toThrow();
    expect(screen.getByText('Graph is empty.')).toBeTruthy();
  });

  it('does not throw for an edge that refers to an unknown node', async () => {
    const data: GraphData = { nodes: [{ id: 'a', label: 'A' }], edges: [{ source: 'a', target: 'missing' }] };
    expect(() => renderPanel([graphResult(data)])).not.toThrow();
    await waitFor(() => expect(screen.getByText('A')).toBeTruthy());
  });

  it('prefers the GraphQuery result over graphGeneration when both are configured', async () => {
    renderPanel([timeSeriesResult, graphResult(mockGraphData)], {
      graphGeneration: { enabled: true, nodeQueryIndex: 0, nodeIdLabel: 'id' },
    });
    await waitFor(() => expect(screen.getByText('A')).toBeTruthy());
    expect(screen.queryByText('from-series')).toBeNull();
  });

  it('still generates the graph from time series when there is no GraphQuery result', async () => {
    renderPanel([timeSeriesResult], { graphGeneration: { enabled: true, nodeQueryIndex: 0, nodeIdLabel: 'id' } });
    await waitFor(() => expect(screen.getByText('from-series')).toBeTruthy());
  });
});
