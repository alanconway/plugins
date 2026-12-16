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
	"encoding/json"
	"testing"

	"github.com/perses/perses/go-sdk/datasource"
)

func marshal(t *testing.T, value any) string {
	t.Helper()
	bytes, err := json.Marshal(value)
	if err != nil {
		t.Fatalf("marshal failed: %v", err)
	}
	return string(bytes)
}

func TestKorrel8rDirectURL(t *testing.T) {
	builder, err := datasource.New("korrel8r", Korrel8r(DirectURL("http://korrel8r:8080/api/v1alpha1")))
	if err != nil {
		t.Fatalf("datasource creation failed: %v", err)
	}
	if builder.Spec.Plugin.Kind != PluginKind {
		t.Errorf("unexpected plugin kind: %s", builder.Spec.Plugin.Kind)
	}
	want := `{"directUrl":"http://korrel8r:8080/api/v1alpha1"}`
	if got := marshal(t, builder.Spec.Plugin.Spec); got != want {
		t.Errorf("unexpected spec:\ngot  %s\nwant %s", got, want)
	}
}

func TestKorrel8rProxyAndTimeout(t *testing.T) {
	builder, err := datasource.New("korrel8r", Korrel8r(
		HTTPProxy("http://korrel8r:8080/api/v1alpha1"),
		WithTimeout(120),
	))
	if err != nil {
		t.Fatalf("datasource creation failed: %v", err)
	}
	got := marshal(t, builder.Spec.Plugin.Spec)
	var spec map[string]any
	if err := json.Unmarshal([]byte(got), &spec); err != nil {
		t.Fatalf("invalid JSON %s: %v", got, err)
	}
	if spec["timeoutSeconds"] != float64(120) {
		t.Errorf("timeoutSeconds not set in %s", got)
	}
	if _, ok := spec["proxy"]; !ok {
		t.Errorf("proxy not set in %s", got)
	}
}

func TestKorrel8rInvalidTimeout(t *testing.T) {
	for _, seconds := range []int{0, -1} {
		if _, err := datasource.New("korrel8r", Korrel8r(DirectURL("http://korrel8r"), WithTimeout(seconds))); err == nil {
			t.Errorf("expected an error for timeout %d", seconds)
		}
	}
}

func TestSelector(t *testing.T) {
	selector, err := Selector("korrel8r")
	if err != nil {
		t.Fatalf("selector creation failed: %v", err)
	}
	if selector.Static == nil || selector.Static.Kind != PluginKind || selector.Static.Name != "korrel8r" {
		t.Errorf("unexpected selector: %+v", selector)
	}
}
