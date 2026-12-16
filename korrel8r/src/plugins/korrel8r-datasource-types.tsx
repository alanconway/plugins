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

import type { HTTPProxy } from '@perses-dev/spec';

export interface Korrel8rDatasourceSpec {
  directUrl?: string;
  proxy?: HTTPProxy;
  /**
   * Per-request timeout in whole seconds (at least 1). Deep neighbor traversals can take much
   * longer than the default; raise this for slow clusters.
   */
  timeoutSeconds?: number;
}

/** Used when the datasource spec does not set timeoutSeconds. */
export const DEFAULT_REQUEST_TIMEOUT_SECONDS = 60;
