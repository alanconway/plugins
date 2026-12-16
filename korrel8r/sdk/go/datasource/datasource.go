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

package datasource

import (
	"github.com/perses/perses/go-sdk/datasource"
	datasourceSpec "github.com/perses/spec/go/datasource"
)

const PluginKind = "Korrel8rDatasource"

// Spec is the Korrel8rDatasource plugin spec: the HTTP datasource settings plus an optional request timeout.
type Spec struct {
	datasourceSpec.HTTPDatasourceSpec `json:",inline" yaml:",inline"`
	// TimeoutSeconds is the per-request timeout in whole seconds. When unset the plugin uses its default (60).
	TimeoutSeconds *int `json:"timeoutSeconds,omitempty" yaml:"timeoutSeconds,omitempty"`
}

type Option func(plugin *Builder) error

func create(options ...Option) (Builder, error) {
	builder := &Builder{
		Spec: Spec{},
	}

	for _, opt := range options {
		if err := opt(builder); err != nil {
			return *builder, err
		}
	}

	return *builder, nil
}

type Builder struct {
	Spec `json:",inline" yaml:",inline"`
}

func Korrel8r(options ...Option) datasource.Option {
	return func(builder *datasource.Builder) error {
		plugin, err := create(options...)
		if err != nil {
			return err
		}

		builder.Spec.Plugin.Kind = PluginKind
		builder.Spec.Plugin.Spec = plugin.Spec
		return nil
	}
}

func Selector(name string) (*datasource.Selector, error) {
	return datasource.NewSelector(PluginKind, name)
}
