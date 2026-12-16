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

import { Autocomplete, TextField } from '@mui/material';
import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';

import { classOptionProps } from './classOptionProps';
import type { QueryMetadata } from './queryCompletion';
import { completeQuery, filterClasses, inSelector } from './queryCompletion';

export interface Korrel8rQueryInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  metadata: QueryMetadata;
  error?: boolean;
  helperText?: string;
}

/**
 * One text field; completion offers domain:class names while the cursor is
 * before the selector, and replaces only the domain:class part.
 */
export function Korrel8rQueryInput({
  label,
  value,
  onChange,
  metadata,
  error,
  helperText,
}: Korrel8rQueryInputProps): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const nextCursor = useRef<number | null>(null);
  const [cursor, setCursor] = useState(value.length);
  const [focused, setFocused] = useState(false);
  const [showOptions, setShowOptions] = useState(true);
  const position = Math.min(cursor, value.length);
  const token = value.slice(0, position);
  const classProps = classOptionProps(metadata);
  const open =
    focused && showOptions && classProps.options.length > 0 && !inSelector(value, position) && !/[\s$]/.test(token);

  // MUI's select event resets its internal input; restore the cursor after the
  // parent has applied the completed query. Keep focus in the one query field.
  useLayoutEffect(() => {
    if (nextCursor.current !== null && value.length >= nextCursor.current) {
      input.current?.focus();
      input.current?.setSelectionRange(nextCursor.current, nextCursor.current);
      nextCursor.current = null;
    }
  }, [value]);

  return (
    <Autocomplete
      freeSolo
      fullWidth
      open={open}
      onOpen={() => setShowOptions(true)}
      onClose={(_event, reason) => {
        if (reason === 'escape') setShowOptions(false);
      }}
      value={null}
      inputValue={value}
      {...classProps}
      filterOptions={(items) => filterClasses(items, token, metadata)}
      onInputChange={(event, next, reason) => {
        if (reason !== 'input' && reason !== 'clear') return;
        const pos =
          reason === 'clear' ? 0 : ((event?.target as HTMLInputElement | null)?.selectionStart ?? next.length);
        setCursor(pos);
        setShowOptions(true);
        onChange(next);
      }}
      onChange={(_event, choice, reason) => {
        if (reason !== 'selectOption' || !choice) return;
        const result = completeQuery(value, input.current?.selectionStart ?? position, choice);
        nextCursor.current = result.cursor;
        setCursor(result.cursor);
        setShowOptions(true);
        onChange(result.query);
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          placeholder='domain:class:selector, e.g. k8s:Pod:{"namespace":"default"}'
          error={error}
          helperText={helperText}
          inputRef={input}
          onFocus={() => {
            setFocused(true);
            setShowOptions(true);
            setCursor(input.current?.selectionStart ?? value.length);
          }}
          onBlur={() => setFocused(false)}
          onClick={() => setCursor(input.current?.selectionStart ?? value.length)}
          onKeyUp={() => setCursor(input.current?.selectionStart ?? value.length)}
        />
      )}
    />
  );
}
