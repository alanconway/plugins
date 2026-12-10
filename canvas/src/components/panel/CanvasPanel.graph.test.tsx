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
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';

import type { CanvasSpec, EdgeSpec, NodeSpec } from '../../model';
import { CanvasPanel } from './CanvasPanel';

vi.mock('@perses-dev/plugin-system', async (importOriginal) => ({
  ...(await importOriginal<typeof PluginSystemModule>()),
  useAllVariableValues: (): VariableStateMap => ({}),
}));

/**
 * A graph shaped like a real discovered topology: several ranks of resources, counts as badges,
 * mixed severities, tooltips, per-item menus, and
 * labelled relationships including a parallel pair. Deliberately generic — the panel knows nothing
 * about where such a graph comes from.
 */
const KINDS = ['Deployment', 'ReplicaSet', 'Pod', 'Event', 'Alert', 'Log', 'Metric', 'Trace', 'Node', 'Service'];

// Manual graphs keep their authored positions (only generated graphs are laid out), so the
// fixture places its nodes in ranks the way a layered layout would.
const RANKS: Record<string, { x: number; y: number }> = {
  Deployment: { x: 0, y: 0 },
  ReplicaSet: { x: 0, y: 150 },
  Pod: { x: 0, y: 300 },
  Event: { x: -300, y: 450 },
  Alert: { x: -150, y: 450 },
  Log: { x: 0, y: 450 },
  Metric: { x: 150, y: 450 },
  Trace: { x: 300, y: 450 },
  Node: { x: -200, y: 150 },
  Service: { x: 200, y: 150 },
};

function node(id: string, extra: Partial<NodeSpec> = {}): NodeSpec {
  return {
    id,
    position: RANKS[id] ?? { x: 0, y: 0 },
    width: 48,
    height: 48,
    kind: 'icon',
    label: id,
    ...extra,
  };
}

const nodes: NodeSpec[] = [
  node('Deployment', {
    badges: [{ text: '1' }],
    tooltip: '1 result',
    attributes: { selector: 'deployment' },
    menu: [{ id: 'd-1', label: 'All deployments', badges: [{ text: '1' }], attributes: { selector: 'deployment' } }],
  }),
  node('ReplicaSet', { badges: [{ text: '3' }], attributes: { selector: 'replicaset' } }),
  node('Pod', {
    status: 'warning',
    badges: [{ text: '2/17', status: 'warning' }],
    tooltip: '17 results, 2 warning',
    attributes: { selector: 'pod' },
    menu: [
      { id: 'p-1', label: 'Pods in namespace', badges: [{ text: '17' }], attributes: { selector: 'pod' } },
      { id: 'p-2', label: 'Copy selector', copyText: 'pod{namespace="demo"}' },
    ],
  }),
  node('Event', { status: 'info', badges: [{ text: '42', status: 'info' }], attributes: { selector: 'event' } }),
  node('Alert', {
    status: 'error',
    badges: [{ text: '4', status: 'error' }],
    attributes: { selector: 'alert' },
    menu: [{ id: 'a-1', label: 'Firing alerts', attributes: { selector: 'alert' } }],
  }),
  node('Log', {
    menu: [{ id: 'l-1', label: 'Pod logs', attributes: { selector: 'log' } }],
  }),
  ...KINDS.slice(6).map((kind) => node(kind, { badges: [{ text: '1' }] })),
];

const edges: EdgeSpec[] = [
  { id: 'e1', source: 'Deployment', target: 'ReplicaSet', label: 'owns' },
  { id: 'e2', source: 'ReplicaSet', target: 'Pod', label: 'owns' },
  { id: 'e3', source: 'Pod', target: 'Event', label: 'reports' },
  // Two relationships between the same pair: they must stay distinguishable.
  { id: 'e4', source: 'Pod', target: 'Alert', label: 'alerts on' },
  { id: 'e5', source: 'Pod', target: 'Alert', label: 'silenced by' },
  { id: 'e6', source: 'Pod', target: 'Log', label: 'writes' },
  { id: 'e7', source: 'Pod', target: 'Metric', label: 'measured by' },
  { id: 'e8', source: 'Pod', target: 'Trace', label: 'traced by' },
  { id: 'e9', source: 'Node', target: 'Pod', label: 'runs' },
  { id: 'e10', source: 'Service', target: 'Pod', label: 'selects' },
];

const spec: CanvasSpec = { nodes, edges };

function renderGraph(): void {
  render(
    <ChartsProvider chartsTheme={testChartsTheme}>
      <CanvasPanel spec={spec} queryResults={[]} contentDimensions={{ width: 800, height: 600 }} />
    </ChartsProvider>,
  );
}

function nodeLabel(id: string): HTMLElement {
  return screen.getAllByText(id)[0] as HTMLElement;
}

describe('CanvasPanel with a data-shaped graph', () => {
  it('renders every node with its badges', () => {
    renderGraph();
    for (const kind of KINDS) {
      expect(nodeLabel(kind)).toBeTruthy();
    }
    expect(screen.getByText('2/17')).toBeTruthy();
    expect(screen.getByText('42')).toBeTruthy();
  });

  it('renders every edge label, including both of a parallel pair', () => {
    renderGraph();
    expect(screen.getByText('alerts on')).toBeTruthy();
    expect(screen.getByText('silenced by')).toBeTruthy();
    expect(screen.getAllByText('owns')).toHaveLength(2);
  });

  it('opens a menu listing the item’s entries on right click', async () => {
    renderGraph();
    fireEvent.contextMenu(nodeLabel('Pod'));
    await waitFor(() => expect(screen.getByRole('menuitem', { name: /Pods in namespace/ })).toBeTruthy());
  });
});

export type { ReactElement };
