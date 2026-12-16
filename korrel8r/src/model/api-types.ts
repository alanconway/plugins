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

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * True for Korrel8r's {"error": ...} response body, whatever the HTTP status.
 * Both the datasource client and the panel's failure handling use this one
 * guard so they cannot drift on what counts as an error body.
 */
export function isErrorBody(value: unknown): value is { error: unknown } {
  return isRecord(value) && 'error' in value;
}

// Minimal Korrel8r graph API shapes. Extend these as the renderer is implemented.
// Korrel8r omits edges when there are none (for example a single-node graph).
export interface Korrel8rGraph {
  nodes: Array<{
    class: string;
    count: number;
    queries?: Array<{
      query: string;
      count: number;
      statuses?: Array<{ status: string; count: number }>;
    }>;
  }>;
  edges?: Array<{
    start: string;
    goal: string;
    rules?: Array<{ name: string }>;
  }>;
}

export interface GraphStart {
  queries: string[];
  constraint?: { start?: string; end?: string; limit?: number };
}

/** Preserves the entire response body for non-2xx graph requests. */
export class Korrel8rHTTPError extends Error {
  constructor(
    readonly status: number,
    readonly statusText: string,
    readonly body: unknown,
    readonly source: 'direct' | 'proxy' = 'direct',
  ) {
    super(`Korrel8r request failed: ${status} ${statusText}`);
    this.name = 'Korrel8rHTTPError';
  }
}

/** An unexpected successful response; retain its raw body for diagnosis. */
export class Korrel8rResponseError extends Error {
  constructor(readonly body: unknown) {
    super('Korrel8r returned an invalid graph response');
    this.name = 'Korrel8rResponseError';
  }
}

// Korrel8r may encode an empty list as null or omit it.
const absent = (value: unknown): boolean => value === undefined || value === null;

const validCount = (count: unknown): boolean => typeof count === 'number' && Number.isSafeInteger(count) && count >= 0;

const validQueries = (queries: unknown): boolean =>
  absent(queries) ||
  (Array.isArray(queries) &&
    queries.every(
      (query) =>
        isRecord(query) &&
        typeof query.query === 'string' &&
        validCount(query.count) &&
        (absent(query.statuses) ||
          (Array.isArray(query.statuses) &&
            query.statuses.every(
              (status: unknown) => isRecord(status) && typeof status.status === 'string' && validCount(status.count),
            ))),
    ));

export function isGraph(value: unknown): value is Korrel8rGraph {
  if (!isRecord(value) || !Array.isArray(value.nodes)) return false;
  return (
    value.nodes.every(
      (node: unknown) =>
        isRecord(node) &&
        typeof node.class === 'string' &&
        node.class.length > 0 &&
        validCount(node.count) &&
        validQueries(node.queries),
    ) &&
    (absent(value.edges) ||
      (Array.isArray(value.edges) &&
        value.edges.every(
          (edge: unknown) =>
            isRecord(edge) &&
            typeof edge.start === 'string' &&
            edge.start.length > 0 &&
            typeof edge.goal === 'string' &&
            edge.goal.length > 0 &&
            (absent(edge.rules) ||
              (Array.isArray(edge.rules) &&
                edge.rules.every((rule: unknown) => isRecord(rule) && typeof rule.name === 'string'))),
        )))
  );
}
