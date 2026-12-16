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

import type { AutocompleteRenderGroupParams, AutocompleteRenderOptionState } from '@mui/material';
import type { HTMLAttributes, ReactElement, ReactNode } from 'react';

import type { QueryMetadata } from './queryCompletion';
import { classOptions, domainDescriptions, domainOf } from './queryCompletion';

/**
 * Autocomplete props shared by the start query and goal inputs: all known
 * "domain:class" names, grouped under a domain header with its description.
 */
export function classOptionProps(metadata: QueryMetadata): {
  options: string[];
  groupBy: (name: string) => string;
  renderGroup: (params: AutocompleteRenderGroupParams) => ReactElement;
  renderOption: (
    props: HTMLAttributes<HTMLLIElement> & { key?: string },
    option: string,
    state?: AutocompleteRenderOptionState,
  ) => ReactNode;
} {
  const descriptions = domainDescriptions(metadata);
  return {
    options: classOptions(metadata),
    groupBy: domainOf,
    renderGroup: ({ key, group, children }: AutocompleteRenderGroupParams): ReactElement => (
      <li key={key}>
        <div style={{ padding: '4px 16px', fontWeight: 'bold' }}>
          {group}
          {descriptions.get(group) && (
            <span style={{ opacity: 0.7, fontWeight: 'normal' }}> — {descriptions.get(group)}</span>
          )}
        </div>
        <ul style={{ padding: 0 }}>{children}</ul>
      </li>
    ),
    renderOption: (
      props: HTMLAttributes<HTMLLIElement> & { key?: string },
      option: string,
      _state?: AutocompleteRenderOptionState,
    ): ReactNode => {
      const { key, ...rest } = props;
      return (
        <li key={key} {...rest}>
          {option.slice(option.indexOf(':') + 1)}
        </li>
      );
    },
  };
}
