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

import { TextField } from '@mui/material';
import type { ReactElement } from 'react';
import { useState } from 'react';

function format(value: number | undefined): string {
  return value === undefined ? '' : String(value);
}

/**
 * Text field for an optional whole number, shared by plugin editors. Invalid
 * or out-of-range input is flagged on the field and never silently rewritten
 * or committed; the spec keeps its previous value until the text is a valid
 * number (or blank).
 */
export function WholeNumberField(props: {
  label: string;
  value: number | undefined;
  /** Committed when the field is cleared; undefined leaves the spec unset. */
  emptyValue?: number;
  min: number;
  helperText: string;
  required?: boolean;
  onChange: (value: number | undefined) => void;
}): ReactElement {
  const { label, value, emptyValue, min, helperText, required, onChange } = props;
  // What the user typed, while it still belongs to the spec value it was
  // committed against. External spec changes (undo, other editors) make the
  // draft stale, so the field follows them; our own commits do not.
  const [draft, setDraft] = useState<{ text: string; basedOn: number | undefined } | null>(null);
  const text = draft && draft.basedOn === value ? draft.text : format(value);
  const trimmed = text.trim();
  const problem =
    trimmed !== '' && (!/^\d+$/.test(trimmed) || Number(trimmed) < min)
      ? `Enter a whole number, ${min} or more`
      : undefined;
  return (
    <TextField
      label={label}
      inputProps={{
        inputMode: 'numeric',
        // Required on the input, not the TextField: the label text stays
        // exactly as given for label-based queries and a11y names.
        ...(required ? { required: true } : {}),
      }}
      value={text}
      error={!!problem}
      helperText={problem ?? helperText}
      fullWidth
      // Leaving the field restores the committed value's display, so an
      // abandoned edit does not linger as a misleading blank.
      onBlur={() => setDraft(null)}
      onChange={(event) => {
        const next = event.target.value;
        const nextTrimmed = next.trim();
        if (nextTrimmed === '') {
          // Keep the blank while the user types a replacement; the spec keeps
          // the empty value underneath. Rewriting the default into the field
          // here would turn select-all-and-type into "2<digit>".
          setDraft({ text: '', basedOn: emptyValue });
          onChange(emptyValue);
        } else if (/^\d+$/.test(nextTrimmed)) {
          const parsed = Number(nextTrimmed);
          if (parsed >= min) {
            setDraft({ text: next, basedOn: parsed });
            onChange(parsed);
          } else {
            // Below the minimum: flag it, keep the previous spec value.
            setDraft({ text: next, basedOn: value });
          }
        } else {
          // Invalid text: flag it, keep the previous spec value.
          setDraft({ text: next, basedOn: value });
        }
      }}
    />
  );
}
