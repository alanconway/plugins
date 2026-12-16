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

import { nodeIcon } from './nodeIcon';

describe('nodeIcon', () => {
  it.each([
    ['trace:Span', 'ChartGantt'],
    ['metric:some_metric', 'ChartLine'],
    ['alert:Alert', 'Bell'],
    ['log:application', 'FileDocumentOutline'],
    ['netflow:Flow', 'NetworkOutline'],
    ['k8s:Node', 'Harddisk'],
    ['k8s:Namespace', 'FolderOutline'],
    ['k8s:Pod', 'CubeOutline'],
    ['k8s:Secret', 'FileLockOutline'],
    ['k8s:CronJob.v1.batch', 'History'],
    ['k8s:ReplicaSet.apps', 'ContentDuplicate'],
    ['k8s:ReplicaSet.v1.apps', 'ContentDuplicate'], // versioned class, versionless match
    ['k8s:Deployment.apps', 'Server'],
    ['k8s:Deployment.v1.apps', 'Server'],
    ['k8s:DaemonSet.apps', 'Server'],
    ['k8s:DaemonSet.v1.apps', 'Server'],
    ['k8s:StatefulSet.v1.apps', 'Server'],
    ['k8s:SomeUnknownKind', 'Kubernetes'], // domain fallback
    ['k8s:Event', 'FormatListChecks'],
    ['k8s:Endpoints.v1', 'DotsHexagon'],
    ['k8s:EndpointSlice.v1.discovery.k8s.io', 'HexagonMultipleOutline'],
    ['k8s:Service.v1', 'Hub'],
    ['k8s:ConfigMap.v1', 'Tune'],
    ['k8s:Job.v1.batch', 'Briefcase'],
    ['k8s:NetworkPolicy.v1.networking.k8s.io', 'SecurityNetwork'],
    ['k8s:CustomResourceDefinition.v1.apiextensions.k8s.io', 'Cog'],
    ['k8s:ClusterRole.v1.rbac.authorization.k8s.io', 'Security'],
    ['k8s:ClusterRoleBinding.v1.rbac.authorization.k8s.io', 'Lock'],
    ['k8s:Role.v1.rbac.authorization.k8s.io', 'Security'],
    ['k8s:RoleBinding.v1.rbac.authorization.k8s.io', 'Lock'],
    ['k8s:VirtualMachine.v1.kubevirt.io', 'Monitor'],
    ['k8s:VirtualMachineInstance.v1.kubevirt.io', 'Monitor'],
    ['k8s:PersistentVolume.v1', 'RecordCircleOutline'],
    ['k8s:PersistentVolumeClaim.v1', 'CircleOutline'],
    ['k8s:Route.v1.route.openshift.io', 'ShuffleVariant'],
    ['k8s:Gateway.v1.gateway.networking.k8s.io', 'ShuffleVariant'],
    ['k8s:Ingress.v1.networking.k8s.io', 'ShuffleVariant'],
    ['notadomain:Thing', undefined],
    ['nodomain', undefined],
  ])('maps %s to %s', (classId, expected) => {
    expect(nodeIcon(classId)).toBe(expected);
  });
});
