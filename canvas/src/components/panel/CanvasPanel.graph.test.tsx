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
import type { LinkableItem } from '@perses-dev/plugin-system';
import { LinkResolverProvider } from '@perses-dev/plugin-system';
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
    badges: [{ text: '1' }, { text: 'start' }],
    tooltip: '1 result',
    attributes: { selector: 'deployment' },
    url: '/authored/deployments',
    menu: [{ id: 'd-1', label: 'All deployments', badges: [{ text: '1' }], attributes: { selector: 'deployment' } }],
  }),
  node('ReplicaSet', {
    badges: [{ text: '3' }],
    tooltip: '3 results',
    attributes: { selector: 'replicaset' },
    // No menu, no url: an unavailable item. It must render inert — hovering shows the reason.
  }),
  node('Pod', {
    status: 'warning',
    badges: [{ text: '2/17', status: 'warning' }],
    tooltip: '17 results, 2 warning',
    attributes: { selector: 'pod' },
    menu: [
      { id: 'p-1', label: 'Pods in namespace', badges: [{ text: '17' }], attributes: { selector: 'pod' } },
      // Resolves to a link AND offers a copy: both affordances at once.
      { id: 'p-2', label: 'Copy selector', copyText: 'pod{namespace="demo"}', attributes: { selector: 'pod' } },
    ],
  }),
  node('Event', { status: 'info', badges: [{ text: '42', status: 'info' }], attributes: { selector: 'event' } }),
  node('Alert', {
    status: 'error',
    badges: [{ text: '4', status: 'error' }, { text: 'goal' }],
    attributes: { selector: 'alert' },
    menu: [{ id: 'a-1', label: 'Firing alerts', attributes: { selector: 'alert' } }],
  }),
  node('Log', {
    // Resolvable attributes and an authored url: the host's URL must win.
    url: '/authored/logs',
    attributes: { selector: 'log' },
    menu: [{ id: 'l-1', label: 'Pod logs', attributes: { selector: 'log' } }],
  }),
  ...KINDS.slice(6).map((kind) => node(kind, { badges: [{ text: '1' }] })),
];

