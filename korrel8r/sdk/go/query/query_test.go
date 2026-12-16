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
	"encoding/json"
	"testing"

	"github.com/perses/perses/go-sdk/query"
)

func spec(t *testing.T, options ...Option) string {
	t.Helper()
	q, err := query.New(Graph(options...))
	if err != nil {
		t.Fatalf("query creation failed: %v", err)
	}
	if q.Spec.Plugin.Kind != PluginKind {
		t.Errorf("unexpected plugin kind: %s", q.Spec.Plugin.Kind)
	}
	bytes, err := json.Marshal(q.Spec.Plugin.Spec)
	if err != nil {
		t.Fatalf("marshal failed: %v", err)
	}
	return string(bytes)
}

func TestGraphWithoutOptions(t *testing.T) {
	if got := spec(t); got != `{}` {
		t.Errorf("unexpected spec: %s", got)
	}
}

func TestGraphNeighbors(t *testing.T) {
	got := spec(t, WithStartQuery(`k8s:Pod:{"namespace":"default"}`), WithNeighbors(0), WithLimit(50), WithDatasource("local"))
	want := `{"datasource":{"kind":"Korrel8rDatasource","name":"local"},"startQuery":"k8s:Pod:{\"namespace\":\"default\"}","mode":"neighbors","depth":0,"limit":50}`
	if got != want {
		t.Errorf("unexpected spec:\ngot  %s\nwant %s", got, want)
	}
}

func TestGraphGoals(t *testing.T) {
	got := spec(t, WithStartQuery("mock:foo:x"), WithGoals("mock:bar", "mock:baz"))
	want := `{"startQuery":"mock:foo:x","mode":"goals","goals":"mock:bar, mock:baz"}`
	if got != want {
		t.Errorf("unexpected spec:\ngot  %s\nwant %s", got, want)
	}
}

func TestGraphInvalidOptions(t *testing.T) {
	invalid := map[string]Option{
		"empty start query": WithStartQuery(""),
		"negative depth":    WithNeighbors(-1),
		"no goals":          WithGoals(),
		"blank goal":        WithGoals("mock:bar", " "),
		"zero limit":        WithLimit(0),
	}
	for name, option := range invalid {
		if _, err := query.New(Graph(option)); err == nil {
			t.Errorf("%s: expected an error", name)
		}
	}
}
