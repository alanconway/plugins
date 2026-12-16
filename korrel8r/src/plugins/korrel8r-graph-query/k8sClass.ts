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

// Kubernetes class names from the API: Kind.version[.group]
const versionedK8sClass = /^([^.]+)\.v[0-9]+(?:(?:alpha|beta)[0-9]*)?(\..*)?$/;

/** Kind[.group] for a versioned k8s class name Kind.version[.group]. */
export function unversionedK8sClass(className: string): string | undefined {
  const m = versionedK8sClass.exec(className);
  return m ? `${m[1]}${m[2] ?? ''}` : undefined;
}

/**
 * True if the "domain:class" name refers to fullName. Korrel8r accepts
 * versionless k8s classes, Kind[.group], meaning the preferred version.
 */
export function sameClass(name: string, fullName: string): boolean {
  if (name === fullName) return true;
  const k8s = 'k8s:';
  return (
    name.startsWith(k8s) &&
    fullName.startsWith(k8s) &&
    unversionedK8sClass(fullName.slice(k8s.length)) === name.slice(k8s.length)
  );
}
