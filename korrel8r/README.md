# Korrel8r Plugin

This plugin provides a Korrel8r datasource and a Korrel8r graph query, to explore related resources and
observability signals with [Korrel8r](https://korrel8r.github.io/korrel8r/) in a Perses dashboard. The query returns a
`GraphData` result that the Canvas panel draws as a graph.

### How to install

This plugin requires react and react-dom 18 or 19.

Install peer dependencies:

```bash
npm install react@18 react-dom@18 # or react@19 react-dom@19
```

Install the plugin:

```bash
npm install @perses-dev/korrel8r-plugin
```

## Development

### Setup

Install dependencies:

```bash
npm install
```

### Get Started

Start the dev server:

```bash
npm run dev
```

Build the plugin for distribution:

```bash
npm run build
```
