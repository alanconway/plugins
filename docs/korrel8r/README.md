---
tags:
    - datasource
    - query
---

# Korrel8r plugins

The Korrel8r package provides plugins for [Korrel8r](https://github.com/korrel8r/korrel8r), an open-source correlation engine for Kubernetes observability.
Given a starting point, such as a Deployment or an alert, Korrel8r follows rules across signal types (resources, logs, metrics, alerts, traces, network flows) to find related data.
The result is a graph: each node is a signal class with its result count, and each edge is a correlation rule.

## Datasource (`Korrel8rDatasource`)

The Korrel8r datasource connects Perses to the REST API of a Korrel8r service (`/api/v1alpha1`).
It lists domains and classes and requests neighbors and goals graphs.

It supports the [proxy](https://perses.dev/perses/docs/concepts/proxy/) feature of Perses that allows to restrict the access to your data source.
When using the proxy, allow these endpoints: `POST /graphs/neighbors`, `POST /graphs/goals`, `GET /domains` and `GET /domain/[^/]+/classes`.

Requests time out after 60 seconds by default. Set `timeoutSeconds` to raise this, for example for deep neighbor searches on slow clusters.

See also technical docs related to this plugin:

- [Data model](./model.md#korrel8rdatasource)
- [Dashboard-as-Code Go lib](./go-sdk/datasource.md)

## Graph query (`Korrel8rGraphQuery`)

The Korrel8r graph query requests a correlation graph from a start query over the dashboard time range and returns it as graph data, the result type of the generic `GraphQuery` query type.
Any panel that supports graph queries can draw it; the [Canvas](../canvas/README.md) panel renders it as a node-and-edge diagram.

The query has two modes:

- **Neighbors**: follow rules outward from the start query, up to a depth.
- **Goals**: find paths from the start query to one or more goal classes.

Each Korrel8r class becomes a node, with an icon for its domain or Kubernetes kind, a result-count badge, `start` and `goal` badges, and a status flagging the most severe status reported by any of its queries.
The count badge shows the highest-count query, over the total of all the node's queries when there are several.
The node's context menu lists its queries, highest count first, with their counts and statuses.
Each Korrel8r rule between two classes becomes an edge, with the rule names as its tooltip.

The query editor edits the start query, with completion of domains and classes loaded from the datasource, the mode, the depth or goals, the result limit, and the datasource.
Dashboard variables can be used in the start query and the goals.

No request is made while the start query is not a valid `domain:class:selector` or, in the `goals` mode, while no goal is set.

The query never navigates on its own. Nodes and menu entries carry the Korrel8r query and class as `attributes`, which an application embedding Perses can turn into links with a link resolver; without one they are inert.

See also technical docs related to this plugin:

- [Data model](./model.md#korrel8rgraphquery)
- [Dashboard-as-Code Go lib](./go-sdk/query.md)
