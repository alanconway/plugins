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

import { createFilterOptions } from '@mui/material';

import { unversionedK8sClass } from './k8sClass';

export interface QueryMetadata {
  domains?: ReadonlyArray<{ name: string; description?: string }>;
  classesByDomain: ReadonlyMap<string, readonly string[] | undefined>;
}

/** Positions of the first two colons in domain:class:selector, -1 if absent. */
function colons(query: string): [number, number] {
  const first = query.indexOf(':');
  return [first, first < 0 ? -1 : query.indexOf(':', first + 1)];
}

/** True if the cursor is in the selector, after the colon ending the class. */
export function inSelector(query: string, cursor: number): boolean {
  const [, second] = colons(query);
  return second >= 0 && cursor > second;
}

/** Split "domain:class[:rest]"; rest is undefined without a second colon. */
function splitQuery(query: string): { domain: string; className: string; rest: string | undefined } | undefined {
  const [first, second] = colons(query);
  if (first < 0) return undefined;
  return {
    domain: query.slice(0, first),
    className: query.slice(first + 1, second < 0 ? undefined : second),
    rest: second < 0 ? undefined : query.slice(second + 1),
  };
}

/** The "domain:class" of a "domain:class:selector" query. */
export function queryClass(query: string): string {
  const parts = splitQuery(query);
  if (!parts) return query;
  return parts.rest === undefined ? query : `${parts.domain}:${parts.className}`;
}

/** The domain of a "domain:class" name; the whole name if it has no colon. */
export const domainOf = (name: string): string => {
  const colon = name.indexOf(':');
  return colon < 0 ? name : name.slice(0, colon);
};

/** All known "domain:class" names, grouped by domain in domain order. */
export function classOptions(metadata: QueryMetadata): string[] {
  return (metadata.domains ?? []).flatMap(({ name }) =>
    (metadata.classesByDomain.get(name) ?? []).map((c) => `${name}:${c}`),
  );
}

/** Domain name -> description, for display and filtering. */
export function domainDescriptions(metadata: QueryMetadata): Map<string, string> {
  return new Map((metadata.domains ?? []).map((d) => [d.name, d.description ?? '']));
}

/**
 * Filter "domain:class" names by substring, like Perses settings autocomplete.
 * The domain description also matches. Browsing an existing name (token is an
 * exact option) shows all alternatives.
 */
export function filterClasses(names: readonly string[], token: string, metadata: QueryMetadata): string[] {
  if (names.includes(token)) return [...names];
  const descriptions = domainDescriptions(metadata);
  const filter = createFilterOptions<string>({
    stringify: (name) => `${name} ${descriptions.get(domainOf(name)) ?? ''}`,
  });
  return filter([...names], {
    inputValue: token,
    getOptionLabel: (name) => name,
  });
}

/** Replace the domain:class of a query with choice, preserving the selector. */
export function completeQuery(query: string, cursor: number, choice: string): { query: string; cursor: number } {
  if (inSelector(query, cursor)) return { query, cursor };
  const [, second] = colons(query);
  const selector = second < 0 ? '' : query.slice(second + 1);
  return { query: `${choice}:${selector}`, cursor: choice.length + 1 };
}

/**
 * True if className is a known class of domain.
 * Korrel8r also accepts versionless k8s classes, Kind[.group], and resolves them
 * to the cluster's preferred version; the group must still be present.
 * Unknown metadata and variables ($x) are not checked.
 */
export function isKnownClass(domain: string, className: string, metadata: QueryMetadata): boolean {
  const classes = metadata.classesByDomain.get(domain);
  if (!classes || className.includes('$') || domain.includes('$')) return true;
  if (classes.includes(className)) return true;
  return domain === 'k8s' && classes.some((fullName) => unversionedK8sClass(fullName) === className);
}

/** Explain an unknown domain or class; variables ($x) are not checked. */
function classProblem(domain: string, className: string, metadata: QueryMetadata): string | undefined {
  if (!domain || domain.includes('$') || !metadata.domains) return undefined;
  if (!metadata.domains.some((d) => d.name === domain)) return `Unknown domain "${domain}"`;
  if (className && !isKnownClass(domain, className, metadata)) return `"${className}" is not a ${domain} class`;
  return undefined;
}

/** Explain unknown domain/class names in a start query. */
export function queryProblem(query: string, metadata: QueryMetadata): string | undefined {
  const q = splitQuery(query);
  if (!q) return undefined;
  // The class is only checked once it is delimited from the selector.
  return classProblem(q.domain, q.rest === undefined ? '' : q.className, metadata);
}

/** Explain a problem with a "domain:class" goal. */
export function goalProblem(goal: string, metadata: QueryMetadata): string | undefined {
  const q = splitQuery(goal);
  if (!q || !q.className || q.rest !== undefined) return `"${goal}" is not domain:class`;
  return classProblem(q.domain, q.className, metadata);
}
