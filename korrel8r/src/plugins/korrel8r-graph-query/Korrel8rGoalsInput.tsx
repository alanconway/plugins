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

import { Autocomplete, Chip, TextField } from '@mui/material';
import type { ReactElement } from 'react';

import { classOptionProps } from './classOptionProps';
import type { QueryMetadata } from './queryCompletion';
import { filterClasses, goalProblem } from './queryCompletion';

export interface Korrel8rGoalsInputProps {
  label: string;
  value: readonly string[];
  onChange: (goals: string[]) => void;
  metadata: QueryMetadata;
}

/**
 * Goal classes as chips, chosen from all known domain:class names grouped by
 * domain. Free text (e.g. dashboard variables) is accepted and checked.
 */
export function Korrel8rGoalsInput({ label, value, onChange, metadata }: Korrel8rGoalsInputProps): ReactElement {
  const problems = value.map((goal) => goalProblem(goal, metadata)).filter(Boolean);
  return (
    <Autocomplete
      multiple
      freeSolo
      fullWidth
      {...classOptionProps(metadata)}
      filterOptions={(items, state) => filterClasses(items, state.inputValue, metadata)}
      value={[...value]}
      onChange={(_event, next) => onChange([...new Set(next.map((g) => g.trim()).filter(Boolean))])}
      renderTags={(tags, getTagProps) =>
        tags.map((tag, index) => {
          const { key, ...rest } = getTagProps({ index });
          const problem = goalProblem(tag, metadata);
          return (
            <Chip key={key} size="small" label={tag} title={problem} color={problem ? 'error' : 'default'} {...rest} />
          );
        })
      }
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          error={value.length === 0 || problems.length > 0}
          helperText={problems[0] ?? 'Type to find goal classes, for example log:application'}
        />
      )}
    />
  );
}
