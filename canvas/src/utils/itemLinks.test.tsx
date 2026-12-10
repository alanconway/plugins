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

import type { VariableStateMap } from '@perses-dev/components';
import type { LinkableItem, LinkResolver } from '@perses-dev/plugin-system';
import { LinkResolverProvider } from '@perses-dev/plugin-system';
import type * as PluginSystemModule from '@perses-dev/plugin-system';
import { renderHook } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { useItemHref } from './itemLinks';

vi.mock('@perses-dev/plugin-system', async (importOriginal) => ({
  ...(await importOriginal<typeof PluginSystemModule>()),
  useAllVariableValues: (): VariableStateMap => ({
    host: { value: 'example.com', loading: false },
    target: { value: 'javascript:alert(document.domain)', loading: false },
  }),
}));

function hrefHook(resolveLink?: LinkResolver): ReturnType<typeof useItemHref> {
  const wrapper = ({ children }: { children: ReactNode }): ReactElement =>
    resolveLink ? (
      <LinkResolverProvider resolveLink={resolveLink}>{children}</LinkResolverProvider>
    ) : (
      <div>{children}</div>
    );
  return renderHook(() => useItemHref(), { wrapper }).result.current;
}

describe('useItemHref', () => {
  it('returns the resolver URL for a node', () => {
    const href = hrefHook((item) => `https://example.com/${item.id}`);
    expect(href('node', { id: 'n1' })).toBe('https://example.com/n1');
  });

  it('returns undefined when no resolver is mounted', () => {
    expect(hrefHook()('node', { id: 'n1' })).toBeUndefined();
  });

  it('returns undefined when the resolver declines', () => {
    expect(hrefHook(() => undefined)('node', { id: 'n1' })).toBeUndefined();
  });

  it('passes id, label, attributes and role to the resolver', () => {
    const seen: LinkableItem[] = [];
    const href = hrefHook((item) => {
      seen.push(item);
      return undefined;
    });
    href('menu-item', { id: 'm1', label: 'First', attributes: { query: 'q' } });
    expect(seen[0]).toEqual({
      id: 'm1',
      label: 'First',
      role: 'menu-item',
      attributes: { query: 'q' },
      source: { pluginKind: 'Canvas' },
    });
  });

  it.each(['javascript:alert(1)', ' JaVa\tScRiPt:alert(1)', 'data:text/html,<script>alert(1)</script>'])(
    'rejects the unsafe URL %j',
    (url) => {
      expect(hrefHook(() => url)('node', { id: 'n1' })).toBeUndefined();
    },
  );

  it('interpolates dashboard variables in the resolved URL', () => {
    expect(hrefHook(() => 'https://$host/status')('node', { id: 'n1' })).toBe('https://example.com/status');
  });

  it('rejects a URL whose scheme comes from a variable', () => {
    expect(hrefHook(() => '$target')('node', { id: 'n1' })).toBeUndefined();
  });
});
