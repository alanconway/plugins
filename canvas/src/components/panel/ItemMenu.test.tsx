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

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

import type { CanvasTheme } from '../../hooks/useCanvasTheme';
import type { MenuItem } from '../../model';
import { ItemMenu } from './ItemMenu';

vi.mock('../../hooks/useCanvasTheme', () => ({
  useCanvasTheme: (): CanvasTheme =>
    ({ status: { ok: '#0f0', info: '#00f', warning: '#ff0', error: '#f00' } }) as CanvasTheme,
}));

const items: MenuItem[] = [
  { id: 'a', label: 'Open first', badges: [{ text: '12', status: 'error' }] },
  { id: 'b', label: 'Copy me', copyText: 'text-to-copy' },
  { id: 'c', label: 'Nothing here' },
];

const anchor = { x: 10, y: 20 };

function renderMenu(overrides: { items?: MenuItem[]; onClose?: () => void } = {}): { onClose: () => void } {
  const onClose = overrides.onClose ?? vi.fn();
  render(<ItemMenu items={overrides.items ?? items} anchor={anchor} onClose={onClose} />);
  return { onClose };
}

function mockClipboard(writeText: () => Promise<void>): void {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
}

function copyIcon(name: RegExp): Element | null {
  return screen.getByRole('menuitem', { name }).querySelector('[data-testid="ContentCopyIcon"]');
}

describe('ItemMenu', () => {
  it('renders nothing when anchor is null', () => {
    render(<ItemMenu items={items} anchor={null} onClose={vi.fn()} />);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('renders one entry per item with its label and badges', () => {
    renderMenu();
    expect(screen.getAllByRole('menuitem')).toHaveLength(3);
    expect(screen.getByText('Open first')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
  });

  it('shows the full label as a title, for when it is truncated', () => {
    const label = 'A very long menu label that cannot fit';
    renderMenu({ items: [{ id: 'a', label }] });
    expect(screen.getByText(label).getAttribute('title')).toBe(label);
  });

  it('renders an entry with no copyText as disabled', () => {
    renderMenu();
    const entry = screen.getByRole('menuitem', { name: /Nothing here/ });
    expect(entry.getAttribute('aria-disabled')).toBe('true');
  });

  it('shows a copy icon after entries with copyText only', () => {
    renderMenu();
    expect(copyIcon(/Copy me/)).not.toBeNull();
    expect(copyIcon(/Open first/)).toBeNull();
    expect(copyIcon(/Nothing here/)).toBeNull();
  });

  it('copies copyText to the clipboard and reports success', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);
    renderMenu();
    await userEvent.click(screen.getByRole('menuitem', { name: /Copy me/ }));
    expect(writeText).toHaveBeenCalledWith('text-to-copy');
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Copied'));
  });

  it('announces nothing when the clipboard write rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    mockClipboard(writeText);
    renderMenu();
    await userEvent.click(screen.getByRole('menuitem', { name: /Copy me/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('closes on Escape', async () => {
    const { onClose } = renderMenu();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });

  it('moves between entries with arrow keys', async () => {
    renderMenu();
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement?.textContent).toContain('Open first');
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement?.textContent).toContain('Copy me');
  });
});
