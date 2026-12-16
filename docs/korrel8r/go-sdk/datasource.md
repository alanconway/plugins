# Korrel8r Datasource Go SDK

## Constructor

```golang
import "github.com/perses/plugins/korrel8r/sdk/go/datasource"

var options []datasource.Option
datasource.Korrel8r(options...)
```

Need a list of options. At least direct URL or proxy URL, in order to work.

## Default options

- None

## Available options

#### Direct URL

```golang
import "github.com/perses/plugins/korrel8r/sdk/go/datasource"

datasource.DirectURL("http://korrel8r.example.com:8080/api/v1alpha1")
```

Set Korrel8r plugin for the datasource with a direct URL.

#### Proxy

```golang
import "github.com/perses/plugins/korrel8r/sdk/go/datasource"

datasource.HTTPProxy("https://current-domain-name.io", httpProxyOptions...)
```

Set Korrel8r plugin for the datasource with a proxy URL. More info at [HTTP Proxy](https://perses.dev/perses/docs/dac/go/helper/http-proxy).

#### Timeout

```golang
import "github.com/perses/plugins/korrel8r/sdk/go/datasource"

datasource.WithTimeout(120)
```

Set the per-request timeout, in whole seconds. It must be at least 1. Without it, the plugin uses 60 seconds.

## Example

```golang
package main

import (
	"github.com/perses/perses/go-sdk/dashboard"

	korrel8rDs "github.com/perses/plugins/korrel8r/sdk/go/datasource"
)

func main() {
	dashboard.New("Korrel8r Dashboard",
		dashboard.AddDatasource("korrel8r", korrel8rDs.Korrel8r(
			korrel8rDs.DirectURL("http://korrel8r.example.com:8080/api/v1alpha1"),
			korrel8rDs.WithTimeout(120),
		)),
	)
}
```
