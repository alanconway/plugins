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

import type { DatasourceSelectProps } from '@perses-dev/plugin-system';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render as rtlRender, screen } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import { useState } from 'react';
import type { ReactElement } from 'react';

const client = {
  listDomains: async (): Promise<Array<{ name: string; description?: string }>> => [
    { name: 'mock' },
    { name: 'k8s', description: 'Kubernetes resources' },
  ],
  listClasses: async (domain: string): Promise<string[]> =>
    domain === 'mock' ? ['foo', 'bar', 'baz'] : ['Pod', 'Deployment', 'ConfigMap.v1'],
};

vi.mock('@perses-dev/plugin-system', () => ({
  DatasourceSelect: ({ onChange, label }: DatasourceSelectProps): ReactElement => (
    <button onClick={() => onChange({ kind: 'Korrel8rDatasource', name: 'local' })}>{label}</button>
  ),
  isVariableDatasource: (value: unknown): boolean => typeof value === 'string',
  useDatasourceClient: (): { data: typeof client } => ({ data: client }),
  useDatasourceSelectValueToSelector: (value: unknown): unknown => value,
}));

const render = (element: ReactElement): RenderResult =>
  rtlRender(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {element}
    </QueryClientProvider>,
  );

import type { Korrel8rGraphQuerySpec } from '../../model';
import { Korrel8rGraphQueryEditor } from './Korrel8rGraphQueryEditor';

const DEFAULT_INITIAL: Korrel8rGraphQuerySpec = { depth: 2 };

function Editor({
  initial = DEFAULT_INITIAL,
  onEdit,
}: {
  initial?: Korrel8rGraphQuerySpec;
  onEdit?: (value: Korrel8rGraphQuerySpec) => void;
}): ReactElement {
  const [value, setValue] = useState<Korrel8rGraphQuerySpec>(initial);
  return (
    <Korrel8rGraphQueryEditor
      value={value}
      onChange={(next) => {
        onEdit?.(next);
        setValue(next);
      }}
    />
  );
}

test('completes domain:class within the one text field', async () => {
  const onEdit = vi.fn();
  render(<Editor initial={{ startQuery: '' }} onEdit={onEdit} />);
  const query = screen.getByLabelText('Korrel8r query') as HTMLInputElement;
  fireEvent.focus(query);
  fireEvent.change(query, { target: { value: 'Po' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Pod' }));
  expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ startQuery: 'k8s:Pod:' }));
});

test('filters by substring and domain description, not fuzzy initials', async () => {
  render(<Editor initial={{ startQuery: '' }} />);
  const query = screen.getByLabelText('Korrel8r query');
  fireEvent.focus(query);
  fireEvent.change(query, { target: { value: 'Kube' } });
  expect(await screen.findByText('— Kubernetes resources')).toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'Pod' })).toBeInTheDocument();
  expect(screen.queryByRole('option', { name: 'foo' })).toBeNull();
  fireEvent.change(query, { target: { value: 'k8s:Config' } });
  expect(await screen.findByRole('option', { name: 'ConfigMap.v1' })).toBeInTheDocument();
  fireEvent.change(query, { target: { value: 'k8s:Cmv' } });
  expect(screen.queryByRole('option', { name: 'ConfigMap.v1' })).toBeNull();
});

test('completes a class in a saved query without changing the selector', async () => {
  const onEdit = vi.fn();
  render(<Editor initial={{ startQuery: 'k8s:Pod:{"name":"a:b"}' }} onEdit={onEdit} />);
  const query = screen.getByLabelText('Korrel8r query') as HTMLInputElement;
  await act(async () => {}); // let domain and class metadata load
  fireEvent.focus(query);
  query.setSelectionRange(7, 7);
  fireEvent.click(query);
  fireEvent.click(await screen.findByRole('option', { name: 'Deployment' }));
  expect(onEdit).toHaveBeenLastCalledWith(
    expect.objectContaining({
      startQuery: 'k8s:Deployment:{"name":"a:b"}',
    }),
  );
});

test('leaves selectors alone and clears the whole query', async () => {
  const onEdit = vi.fn();
  render(<Editor initial={{ startQuery: 'k8s:Pod:x' }} onEdit={onEdit} />);
  const query = screen.getByLabelText('Korrel8r query') as HTMLInputElement;
  fireEvent.focus(query);
  query.setSelectionRange(query.value.length, query.value.length);
  fireEvent.click(query);
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  fireEvent.click(screen.getByTitle('Clear'));
  expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ startQuery: '' }));
});

