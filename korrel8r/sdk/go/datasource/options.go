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
	"fmt"

	"github.com/perses/perses/go-sdk/http"
)

// DirectURL sets the Korrel8r REST API URL, reached directly from the browser.
func DirectURL(url string) Option {
	return func(builder *Builder) error {
		builder.DirectURL = url
		return nil
	}
}

// HTTPProxy sets the Korrel8r REST API URL, reached through the Perses HTTP proxy.
func HTTPProxy(url string, options ...http.Option) Option {
	return func(builder *Builder) error {
		p, err := http.New(url, options...)
		if err != nil {
			return err
		}
		builder.Proxy = &p.Proxy
		return nil
	}
}

// WithTimeout sets the per-request timeout. It must be at least one second.
func WithTimeout(seconds int) Option {
	return func(builder *Builder) error {
		if seconds < 1 {
			return fmt.Errorf("timeout must be at least 1 second, got %d", seconds)
		}
		builder.TimeoutSeconds = &seconds
		return nil
	}
}
