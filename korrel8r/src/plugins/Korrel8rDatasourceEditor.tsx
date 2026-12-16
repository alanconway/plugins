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

import { Stack } from '@mui/material';
import { HTTPSettingsEditor } from '@perses-dev/plugin-system';
import type { OptionsEditorProps } from '@perses-dev/plugin-system';
import type { ReactElement } from 'react';

import { WholeNumberField } from '../components/WholeNumberField';
import { DEFAULT_REQUEST_TIMEOUT_SECONDS } from './korrel8r-datasource-types';
import type { Korrel8rDatasourceSpec } from './korrel8r-datasource-types';

const initialSpecDirect: Korrel8rDatasourceSpec = { directUrl: '' };
const initialSpecProxy: Korrel8rDatasourceSpec = {
  proxy: {
    kind: 'HTTPProxy',
    spec: {
      allowedEndpoints: [
        { endpointPattern: '/graphs/neighbors', method: 'POST' },
        { endpointPattern: '/graphs/goals', method: 'POST' },
        { endpointPattern: '/domains', method: 'GET' },
        { endpointPattern: '/domain/[^/]+/classes', method: 'GET' },
      ],
      url: '',
    },
  },
};

export function Korrel8rDatasourceEditor(props: OptionsEditorProps<Korrel8rDatasourceSpec>): ReactElement {
  return (
    <Stack spacing={2}>
      {/* HTTPSettingsEditor spreads the whole spec on change, so the
          timeout field below survives its edits. */}
      <HTTPSettingsEditor {...props} initialSpecDirect={initialSpecDirect} initialSpecProxy={initialSpecProxy} />
      <WholeNumberField
        label="Request timeout (seconds)"
        value={props.value.timeoutSeconds ?? DEFAULT_REQUEST_TIMEOUT_SECONDS}
        emptyValue={DEFAULT_REQUEST_TIMEOUT_SECONDS}
        min={1}
        helperText="Per-request timeout; raise it for deep neighbor searches on slow clusters"
        onChange={(timeoutSeconds) => props.onChange({ ...props.value, timeoutSeconds })}
      />
    </Stack>
  );
}
