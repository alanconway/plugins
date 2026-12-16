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

import { parseGoals } from './parseGoals';

describe('parseGoals', () => {
  it('splits on commas and newlines and trims', () => {
    expect(parseGoals('mock:bar, mock:baz\n log:application ')).toEqual(['mock:bar', 'mock:baz', 'log:application']);
  });

  it('drops empty entries', () => {
    expect(parseGoals(', ,\n\n')).toEqual([]);
    expect(parseGoals('')).toEqual([]);
    expect(parseGoals('   ')).toEqual([]);
  });
});
