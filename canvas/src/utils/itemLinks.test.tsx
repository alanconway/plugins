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
  it('uses the resolver URL when it resolves', () => {
    const href = hrefHook(() => 'https://example.com/resolved');
    expect(href('node', {}, 'https://example.com/authored')).toBe('https://example.com/resolved');
  });

  it('falls back to the authored url when the resolver declines', () => {
    const href = hrefHook(() => undefined);
    expect(href('node', {}, 'https://example.com/authored')).toBe('https://example.com/authored');
  });

  it('falls back to the authored url when no provider is mounted', () => {
    const href = hrefHook();
    expect(href('node', {}, 'https://example.com/authored')).toBe('https://example.com/authored');
  });

  it('returns undefined when neither the resolver nor the authored url resolves', () => {
    const href = hrefHook(() => undefined);
    expect(href('node', {}, undefined)).toBeUndefined();
  });

  it('passes label, attributes, role and source to the resolver, with no id key', () => {
    const seen: LinkableItem[] = [];
    const href = hrefHook((item) => {
      seen.push(item);
      return undefined;
    });
    href('menu-item', { label: 'First', attributes: { query: 'q' } }, undefined);
    expect(seen[0]).toEqual({
      label: 'First',
      attributes: { query: 'q' },
      role: 'menu-item',
      source: { pluginKind: 'Canvas' },
    });
    expect(seen[0]).not.toHaveProperty('id');
  });

  it.each(['javascript:alert(1)', ' JaVa\tScRiPt:alert(1)', 'data:text/html,<script>alert(1)</script>'])(
    'rejects the unsafe resolved URL %j',
    (url) => {
      expect(hrefHook(() => url)('node', {}, undefined)).toBeUndefined();
    },
  );

  it.each(['javascript:alert(1)', ' JaVa\tScRiPt:alert(1)', 'data:text/html,<script>alert(1)</script>'])(
    'rejects the unsafe authored URL %j when the resolver declines',
    (url) => {
      expect(hrefHook(() => undefined)('node', {}, url)).toBeUndefined();
    },
  );

  it('interpolates dashboard variables in the resolved URL', () => {
    expect(hrefHook(() => 'https://$host/status')('node', {}, undefined)).toBe('https://example.com/status');
  });

  it('interpolates dashboard variables in the authored URL', () => {
    expect(hrefHook(() => undefined)('node', {}, 'https://$host/status')).toBe('https://example.com/status');
  });

  it('rejects a resolved URL whose scheme comes from a variable', () => {
    expect(hrefHook(() => '$target')('node', {}, undefined)).toBeUndefined();
  });
});
