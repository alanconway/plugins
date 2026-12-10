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
export type ItemRole = 'node' | 'edge' | 'menu-item';

/** The part of a node, edge or menu entry a host needs to compute a URL. */
export interface LinkableSource {
  id: string;
  label?: string;
  attributes?: Record<string, unknown>;
}

export type ItemHref = (role: ItemRole, item: LinkableSource) => string | undefined;

/**
 * Resolves a graph item to a URL through the host's link resolver.
 *
 * The panel cannot know an embedding application's URLs, so it supplies the item and renders
 * whatever comes back. Nothing comes back when no host is listening, which is the normal case for
 * a standalone Perses: the item is then not a link.
 */
export function useItemHref(): ItemHref {
  const resolveLink = useLinkResolver();
  const variableValues = useAllVariableValues();

  return useCallback(
    (role, item) => {
      const url = resolveLink({
        id: item.id,
        label: item.label,
        attributes: item.attributes,
        role,
        source: { pluginKind: 'Canvas' },
      });
      if (url === undefined) {
        return undefined;
      }
      // Verify after interpolation: a variable can supply the scheme (e.g. javascript:).
      return sanitizeUrl(replaceVariablesInString(url, variableValues)) || undefined;
    },
    [resolveLink, variableValues],
  );
}
