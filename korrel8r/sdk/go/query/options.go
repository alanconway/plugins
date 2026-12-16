// Copyright The Perses Authors
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

package query

import (
	"fmt"
	"strings"

	"github.com/perses/plugins/korrel8r/sdk/go/datasource"
)

// WithStartQuery sets the Korrel8r query the graph starts from, e.g. k8s:Pod:{"namespace":"default"}.
func WithStartQuery(query string) Option {
	return func(builder *Builder) error {
		if query == "" {
			return fmt.Errorf("start query must not be empty")
		}
		builder.StartQuery = query
		return nil
	}
}

// WithNeighbors requests the neighborhood of the start query, following rules up to depth steps.
// A depth of 0 returns only the start query results.
func WithNeighbors(depth int) Option {
	return func(builder *Builder) error {
		if depth < 0 {
			return fmt.Errorf("depth must not be negative, got %d", depth)
		}
		builder.Mode = NeighborsMode
		builder.Depth = &depth
		return nil
	}
}

// WithGoals requests paths from the start query to the goal classes, e.g. "log:application".
func WithGoals(goals ...string) Option {
	return func(builder *Builder) error {
		if len(goals) == 0 {
			return fmt.Errorf("at least one goal class is required")
		}
		for _, goal := range goals {
			if strings.TrimSpace(goal) == "" {
				return fmt.Errorf("goal classes must not be empty")
			}
		}
		builder.Mode = GoalsMode
		builder.Goals = strings.Join(goals, ", ")
		return nil
	}
}

// WithLimit sets the maximum number of results per query. It must be at least 1.
func WithLimit(limit int) Option {
	return func(builder *Builder) error {
		if limit < 1 {
			return fmt.Errorf("limit must be at least 1, got %d", limit)
		}
		builder.Limit = &limit
		return nil
	}
}

// WithDatasource selects a Korrel8r datasource by name. By default the default Korrel8r datasource is used.
func WithDatasource(name string) Option {
	return func(builder *Builder) error {
		sel, err := datasource.Selector(name)
		if err != nil {
			return err
		}
		builder.Datasource = sel
		return nil
	}
}
