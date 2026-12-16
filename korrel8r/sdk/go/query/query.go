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

package query

import (
	"github.com/perses/perses/go-sdk/datasource"
	"github.com/perses/perses/go-sdk/query"
	"github.com/perses/spec/go/plugin"
)

const PluginKind = "Korrel8rGraphQuery"

// Mode selects how the correlation graph is requested.
type Mode string

const (
	// NeighborsMode follows rules outward from the start query up to a depth.
	NeighborsMode Mode = "neighbors"
	// GoalsMode searches for paths from the start query to goal classes.
	GoalsMode Mode = "goals"
)

// PluginSpec is the Korrel8rGraphQuery plugin spec.
type PluginSpec struct {
	Datasource *datasource.Selector `json:"datasource,omitempty" yaml:"datasource,omitempty"`
	StartQuery string               `json:"startQuery,omitempty" yaml:"startQuery,omitempty"`
	Mode       Mode                 `json:"mode,omitempty" yaml:"mode,omitempty"`
	Goals      string               `json:"goals,omitempty" yaml:"goals,omitempty"`
	Depth      *int                 `json:"depth,omitempty" yaml:"depth,omitempty"`
	Limit      *int                 `json:"limit,omitempty" yaml:"limit,omitempty"`
}

type Option func(plugin *Builder) error

type Builder struct {
	PluginSpec `json:",inline" yaml:",inline"`
}

func create(options ...Option) (Builder, error) {
	builder := &Builder{
		PluginSpec: PluginSpec{},
	}

	for _, opt := range options {
		if err := opt(builder); err != nil {
			return *builder, err
		}
	}

	return *builder, nil
}

// Graph creates a Korrel8r graph query.
func Graph(options ...Option) query.Option {
	plg, err := create(options...)
	return query.Option{
		Kind: plugin.KindGraphQuery,
		Plugin: plugin.Plugin{
			Kind: PluginKind,
			Spec: plg,
		},
		Error: err,
	}
}
