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

import type { DatasourcePlugin } from '@perses-dev/plugin-system';

import type { Korrel8rDatasourceClient } from '../model/korrel8r-client';
import { createKorrel8rClient } from '../model/korrel8r-client';
import type { Korrel8rDatasourceSpec } from './korrel8r-datasource-types';
import { Korrel8rDatasourceEditor } from './Korrel8rDatasourceEditor';

export const Korrel8rDatasource: DatasourcePlugin<Korrel8rDatasourceSpec, Korrel8rDatasourceClient> = {
  createClient: (spec, options) => createKorrel8rClient(spec, options),
  OptionsEditorComponent: Korrel8rDatasourceEditor,
  createInitialOptions: () => ({ directUrl: '' }),
};