test('accepts unversioned k8s classes but suggests the full class name', async () => {
  render(<Editor initial={{ startQuery: 'k8s:ConfigMap:{}' }} />);
  const query = screen.getByLabelText('Korrel8r query') as HTMLInputElement;
  await act(async () => {});
  expect(screen.queryByText('"ConfigMap" is not a k8s class')).not.toBeInTheDocument();
  expect(query).toHaveAttribute('aria-invalid', 'false');
  fireEvent.focus(query);
  query.setSelectionRange(13, 13);
  fireEvent.click(query);
  expect(await screen.findByRole('option', { name: 'ConfigMap.v1' })).toBeInTheDocument();
});

test('flags unknown domains and classes but not variables', async () => {
  render(<Editor initial={{ startQuery: 'nope:Pod:x' }} />);
  expect(await screen.findByText('Unknown domain "nope"')).toBeInTheDocument();
  const query = screen.getByLabelText('Korrel8r query');
  fireEvent.change(query, { target: { value: 'k8s:Nope:x' } });
  expect(await screen.findByText('"Nope" is not a k8s class')).toBeInTheDocument();
  fireEvent.change(query, { target: { value: 'k8s:$kind:x' } });
  expect(query).toHaveAttribute('aria-invalid', 'false');
});

test('completes goals from all domain:class names, and adds chips', async () => {
  const onEdit = vi.fn();
  render(<Editor initial={{ startQuery: 'mock:foo:x', mode: 'goals' }} onEdit={onEdit} />);
  const goals = screen.getByLabelText('Goal classes') as HTMLInputElement;
  // Matches the domain description, grouped under the domain.
  fireEvent.change(goals, { target: { value: 'Kube' } });
  expect(await screen.findByText('— Kubernetes resources')).toBeInTheDocument();
  fireEvent.change(goals, { target: { value: 'Po' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Pod' }));
  // Free text (e.g. dashboard variables) is accepted too.
  fireEvent.change(goals, { target: { value: 'log:$goal' } });
  fireEvent.keyDown(goals, { key: 'Enter' });
  expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ goals: 'k8s:Pod, log:$goal' }));
});

test('keeps versionless k8s goals and flags unknown ones', async () => {
  const onEdit = vi.fn();
  render(<Editor initial={{ startQuery: 'mock:foo:x', mode: 'goals' }} onEdit={onEdit} />);
  const goals = screen.getByLabelText('Goal classes');
  fireEvent.change(goals, { target: { value: 'Config' } });
  await screen.findByRole('option', { name: 'ConfigMap.v1' }); // loaded
  fireEvent.change(goals, { target: { value: 'k8s:ConfigMap' } });
  fireEvent.keyDown(goals, { key: 'Enter' });
  expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ goals: 'k8s:ConfigMap' }));
  expect(goals).toHaveAttribute('aria-invalid', 'false');
  fireEvent.change(goals, { target: { value: 'k8s:Nope' } });
  fireEvent.keyDown(goals, { key: 'Enter' });
  expect(await screen.findByText('"Nope" is not a k8s class')).toBeInTheDocument();
  expect(goals).toHaveAttribute('aria-invalid', 'true');
});

test('switches between neighbor depth and goal classes without losing options', () => {
  render(<Editor initial={{ depth: 2, goals: 'mock:bar, mock:baz' }} />);
  expect(screen.getByLabelText('Neighbor depth')).toHaveValue('2');
  fireEvent.change(screen.getByLabelText('Graph mode'), {
    target: { value: 'goals' },
  });
  expect(screen.queryByLabelText('Neighbor depth')).not.toBeInTheDocument();
  expect(screen.getByText('mock:bar')).toBeInTheDocument();
  expect(screen.getByText('mock:baz')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Graph mode'), {
    target: { value: 'neighbors' },
  });
  expect(screen.getByLabelText('Neighbor depth')).toHaveValue('2');
});

test('checks query structure without interpreting the selector', () => {
  render(<Editor />);
  const query = screen.getByLabelText('Korrel8r query');
  for (const invalid of ['', 'k8s', 'k8s:Pod', ':Pod:selector', 'k8s::selector', 'k8s:Pod:', 'k8s: Pod:x']) {
    fireEvent.change(query, { target: { value: invalid } });
    expect(query).toHaveAttribute('aria-invalid', 'true');
  }
  for (const valid of ['k8s:Pod:x', 'k8s:Pod:{name="a:b"}', 'k8s:Pod:not-a-validated-selector:']) {
    fireEvent.change(query, { target: { value: valid } });
    expect(query).toHaveAttribute('aria-invalid', 'false');
  }
});

