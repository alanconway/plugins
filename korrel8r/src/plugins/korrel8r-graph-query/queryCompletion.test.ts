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

import {
  classOptions,
  completeQuery,
  domainOf,
  filterClasses,
  goalProblem,
  inSelector,
  isKnownClass,
  queryClass,
  queryProblem,
} from './queryCompletion';

const metadata = {
  domains: [{ name: 'k8s', description: 'Kubernetes' }, { name: 'log' }],
  classesByDomain: new Map([
    ['k8s', ['Pod.v1', 'Deployment.v1.apps', 'Widget.v1alpha2.example.io', 'Gadget.v1beta1.example.io']],
    ['log', ['application.v1']],
  ]),
};

test('domainOf returns the whole name when there is no colon', () => {
  expect(domainOf('k8s:Pod')).toBe('k8s');
  expect(domainOf('alerts')).toBe('alerts');
  expect(domainOf('')).toBe('');
});

test('queryClass splits at the second colon', () => {
  expect(queryClass('k8s:Pod:{"name":"a:b"}')).toBe('k8s:Pod');
  expect(queryClass('k8s:Pod')).toBe('k8s:Pod');
  expect(queryClass('k8s')).toBe('k8s');
});

test('finds the selector without splitting selector colons', () => {
  const query = 'k8s:Pod:{"name":"a:b"}';
  expect(inSelector(query, 2)).toBe(false);
  expect(inSelector(query, 7)).toBe(false);
  expect(inSelector(query, 8)).toBe(true);
  expect(inSelector('k8s:Pod', 7)).toBe(false);
});

test('completing domain:class preserves the selector', () => {
  expect(completeQuery('k', 1, 'k8s:Pod.v1')).toEqual({
    query: 'k8s:Pod.v1:',
    cursor: 11,
  });
  expect(completeQuery('k8s:Po', 6, 'k8s:Pod.v1')).toEqual({
    query: 'k8s:Pod.v1:',
    cursor: 11,
  });
  expect(completeQuery('log:application:{"a":"b:c"}', 2, 'k8s:Pod')).toEqual({
    query: 'k8s:Pod:{"a":"b:c"}',
    cursor: 8,
  });
});

test('completion never changes a selector', () => {
  const query = 'k8s:Pod:a:b';
  expect(completeQuery(query, query.length, 'k8s:Pod')).toEqual({
    query,
    cursor: query.length,
  });
});

test('accepts versionless Kubernetes names when a versioned class exists', () => {
  for (const className of ['Pod', 'Deployment.apps', 'Widget.example.io', 'Gadget.example.io']) {
    expect(queryProblem(`k8s:${className}:x`, metadata)).toBeUndefined();
  }
  expect(queryProblem('k8s:Pod.v1:x', metadata)).toBeUndefined();
  // The group is not optional when the versioned class has one.
  expect(queryProblem('k8s:Deployment:x', metadata)).toBe('"Deployment" is not a k8s class');
  expect(queryProblem('k8s:Widget:x', metadata)).toBe('"Widget" is not a k8s class');
  expect(queryProblem('k8s:Pod.v2:x', metadata)).toBe('"Pod.v2" is not a k8s class');
  expect(queryProblem('k8s:Deployments.apps:x', metadata)).toBe('"Deployments.apps" is not a k8s class');
  expect(queryProblem('k8s:Deployment.other:x', metadata)).toBe('"Deployment.other" is not a k8s class');
});

test('explains unknown domains and classes without blocking variables', () => {
  expect(queryProblem('nope:Pod:x', metadata)).toBe('Unknown domain "nope"');
  expect(queryProblem('k8s:Nope:x', metadata)).toBe('"Nope" is not a k8s class');
  expect(queryProblem('$domain:Pod:x', metadata)).toBeUndefined();
  expect(queryProblem('k8s:$class:x', metadata)).toBeUndefined();
  expect(queryProblem('log:application:x', metadata)).toBe('"application" is not a log class');
  expect(queryProblem('nope:Pod:x', { classesByDomain: new Map() })).toBeUndefined();
});

test('knows versionless k8s classes when a versioned class exists', () => {
  expect(isKnownClass('k8s', 'Pod', metadata)).toBe(true);
  expect(isKnownClass('k8s', 'Deployment.apps', metadata)).toBe(true);
  expect(isKnownClass('k8s', 'Pod.v1', metadata)).toBe(true);
  expect(isKnownClass('k8s', 'Deployment', metadata)).toBe(false);
  expect(isKnownClass('log', 'application', metadata)).toBe(false);
  expect(isKnownClass('k8s', '$kind', metadata)).toBe(true);
});

test('checks goals like start query classes', () => {
  expect(goalProblem('k8s:Pod', metadata)).toBeUndefined();
  expect(goalProblem('k8s:Pod.v1', metadata)).toBeUndefined();
  expect(goalProblem('log:$goal', metadata)).toBeUndefined();
  expect(goalProblem('k8s:Deployment', metadata)).toBe('"Deployment" is not a k8s class');
  expect(goalProblem('nope:x', metadata)).toBe('Unknown domain "nope"');
  expect(goalProblem('k8s', metadata)).toBe('"k8s" is not domain:class');
  expect(goalProblem('k8s:Pod:x', metadata)).toBe('"k8s:Pod:x" is not domain:class');
});

test('lists all classes as domain:class in domain order', () => {
  expect(classOptions(metadata)).toEqual([
    'k8s:Pod.v1',
    'k8s:Deployment.v1.apps',
    'k8s:Widget.v1alpha2.example.io',
    'k8s:Gadget.v1beta1.example.io',
    'log:application.v1',
  ]);
});

test('filters by substring and domain description', () => {
  const names = classOptions(metadata);
  expect(filterClasses(names, 'Kube', metadata)).toHaveLength(4);
  expect(filterClasses(names, 'k8s:dep', metadata)).toEqual(['k8s:Deployment.v1.apps']);
  expect(filterClasses(names, 'applic', metadata)).toEqual(['log:application.v1']);
  // An exact match shows all alternatives.
  expect(filterClasses(names, 'k8s:Pod.v1', metadata)).toHaveLength(5);
});
