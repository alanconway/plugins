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

// The Perses HTTP settings editor is covered by Perses; only the added
// timeout field is under test here. plugin-system ships ESM, so tests mock it.
vi.mock('@perses-dev/plugin-system', () => ({
  HTTPSettingsEditor: (): ReactElement => <div data-testid="http-settings" />,
}));

import type { OptionsEditorProps } from '@perses-dev/plugin-system';
import { fireEvent, render, screen } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';

import type { Korrel8rDatasourceSpec } from './korrel8r-datasource-types';
import { Korrel8rDatasourceEditor } from './Korrel8rDatasourceEditor';

function editor(value: Korrel8rDatasourceSpec, onChange: (spec: Korrel8rDatasourceSpec) => void): RenderResult {
  const props = {
    value,
    onChange,
  } as OptionsEditorProps<Korrel8rDatasourceSpec>;
  return render(<Korrel8rDatasourceEditor {...props} />);
}

test('edits the request timeout and keeps the rest of the spec', () => {
  const onChange = vi.fn();
  editor({ directUrl: 'http://korrel8r:8080' }, onChange);
  const field = screen.getByLabelText('Request timeout (seconds)');
  expect(field).toHaveValue('60'); // Default shown for an unset timeout.
  fireEvent.change(field, { target: { value: '120' } });
  expect(onChange).toHaveBeenLastCalledWith({
    directUrl: 'http://korrel8r:8080',
    timeoutSeconds: 120,
  });
});

test('shows and can restore the saved timeout', () => {
  const onChange = vi.fn();
  editor({ directUrl: 'http://korrel8r:8080', timeoutSeconds: 300 }, onChange);
  const field = screen.getByLabelText('Request timeout (seconds)');
  expect(field).toHaveValue('300');
  fireEvent.change(field, { target: { value: '' } });
  expect(onChange).toHaveBeenLastCalledWith({
    directUrl: 'http://korrel8r:8080',
    timeoutSeconds: 60,
  });
});
