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

import type { GraphData } from '@perses-dev/spec';

import { DEFAULT_NODE_WIDTH } from '../components/shared/NodeRenderer';
import type { EdgeSpec, NodeSpec } from '../model';
import type { GeneratedGraph } from './graphGeneration';
import { topologyKeyOf } from './graphGeneration';

/**
 * Maps a `GraphQuery` result onto the same shape that graph generation builds from time series, so
 * it flows through the existing layout and rendering pipeline. Every `GraphData` field is copied
 * onto the `NodeSpec`/`EdgeSpec` field of the same name; only rendering defaults (position, size,
 * node kind) are added. Edges that refer to unknown nodes are passed through unchanged.
 */
export function graphDataToGeneratedGraph(data: GraphData, nodeDefaultSize?: number): GeneratedGraph {
  const nodeSize = nodeDefaultSize || DEFAULT_NODE_WIDTH;

  // A source may encode an empty list as null or omit it; both mean no nodes.
  const nodes: NodeSpec[] = (data.nodes ?? []).map((n) => ({
    id: n.id,
    position: { x: 0, y: 0 }, // filled in by the layout
    width: nodeSize,
    height: nodeSize,
    // A node without an icon is a plain labelled box.
    kind: n.icon ? 'icon' : 'rectangle',
    labelPosition: n.icon ? 'below' : 'center',
    label: n.label,
    icon: n.icon,
    status: n.status,
    badges: n.badges,
    tooltip: n.tooltip,
    menu: n.menu,
    attributes: n.attributes,
  }));

  const edges: EdgeSpec[] = (data.edges ?? []).map((e, index) => ({
    // The index disambiguates several edges joining the same pair of nodes.
    id: e.id ?? `${e.source}->${e.target}#${index}`,
    source: e.source,
    target: e.target,
    label: e.label,
    tooltip: e.tooltip,
    attributes: e.attributes,
  }));

  return {
    nodes,
    edges,
    seriesByItemId: new Map(),
    reverseSeriesByItemId: new Map(),
    topologyKey: topologyKeyOf(nodes, edges),
  };
}
