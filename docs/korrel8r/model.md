# Korrel8r plugins data model

This document describes the data models used by Korrel8r plugins in Perses.

## Korrel8rDatasource

The `Korrel8rDatasource` plugin provides configuration for connecting to a Korrel8r service.

### YAML Specification

```yaml
kind: "Korrel8rDatasource"
spec:
  # Direct URL to the Korrel8r REST API, including /api/v1alpha1.
  # The browser calls it directly, so it must allow CORS.
  directUrl: <url> # Optional

  # HTTP proxy configuration for accessing Korrel8r through Perses server
  proxy: <HTTP Proxy specification> # Optional

  # Per-request timeout, in whole seconds. At least 1.
  timeoutSeconds: <int> # Optional, default = 60
```

Either `directUrl` or `proxy` must be set.

### HTTP Proxy specification

See [common plugin definitions](https://perses.dev/perses/docs/plugins/common/#http-proxy-specification).

### Example

```yaml
apiVersion: v1
kind: Datasource
metadata:
  name: korrel8r
  project: observability
spec:
  default: true
  plugin:
    kind: Korrel8rDatasource
    spec:
      proxy:
        kind: HTTPProxy
        spec:
          url: "http://korrel8r.korrel8r.svc:8080/api/v1alpha1"
          allowedEndpoints:
            - endpointPattern: "/graphs/neighbors"
              method: POST
            - endpointPattern: "/graphs/goals"
              method: POST
            - endpointPattern: "/domains"
              method: GET
            - endpointPattern: "/domain/[^/]+/classes"
              method: GET
      timeoutSeconds: 120
```

## Korrel8rGraphQuery

The `Korrel8rGraphQuery` plugin is a `GraphQuery` that returns a Korrel8r correlation graph.

### YAML Specification

```yaml
kind: "Korrel8rGraphQuery"
spec:
  # Korrel8r query the graph starts from, as domain:class:selector.
  startQuery: <string> # Optional

  # How the graph is requested.
  mode: <"neighbors" | "goals"> # Optional, default = "neighbors"

  # Goal classes for the "goals" mode, as domain:class names separated by commas or newlines.
  goals: <string> # Optional

  # Number of rule steps to follow from the start query in the "neighbors" mode.
  # 0 returns only the results of the start query.
  depth: <int> # Optional, default = 2

  # Maximum number of results per query. Unset uses the server default.
  limit: <int> # Optional, minimum = 1

  # The Korrel8r datasource to use. Unset uses the default Korrel8r datasource.
  datasource: # Optional
    kind: "Korrel8rDatasource"
    name: <string>
```

No request is made, and an empty graph is returned, while the start query is not a valid `domain:class:selector` or, in the `goals` mode, while no goal is set.

### Graph data

The query returns `GraphData`. For each Korrel8r node:

| `GraphDataNode` field | Value                                                                                                 |
|-----------------------|-------------------------------------------------------------------------------------------------------|
| `id`                  | The Korrel8r class, for example `k8s:Pod.v1`                                                          |
| `label`               | The class without domain and version, for example `Pod`                                               |
| `icon`                | A Canvas icon name for the class or its domain; none if there is no match                             |
| `status`              | The most severe status of any query: `error`, `warning` or `info`; unset when the queries report none |
| `badges`              | The count, then `start` and `goal` when the class is the start or a goal                              |
| `menu`                | One entry per query, highest count first, with its count and status badges                            |
| `attributes`          | `{ query, class }` for the highest-count query (just `{ class }` without queries)                     |

Each edge joins the classes of a Korrel8r edge. It has no label; its `tooltip` is the rule names, and its `attributes` are `{ source, target, ruleNames }`.

### Example

```yaml
kind: Panel
metadata:
  name: pod-neighbors
  version: 0
spec:
  display:
    name: Related signals
  plugin:
    kind: Canvas
    spec: {}
  queries:
    - kind: GraphQuery
      spec:
        plugin:
          kind: Korrel8rGraphQuery
          spec:
            startQuery: 'k8s:Pod:{"namespace":"default"}'
            mode: neighbors
            depth: 2
```

The graph shows the signals within two rule steps of the pods of the `default` namespace.
