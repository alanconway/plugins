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

import { Korrel8rDatasource } from './korrel8r-datasource';
import { Korrel8rDatasourceEditor } from './Korrel8rDatasourceEditor';

vi.mock('./Korrel8rDatasourceEditor', () => ({
  Korrel8rDatasourceEditor: (): null => null,
}));

describe('Korrel8rDatasource', () => {
  it('creates a client for the configured proxy URL', () => {
    const client = Korrel8rDatasource.createClient({}, { proxyUrl: '/proxy/korrel8r' });
    expect(client.listDomains).toBeTypeOf('function');
    expect(client.graphNeighbors).toBeTypeOf('function');
    expect(client.graphGoals).toBeTypeOf('function');
  });

  it('rejects a spec with neither a direct URL nor a proxy', () => {
    expect(() => Korrel8rDatasource.createClient({}, {})).toThrow(/direct URL or HTTP proxy/);
  });

  it('registers its editor and starts from an empty direct URL', () => {
    expect(Korrel8rDatasource.OptionsEditorComponent).toBe(Korrel8rDatasourceEditor);
    expect(Korrel8rDatasource.createInitialOptions()).toEqual({ directUrl: '' });
  });
});
