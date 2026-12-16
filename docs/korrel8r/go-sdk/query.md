# Korrel8r Graph Query Go SDK

## Constructor

```golang
import korrel8rQuery "github.com/perses/plugins/korrel8r/sdk/go/query"

var options []korrel8rQuery.Option
korrel8rQuery.Graph(options...)
```

## Default options

- None

## Available options

#### Start query

```golang
import korrel8rQuery "github.com/perses/plugins/korrel8r/sdk/go/query"

korrel8rQuery.WithStartQuery(`k8s:Pod:{"namespace":"default"}`)
```

Set the Korrel8r query the graph starts from, as `domain:class:selector`. An error is returned if it is empty.

#### Neighbors

```golang
import korrel8rQuery "github.com/perses/plugins/korrel8r/sdk/go/query"

korrel8rQuery.WithNeighbors(2)
```

Request the neighbors of the start query, following rules up to the given depth. A depth of 0 returns only the results of the start query. An error is returned if the depth is negative.

#### Goals

```golang
import korrel8rQuery "github.com/perses/plugins/korrel8r/sdk/go/query"

korrel8rQuery.WithGoals("log:application", "metric:metric")
```

Request paths from the start query to the goal classes, given as `domain:class`. An error is returned if no goal is given or if a goal is blank.

#### Limit

```golang
import korrel8rQuery "github.com/perses/plugins/korrel8r/sdk/go/query"

korrel8rQuery.WithLimit(50)
```

Set the maximum number of results per query. It must be at least 1. Without it, the Korrel8r server default applies.

#### Datasource

```golang
import korrel8rQuery "github.com/perses/plugins/korrel8r/sdk/go/query"

korrel8rQuery.WithDatasource("korrel8r")
```

Select a Korrel8r datasource by name. Without it, the default Korrel8r datasource is used.

## Example

```golang
package main

import (
	"github.com/perses/perses/go-sdk/dashboard"
	"github.com/perses/perses/go-sdk/panel"

	korrel8rQuery "github.com/perses/plugins/korrel8r/sdk/go/query"
)

func main() {
	dashboard.New("Korrel8r Dashboard",
		dashboard.AddPanel("Related signals",
			panel.AddQuery(
				korrel8rQuery.Graph(
					korrel8rQuery.WithStartQuery(`k8s:Pod:{"namespace":"default"}`),
					korrel8rQuery.WithNeighbors(2),
				),
			),
		),
	)
}
```
