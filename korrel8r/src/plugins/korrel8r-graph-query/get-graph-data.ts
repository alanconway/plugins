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

import type {
  AbsoluteTimeRange,
  GraphBadge,
  GraphData,
  GraphDataEdge,
  GraphDataNode,
  GraphMenuItem,
  GraphStatus,
} from '@perses-dev/spec';

import type { GraphStart, Korrel8rDatasourceClient, Korrel8rGraph, Korrel8rGraphQuerySpec } from '../../model';
import { DEFAULT_NEIGHBOR_DEPTH } from '../../model';
import { graphErrorMessage } from './graphError';
import { sameClass } from './k8sClass';
import { nodeIcon } from './nodeIcon';
import { parseGoals } from './parseGoals';
import { queryClass } from './queryCompletion';
import { validQuery } from './validQuery';

type Korrel8rNode = Korrel8rGraph['nodes'][number];
type Korrel8rQuery = NonNullable<Korrel8rNode['queries']>[number];
type Severity = Exclude<GraphStatus, 'ok'>;

const SEVERITY_RANK: Record<GraphStatus, number> = { ok: 0, info: 1, warning: 2, error: 3 };

/** Classify a Korrel8r query status string by severity. */
function severity(status: string): Severity {
  if (/error|critical|fatal/i.test(status)) return 'error';
  return /warn/i.test(status) ? 'warning' : 'info';
}

/** Class without domain prefix, version suffix and braces, capitalised, truncated; logs get a suffix. */
function nodeLabel(classId: string): string {
  const full = classId
    .replace(/^[^:]*:/, '')
    .replace(/\.v\d+.*$/, '')
    .replace(/[{}]/g, '');
  // Truncated names get an ellipsis so distinct classes never look identical.
  const name = full.length > 28 ? `${full.slice(0, 27)}…` : full;
  const capped = name.replace(/^./, (character) => character.toUpperCase());
  return classId.startsWith('log:') && !/\s+Log$/i.test(capped) ? `${capped} Log` : capped;
}

/** A stable sort by count, highest first: Korrel8r's own ordering is not a documented contract. */
function byCountDescending(queries: readonly Korrel8rQuery[]): Korrel8rQuery[] {
  return queries.toSorted((a, b) => b.count - a.count);
}

/** The count badge: the highest query count, over the sum of all query counts when there are several. */
function countBadge(sorted: readonly Korrel8rQuery[], nodeCount: number): GraphBadge {
  const top = sorted[0];
  if (top === undefined) return { text: String(nodeCount) };
  if (sorted.length === 1) return { text: String(top.count) };
  return { text: `${top.count}/${sorted.reduce((sum, query) => sum + query.count, 0)}` };
}

function statusBadges(query: Korrel8rQuery): GraphBadge[] {
  return (query.statuses ?? []).map(({ status, count }) => ({ text: `${status}: ${count}`, status: severity(status) }));
}

/** GraphStatus totals across every query of a node, in first-seen order. */
function statusTotals(queries: readonly Korrel8rQuery[]): Array<{ status: string; count: number }> {
  const totals = new Map<string, number>();
  for (const query of queries)
    for (const { status, count } of query.statuses ?? []) totals.set(status, (totals.get(status) ?? 0) + count);
  return Array.from(totals, ([status, count]) => ({ status, count }));
}

function worstStatus(queries: readonly Korrel8rQuery[]): Severity | undefined {
  return statusTotals(queries).reduce<Severity | undefined>(
    (worst, { status }) =>
      worst === undefined || SEVERITY_RANK[severity(status)] > SEVERITY_RANK[worst] ? severity(status) : worst,
    undefined,
  );
}

const matches = (names: readonly string[], fullName: string): boolean =>
  names.some((name) => sameClass(name, fullName));