const edges: EdgeSpec[] = [
  { id: 'e1', source: 'Deployment', target: 'ReplicaSet', label: 'owns', attributes: { relation: 'own' } },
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

function resolveLink(item: LinkableItem): string | undefined {
  const selector = item.attributes?.selector;
  return typeof selector === 'string' ? `/search?q=${selector}` : undefined;
}

function renderGraph(withResolver = true): void {
  const panel = <CanvasPanel spec={spec} queryResults={[]} contentDimensions={{ width: 800, height: 600 }} />;
  render(
    <ChartsProvider chartsTheme={testChartsTheme}>
      {withResolver ? <LinkResolverProvider resolveLink={resolveLink}>{panel}</LinkResolverProvider> : panel}
    </ChartsProvider>,
  );
}

function nodeLabel(id: string): HTMLElement {
  return screen.getAllByText(id)[0] as HTMLElement;
}

/** The translated group a rendered label sits inside, carrying the node's layout position. */
function nodeGroup(id: string): Element {
  const group = nodeLabel(id).closest('g[transform]');
  if (!group) throw new Error(`no placed group for node ${id}`);
  return group;
}

function translateY(g: Element): number {
  const y = /translate\((?:-?[\d.]+),(-?[\d.]+)\)/.exec(g.getAttribute('transform') ?? '')?.[1];
  if (y === undefined) throw new Error(`no translate transform on ${g.outerHTML}`);
  return parseFloat(y);
}

describe('CanvasPanel with a data-shaped graph', () => {
  it('renders every node with its badges, including start and goal marks', () => {
    renderGraph();
    for (const kind of KINDS) {
      expect(nodeLabel(kind)).toBeTruthy();
    }
    expect(screen.getByText('2/17')).toBeTruthy();
    expect(screen.getByText('42')).toBeTruthy();
    expect(screen.getByText('start')).toBeTruthy();
    expect(screen.getByText('goal')).toBeTruthy();
  });

  it('renders every edge label, including both of a parallel pair', () => {
    renderGraph();
    expect(screen.getByText('alerts on')).toBeTruthy();
    expect(screen.getByText('silenced by')).toBeTruthy();
    expect(screen.getAllByText('owns')).toHaveLength(2);
  });

  it('links a node whose attributes the host understands', () => {
    renderGraph();
    expect(nodeLabel('Pod').closest('a')?.getAttribute('href')).toBe('/search?q=pod');
  });

  it('does not link a node the host declines', () => {
    renderGraph();
    expect(nodeLabel('Metric').closest('a')).toBeNull();
  });

  it('renders attributes-carrying items inert without a resolver: no href, no pointer cursor', () => {
    renderGraph(false);
    // Nodes, menu entries and edges carrying attributes: none of them is a link.
    expect(nodeLabel('Pod').closest('a')).toBeNull();
    // Log has attributes and an authored url: with no host only the authored url navigates.
    expect(nodeLabel('Log').closest('a')?.getAttribute('href')).toBe('/authored/logs');
    expect(nodeLabel('Event').closest('a')).toBeNull();
    for (const owns of screen.getAllByText('owns')) expect(owns.closest('a')).toBeNull();
    fireEvent.contextMenu(nodeLabel('Deployment'));
    expect(screen.getByText('All deployments').closest('a')).toBeNull();
  });

  it('never links an edge, whose attributes stay inert in this PR', () => {
    renderGraph();
    for (const owns of screen.getAllByText('owns')) expect(owns.closest('a')).toBeNull();
  });

  it('prefers the host resolution over the authored url', () => {
    renderGraph();
    expect(nodeLabel('Log').closest('a')?.getAttribute('href')).toBe('/search?q=log');
  });

  it('renders a resolved copyText entry as a link with both affordances at once', () => {
    renderGraph();
    fireEvent.contextMenu(nodeLabel('Pod'));
    const copy = screen.getByRole('menuitem', { name: /Copy selector/ });
    expect(copy.tagName).toBe('A');
    expect(copy.getAttribute('href')).toBe('/search?q=pod');
    expect(copy.querySelector('[data-testid="ContentCopyIcon"]')).not.toBeNull();
  });

  it('opens a menu listing the item’s entries on right click', async () => {
    renderGraph();
    fireEvent.contextMenu(nodeLabel('Pod'));
    await waitFor(() => expect(screen.getByRole('menuitem', { name: /Pods in namespace/ })).toBeTruthy());
    expect(screen.getByRole('menuitem', { name: /Pods in namespace/ }).getAttribute('href')).toBe('/search?q=pod');
  });

  it('does not open any menu for a node that has none', () => {
    renderGraph();
    fireEvent.contextMenu(nodeLabel('ReplicaSet'));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('carries the tooltip of a node without a menu, the way an unavailable item explains itself', async () => {
    renderGraph();
    fireEvent.mouseOver(nodeGroup('ReplicaSet'));
    await waitFor(() => expect(screen.getAllByText('3 results').length).toBeGreaterThan(0));
  });

  it('puts targets below sources under the top-down layout', () => {
    render(
      <ChartsProvider chartsTheme={testChartsTheme}>
        <CanvasPanel
          spec={{ nodes, edges, layout: { kind: 'top-down' } }}
          queryResults={[]}
          contentDimensions={{ width: 800, height: 600 }}
        />
      </ChartsProvider>,
    );

    // Deployment owns ReplicaSet owns Pod, and Pod reports events: each target sits a rank lower.
    const [deployment, replicaSet, pod, event] = ['Deployment', 'ReplicaSet', 'Pod', 'Event'].map((id) =>
      translateY(nodeGroup(id)),
    ) as [number, number, number, number];
    expect(deployment).toBeLessThan(replicaSet);
    expect(replicaSet).toBeLessThan(pod);
    expect(pod).toBeLessThan(event);
  });
});

export type { ReactElement };
