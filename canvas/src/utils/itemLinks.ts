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

import { sanitizeUrl } from '@perses-dev/components';
import { replaceVariablesInString, useAllVariableValues, useLinkResolver } from '@perses-dev/plugin-system';
import { useCallback } from 'react';

/** What kind of thing the user is about to click. Hosts may link each role differently. */
export type ItemRole = 'node' | 'menu-item';

/** The part of a node or menu entry a host needs to compute a URL. */
export interface LinkableSource {
  label?: string;
  attributes?: Record<string, unknown>;
}

export type ItemHref = (role: ItemRole, item: LinkableSource, authoredUrl: string | undefined) => string | undefined;

/**
 * Resolves a graph item to a URL: the host's link resolver wins, the item's own authored `url` is
 * the fallback when the resolver declines, and either result is sanitized and interpolated the
 * same way before it can land in the DOM.
 *
 * Nothing comes back from the resolver when no host is listening, which is the normal case for a
 * standalone Perses: the item then falls through to its authored `url`, if it has one.
 */
export function useItemHref(): ItemHref {
  const resolveLink = useLinkResolver();
  const variableValues = useAllVariableValues();

  return useCallback(
    (role, item, authoredUrl) => {
      const resolved = resolveLink({
        label: item.label,
        attributes: item.attributes,
        role,
        source: { pluginKind: 'Canvas' },
      });
      const url = resolved ?? authoredUrl;
      if (!url) {
        return undefined;
      }
      // Verify after interpolation: a variable can supply the scheme (e.g. javascript:).
      return sanitizeUrl(replaceVariablesInString(url, variableValues)) || undefined;
    },
    [resolveLink, variableValues],
  );
}