function toGraphNode(
  node: Korrel8rNode,
  startClasses: readonly string[],
  goalClasses: readonly string[],
): GraphDataNode {
  const queries = node.queries ?? [];
  const sorted = byCountDescending(queries);
  const top = sorted[0];
  const status = worstStatus(queries);
  const badges: GraphBadge[] = [countBadge(sorted, node.count)];
  if (matches(startClasses, node.class)) badges.push({ text: 'start', status: 'info' });
  if (matches(goalClasses, node.class)) badges.push({ text: 'goal', status: 'info' });
  const items: GraphMenuItem[] = sorted.map((query) => ({
    label: query.query,
    badges: [{ text: String(query.count) }, ...statusBadges(query)],
    attributes: { query: query.query, class: node.class },
  }));
  const icon = nodeIcon(node.class);
  return {
    id: node.class,
    label: nodeLabel(node.class),
    ...(icon !== undefined && { icon }),
    ...(status !== undefined && { status }),
    badges,
    tooltip: [
      node.class,
      `${node.count} results`,
      ...statusTotals(queries).map(({ status, count }) => `${status}: ${count}`),
    ].join('\n'),
    ...(items.length > 0 && { menu: { title: node.class, items } }),
    // Clicking the node is the same as choosing its highest-count query.
    attributes: top === undefined ? { class: node.class } : { query: top.query, class: node.class },
  };
}

/** One edge per class pair: Korrel8r edges for a repeated pair merge their rule names. */
function toGraphEdges(edges: NonNullable<Korrel8rGraph['edges']>): GraphDataEdge[] {
  const pairs = new Map<string, { source: string; target: string; ruleNames: string[] }>();
  for (const edge of edges) {
    const key = JSON.stringify([edge.start, edge.goal]);
    let pair = pairs.get(key);
    if (!pair) {
      pair = { source: edge.start, target: edge.goal, ruleNames: [] };
      pairs.set(key, pair);
    }
    for (const { name } of edge.rules ?? []) if (!pair.ruleNames.includes(name)) pair.ruleNames.push(name);
  }
  return Array.from(pairs.values(), ({ source, target, ruleNames }) => {
    const joined = ruleNames.join(', ');
    return {
      source,
      target,
      ...(joined !== '' && { tooltip: joined }),
      attributes: { source, target, ruleNames },
    };
  });
}

/**
 * Requests a Korrel8r correlation graph and converts it to GraphData. Nothing is requested, and an
 * empty graph is returned, while the spec cannot yet describe a valid request.
 */
export async function getGraphData(
  client: Korrel8rDatasourceClient,
  spec: Korrel8rGraphQuerySpec,
  timeRange: AbsoluteTimeRange,
  signal?: AbortSignal,
): Promise<GraphData> {
  const startQuery = spec.startQuery?.trim() ?? '';
  const mode = spec.mode ?? 'neighbors';
  const goals = mode === 'goals' ? parseGoals(spec.goals ?? '') : [];
  let problem: string | undefined;
  if (!validQuery(startQuery)) problem = 'Korrel8rGraphQuery needs a start query of the form domain:class:selector.';
  else if (mode === 'goals' && goals.length === 0)
    problem = 'Korrel8rGraphQuery in goals mode needs at least one goal class.';
  if (problem) {
    // Do not make a request to the backend, instead return an empty GraphData.
    console.error(problem);
    return { nodes: [], edges: [] };
  }

  const start: GraphStart = {
    queries: [startQuery],
    constraint: {
      start: timeRange.start.toISOString(),
      end: timeRange.end.toISOString(),
      ...(spec.limit !== undefined && { limit: spec.limit }),
    },
  };
  let graph: Korrel8rGraph;
  try {
    graph =
      mode === 'goals'
        ? await client.graphGoals(start, goals, signal)
        : await client.graphNeighbors(start, spec.depth ?? DEFAULT_NEIGHBOR_DEPTH, signal);
  } catch (error) {
    // Perses shows a failed query as its Error.message only.
    throw new Error(graphErrorMessage(error instanceof Error ? error : new Error(String(error))), { cause: error });
  }

  const startClasses = [queryClass(startQuery)];
  return {
    nodes: graph.nodes.map((node) => toGraphNode(node, startClasses, goals)),
    edges: toGraphEdges(graph.edges ?? []),
  };
}
