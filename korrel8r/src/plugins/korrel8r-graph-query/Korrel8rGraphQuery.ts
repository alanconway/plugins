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

import type { GraphQueryPlugin } from '@perses-dev/plugin-system';
import {
  datasourceSelectValueToSelector,
  isVariableDatasource,
  parseVariables,
  replaceVariables,
} from '@perses-dev/plugin-system';

import type { Korrel8rDatasourceClient, Korrel8rDatasourceSelector, Korrel8rGraphQuerySpec } from '../../model';
import { DEFAULT_NEIGHBOR_DEPTH, KORREL8R_DATASOURCE_KIND } from '../../model';
import { getGraphData } from './get-graph-data';
import { Korrel8rGraphQueryEditor } from './Korrel8rGraphQueryEditor';

/**
 * The Korrel8r GraphQuery plugin for Perses: a correlation graph around a start query.
 */
export const Korrel8rGraphQuery: GraphQueryPlugin<Korrel8rGraphQuerySpec> = {
  getGraphData: async (spec, context, abortSignal) => {
    const defaultKorrel8rDatasource: Korrel8rDatasourceSelector = { kind: KORREL8R_DATASOURCE_KIND };
    const listDatasourceSelectItems = await context.datasourceStore.listDatasourceSelectItems(KORREL8R_DATASOURCE_KIND);
    const datasourceSelector =
      datasourceSelectValueToSelector(spec.datasource, context.variableState, listDatasourceSelectItems) ??
      defaultKorrel8rDatasource;
    const client = await context.datasourceStore.getDatasourceClient<Korrel8rDatasourceClient>(datasourceSelector);

    const resolved: Korrel8rGraphQuerySpec = {
      ...spec,
      ...(spec.startQuery !== undefined && { startQuery: replaceVariables(spec.startQuery, context.variableState) }),
      ...(spec.goals !== undefined && { goals: replaceVariables(spec.goals, context.variableState) }),
    };
    return getGraphData(client, resolved, context.timeRange, abortSignal);
  },
  OptionsEditorComponent: Korrel8rGraphQueryEditor,
  createInitialOptions: () => ({ startQuery: '', mode: 'neighbors', depth: DEFAULT_NEIGHBOR_DEPTH }),
  dependsOn: (spec) => {
    const datasourceVariables = isVariableDatasource(spec.datasource) ? parseVariables(spec.datasource ?? '') : [];
    const queryVariables = parseVariables(spec.startQuery ?? '');
    const goalVariables = parseVariables(spec.goals ?? '');
    return {
      variables: [...new Set([...datasourceVariables, ...queryVariables, ...goalVariables])],
    };
  },
};