test('requires a whole-number depth and defaults blank or invalid input to 2', () => {
  const onEdit = vi.fn();
  render(<Editor onEdit={onEdit} />);
  const depth = screen.getByLabelText('Neighbor depth');

  expect(depth).toBeRequired();
  // Blank keeps the empty draft while the user types a replacement; the spec
  // keeps the default underneath, and blur restores its display.
  // 0 is valid and returns only the start results.
  fireEvent.change(depth, { target: { value: '' } });
  expect(onEdit).toHaveBeenLastCalledWith({ depth: 2 });
  expect(depth).toHaveValue('');
  fireEvent.change(depth, { target: { value: '5' } });
  expect(onEdit).toHaveBeenLastCalledWith({ depth: 5 });
  expect(depth).toHaveValue('5');
  fireEvent.change(depth, { target: { value: '' } });
  fireEvent.blur(depth);
  expect(depth).toHaveValue('2');
  fireEvent.change(depth, { target: { value: '0' } });
  expect(onEdit).toHaveBeenLastCalledWith({ depth: 0 });
  expect(depth).toHaveValue('0');
  fireEvent.change(depth, { target: { value: '-3' } });
  expect(onEdit).toHaveBeenLastCalledWith({ depth: 0 }); // Unchanged
  expect(depth).toHaveAttribute('aria-invalid', 'true');
  fireEvent.change(depth, { target: { value: '3' } });
  expect(onEdit).toHaveBeenLastCalledWith({ depth: 3 });
  expect(depth).toHaveAttribute('aria-invalid', 'false');
  fireEvent.change(depth, { target: { value: '1.5' } });
  expect(onEdit).toHaveBeenLastCalledWith({ depth: 3 }); // Unchanged
  fireEvent.change(depth, { target: { value: '1e3' } });
  expect(onEdit).toHaveBeenLastCalledWith({ depth: 3 }); // Unchanged
});

test('shows depth 2 for existing panels without a saved depth', () => {
  const onEdit = vi.fn();
  render(<Editor initial={{}} onEdit={onEdit} />);
  expect(screen.getByLabelText('Neighbor depth')).toHaveValue('2');
  fireEvent.change(screen.getByLabelText('Result limit'), {
    target: { value: '5' },
  });
  expect(onEdit).toHaveBeenLastCalledWith({ limit: 5 });
});

test('sets an optional result limit and clears it when blank', () => {
  const onEdit = vi.fn();
  render(<Editor initial={{ depth: 1 }} onEdit={onEdit} />);
  const limit = screen.getByLabelText('Result limit');
  expect(limit).toHaveValue(''); // Blank means the server default.

  fireEvent.change(limit, { target: { value: '50' } });
  expect(onEdit).toHaveBeenLastCalledWith({ depth: 1, limit: 50 });
  fireEvent.change(limit, { target: { value: '2.5' } });
  expect(onEdit).toHaveBeenLastCalledWith({ depth: 1, limit: 50 }); // Unchanged
  expect(limit).toHaveAttribute('aria-invalid', 'true');
  // Below the minimum is flagged, not silently clamped to 1.
  fireEvent.change(limit, { target: { value: '0' } });
  expect(onEdit).toHaveBeenLastCalledWith({ depth: 1, limit: 50 }); // Unchanged
  expect(limit).toHaveAttribute('aria-invalid', 'true');
  fireEvent.change(limit, { target: { value: '' } });
  expect(onEdit).toHaveBeenLastCalledWith({ depth: 1, limit: undefined });
  expect(limit).toHaveValue('');
});

test('labels stay bound to their own inputs when two editors are open', () => {
  render(
    <>
      <Korrel8rGraphQueryEditor value={{ startQuery: 'a' }} onChange={vi.fn()} />
      <Korrel8rGraphQueryEditor value={{ startQuery: 'b' }} onChange={vi.fn()} />
    </>,
  );
  const queries = screen.getAllByLabelText('Korrel8r query');
  expect(queries.map((input) => (input as HTMLInputElement).value)).toEqual(['a', 'b']);
});

test('selects a named datasource without replacing query options', () => {
  const onChange = vi.fn();
  render(
    <Korrel8rGraphQueryEditor value={{ startQuery: 'mock:foo:x', mode: 'neighbors', depth: 2 }} onChange={onChange} />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Korrel8r Datasource' }));
  expect(onChange).toHaveBeenCalledWith({
    startQuery: 'mock:foo:x',
    mode: 'neighbors',
    depth: 2,
    datasource: { kind: 'Korrel8rDatasource', name: 'local' },
  });
});

test('shows the datasource picker alongside the query fields', () => {
  render(<Korrel8rGraphQueryEditor value={{ depth: 2 }} onChange={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Korrel8r Datasource' })).toBeInTheDocument();
  expect(screen.getByLabelText('Korrel8r query')).toBeInTheDocument();
});
