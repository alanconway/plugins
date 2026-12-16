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

import { FormControl, Stack, TextField, Typography } from '@mui/material';
import { OptionsEditorGroup } from '@perses-dev/components';
import type { DatasourceSelectProps, OptionsEditorProps } from '@perses-dev/plugin-system';
import { DatasourceSelect, useDatasourceClient, useDatasourceSelectValueToSelector } from '@perses-dev/plugin-system';
import type { DatasourceSelector } from '@perses-dev/spec';
import { useQueries, useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useId } from 'react';
import type { ReactElement } from 'react';

import { WholeNumberField } from '../../components/WholeNumberField';
import type { Korrel8rDatasourceClient, Korrel8rGraphQuerySpec } from '../../model';
import {
  DEFAULT_KORREL8R,
  DEFAULT_NEIGHBOR_DEPTH,
  isDefaultKorrel8rSelector,
  isKorrel8rDatasourceSelector,
  KORREL8R_DATASOURCE_KIND,
} from '../../model';
import { Korrel8rGoalsInput } from './Korrel8rGoalsInput';
import { Korrel8rQueryInput } from './Korrel8rQueryInput';
import { parseGoals } from './parseGoals';
import { queryProblem } from './queryCompletion';
import { validQuery } from './validQuery';

const STALE_MS = 5 * 60 * 1000;

/** Load domain and class metadata through the same datasource as the graph. */
function useKorrel8rMetadata(selector: DatasourceSelector): {
  domains: UseQueryResult<Array<{ name: string; description?: string }>>;
  classesByDomain: Map<string, string[] | undefined>;
} {
  const { data: client } = useDatasourceClient<Korrel8rDatasourceClient>(selector);
  const domains = useQuery({
    queryKey: ['korrel8r', 'domains', selector],
    enabled: client !== undefined,
    queryFn: async ({ signal }) => client!.listDomains(signal),
    staleTime: STALE_MS,
    retry: false,
  });
  const names = (domains.data ?? []).map((d) => d.name);
  const classes = useQueries({
    queries: names.map((domain) => ({
      queryKey: ['korrel8r', 'classes', selector, domain],
      enabled: client !== undefined,
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<string[]> => client!.listClasses(domain, signal),
      staleTime: STALE_MS,
      retry: false,
    })),
  });
  const classesByDomain = new Map(names.map((domain, i) => [domain, classes[i]?.data]));
  return { domains, classesByDomain };
}

export function Korrel8rGraphQueryEditor({
  value,
  onChange,
}: OptionsEditorProps<Korrel8rGraphQuerySpec>): ReactElement {
  const mode = value.mode ?? 'neighbors';
  const goals = parseGoals(value.goals ?? '');
  const startQuery = value.startQuery ?? '';
  const datasourceSelectValue = value.datasource ?? DEFAULT_KORREL8R;
  const selectedDatasource = useDatasourceSelectValueToSelector(datasourceSelectValue, KORREL8R_DATASOURCE_KIND);
  const datasourceSelectLabelId = useId(); // the editor can be rendered several times on one page
  const { domains, classesByDomain } = useKorrel8rMetadata(selectedDatasource);

  const handleDatasourceChange: DatasourceSelectProps['onChange'] = (next) => {
    if (!isKorrel8rDatasourceSelector(next)) throw new Error('Got unexpected non-Korrel8r datasource selector');
    // The default datasource is the absence of a selection.
    onChange({ ...value, datasource: isDefaultKorrel8rSelector(next) ? undefined : next });
  };
  const metadata = { domains: domains.data, classesByDomain };
  const problem = queryProblem(startQuery, metadata);

  let metadataNote: string | undefined;
  if (domains.error)
    metadataNote = `Could not load domains and classes (${String(domains.error)}); type values instead.`;
  else if (domains.isLoading) metadataNote = 'Loading domains and classes…';

  return (
    <Stack spacing={2}>
      <FormControl margin="dense" fullWidth={false}>
        <DatasourceSelect
          datasourcePluginKind={KORREL8R_DATASOURCE_KIND}
          value={datasourceSelectValue}
          onChange={handleDatasourceChange}
          labelId={datasourceSelectLabelId}
          label="Korrel8r Datasource"
          notched
        />
      </FormControl>
      <OptionsEditorGroup title="Start">
        <Stack spacing={1}>
          <Korrel8rQueryInput
            label="Korrel8r query"
            value={startQuery}
            onChange={(query) => onChange({ ...value, startQuery: query })}
            metadata={metadata}
            error={!validQuery(startQuery) || !!problem}
            helperText={problem ?? 'Type to complete domain and class, then enter a selector.'}
          />
          {metadataNote && (
            <Typography variant="caption" color="text.secondary">
              {metadataNote}
            </Typography>
          )}
        </Stack>
      </OptionsEditorGroup>

      <OptionsEditorGroup title="Search">
        <Stack spacing={2}>
          <TextField
            select
            label="Graph mode"
            value={mode}
            // A native select keeps the control simple and keyboard-friendly.
            SelectProps={{ native: true }}
            onChange={(e) =>
              onChange({
                ...value,
                mode: e.target.value as 'neighbors' | 'goals',
              })
            }
            fullWidth
          >
            <option value="neighbors">Neighbors</option>
            <option value="goals">Goals</option>
          </TextField>
          {mode === 'goals' ? (
            <Korrel8rGoalsInput
              label="Goal classes"
              value={goals}
              onChange={(next) => onChange({ ...value, goals: next.join(', ') })}
              metadata={metadata}
            />
          ) : (
            <WholeNumberField
              label="Neighbor depth"
              value={value.depth ?? DEFAULT_NEIGHBOR_DEPTH}
              emptyValue={DEFAULT_NEIGHBOR_DEPTH}
              min={0}
              required
              helperText="Correlation steps from the start, 0 returns only the start results"
              onChange={(depth) => onChange({ ...value, depth })}
            />
          )}
          <WholeNumberField
            label="Result limit"
            value={value.limit}
            min={1}
            helperText="Maximum results per query; blank is unlimited"
            onChange={(limit) => onChange({ ...value, limit })}
          />
        </Stack>
      </OptionsEditorGroup>
    </Stack>
  );
}
