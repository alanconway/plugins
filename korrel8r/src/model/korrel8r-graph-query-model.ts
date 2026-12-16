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

import type { DatasourceSelectValue } from '@perses-dev/plugin-system';

import type { Korrel8rDatasourceSelector } from './korrel8r-selectors';

/** Neighbor search depth used when the spec does not set one. */
export const DEFAULT_NEIGHBOR_DEPTH = 2;

export interface Korrel8rGraphQuerySpec {
  /** Korrel8r start query, domain:class:selector. */
  startQuery?: string;
  /** Defaults to neighbors. */
  mode?: 'neighbors' | 'goals';
  /** Goal classes separated by commas or newlines; used in goals mode. */
  goals?: string;
  /** Neighbors mode only. 0 returns just the start results; omitted means DEFAULT_NEIGHBOR_DEPTH. */
  depth?: number;
  /** Maximum results per query; omit for the server default. */
  limit?: number;
  /** Omit to use the default Korrel8r datasource. */
  datasource?: DatasourceSelectValue<Korrel8rDatasourceSelector>;
}
