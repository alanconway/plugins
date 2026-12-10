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

import { Box, Chip, ListItemText, Menu, MenuItem as MuiMenuItem, Stack } from '@mui/material';
import ContentCopy from 'mdi-material-ui/ContentCopy';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { useCanvasTheme } from '../../hooks/useCanvasTheme';
import type { Badge, MenuItem } from '../../model';

// Hidden from view but read by screen readers, to announce a completed copy.
const STATUS_REGION_STYLE = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

const MENU_ITEM_STYLE = { maxWidth: 420 } as const;
// A disabled entry has pointer-events: none, which would also stop the label's title from showing.
const LABEL_STYLE = { pointerEvents: 'auto' } as const;
const COPY_ICON_STYLE = { ml: 1.5, opacity: 0.6, cursor: 'pointer' } as const;

export interface ItemMenuProps {
  items: MenuItem[];
  /** Where to open, in client coordinates. `null` keeps the menu closed. */
  anchor: { x: number; y: number } | null;
  /** The URL for an entry, as resolved by the host. */
  hrefFor: (item: MenuItem) => string | undefined;
  onClose: () => void;
}

function BadgeChips({ badges }: { badges: Badge[] }): ReactElement {
  const theme = useCanvasTheme();
  return (
    <Stack direction="row" spacing={0.5}>
      {badges.map((badge) => (
        <Chip
          key={`${badge.status ?? 'none'}:${badge.text}`}
          label={badge.text}
          size="small"
          sx={{ backgroundColor: badge.status ? theme.status[badge.status] : undefined }}
        />
      ))}
    </Stack>
  );
}

/**
 * Context menu for a graph item, listing the entries its data supplied. Left-clicking an entry
 * navigates to the URL the host resolves for it; clicking its copy icon copies its `copyText`. An
 * entry with `copyText` but no URL copies on any left click. Entries with neither are inert: an
 * entry the host does not understand must not look clickable.
 */
export function ItemMenu({ items, anchor, hrefFor, onClose }: ItemMenuProps): ReactElement | null {
  const [copied, setCopied] = useState(false);

  if (anchor === null) {
    return null;
  }

  const copy = (text: string): void => {
    // The clipboard is absent outside secure contexts; a failed copy simply announces nothing.
    void navigator.clipboard?.writeText(text).then(
      () => setCopied(true),
      () => undefined,
    );
  };

  return (
    <Menu
      open
      onClose={onClose}
      anchorReference="anchorPosition"
      anchorPosition={{ top: anchor.y, left: anchor.x }}
      // Opening is a pointer gesture, so nothing is focused until the user presses a key; that
      // keeps the menu out of the way of the mouse while staying keyboard-reachable.
      autoFocus={false}
      slotProps={{ list: { dense: true } }}
    >
      {items.map((item) => {
        const href = hrefFor(item);
        const { copyText } = item;
        return (
          <MuiMenuItem
            key={item.id}
            component={href === undefined ? 'li' : 'a'}
            href={href}
            {...(href === undefined ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
            disabled={href === undefined && copyText === undefined}
            sx={MENU_ITEM_STYLE}
            // A link is followed by the anchor itself; an entry with nothing to link to copies.
            onClick={href === undefined && copyText !== undefined ? (): void => copy(copyText) : onClose}
          >
            {/* Long labels are cut off with an ellipsis; the native title shows them in full. */}
            <ListItemText
              primary={item.label}
              sx={LABEL_STYLE}
              slotProps={{ primary: { noWrap: true, title: item.label } }}
            />
            {item.badges?.length ? <BadgeChips badges={item.badges} /> : null}
            {copyText === undefined ? null : (
              <ContentCopy
                aria-hidden
                fontSize="small"
                sx={COPY_ICON_STYLE}
                // The icon is the one place a left click copies rather than following the link.
                onClick={(event: React.MouseEvent): void => {
                  event.preventDefault();
                  event.stopPropagation();
                  copy(copyText);
                }}
              />
            )}
          </MuiMenuItem>
        );
      })}
      <Box component="output" aria-live="polite" sx={STATUS_REGION_STYLE}>
        {copied ? 'Copied' : ''}
      </Box>
    </Menu>
  );
}
