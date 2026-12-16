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

import { unversionedK8sClass } from './k8sClass';

// Names are keys of the Canvas panel's icon registry. A class with no entry gets no icon and
// Canvas draws a plain labelled box.
const domainIcons: Record<string, string> = {
  alert: 'Bell',
  k8s: 'Kubernetes',
  log: 'FileDocumentOutline',
  metric: 'ChartLine',
  netflow: 'NetworkOutline',
  trace: 'ChartGantt',
};

// Keys are versionless k8s classes, Kind[.group]: the icon survives new API versions without
// touching this list. The exact class name is tried first.
const classIcons: Record<string, string> = {
  'k8s:ConfigMap': 'Tune',
  'k8s:CustomResourceDefinition.apiextensions.k8s.io': 'Cog',
  'k8s:CronJob.batch': 'History',
  'k8s:Event': 'FormatListChecks',
  'k8s:Deployment.apps': 'Server',
  'k8s:DaemonSet.apps': 'Server',
  'k8s:Endpoints': 'DotsHexagon',
  'k8s:EndpointSlice.discovery.k8s.io': 'HexagonMultipleOutline',
  'k8s:StatefulSet.apps': 'Server',
  'k8s:Namespace': 'FolderOutline',
  'k8s:Node': 'Harddisk',
  'k8s:Secret': 'FileLockOutline',
  'k8s:Service': 'Hub',
  'k8s:ReplicaSet.apps': 'ContentDuplicate',
  'k8s:PersistentVolume': 'RecordCircleOutline',
  'k8s:PersistentVolumeClaim': 'CircleOutline',
  'k8s:VirtualMachine.kubevirt.io': 'Monitor',
  'k8s:VirtualMachineInstance.kubevirt.io': 'Monitor',
  'k8s:Pod': 'CubeOutline',
  'k8s:Route.route.openshift.io': 'ShuffleVariant',
  'k8s:Gateway.gateway.networking.k8s.io': 'ShuffleVariant',
  'k8s:Ingress.networking.k8s.io': 'ShuffleVariant',
  'k8s:NetworkPolicy.networking.k8s.io': 'SecurityNetwork',
  'k8s:ClusterRole.rbac.authorization.k8s.io': 'Security',
  'k8s:ClusterRoleBinding.rbac.authorization.k8s.io': 'Lock',
  'k8s:Role.rbac.authorization.k8s.io': 'Security',
  'k8s:RoleBinding.rbac.authorization.k8s.io': 'Lock',
  'k8s:Job.batch': 'Briefcase',
};

/** k8s:Kind[.group] without the version, for version-insensitive lookup. */
function versionlessK8s(id: string): string | undefined {
  if (!id.startsWith('k8s:')) return undefined;
  const unversioned = unversionedK8sClass(id.slice('k8s:'.length));
  return unversioned ? `k8s:${unversioned}` : undefined;
}

/** The Canvas icon name for the exact class, its versionless form, or its domain; otherwise none. */
export function nodeIcon(classId: string): string | undefined {
  const versionless = versionlessK8s(classId);
  return (
    classIcons[classId] ??
    (versionless !== undefined ? classIcons[versionless] : undefined) ??
    domainIcons[classId.split(':')[0]!]
  );
}
