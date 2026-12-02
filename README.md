# UntitledCharts V2

## Setup

```bash
bun install
bun run dev
```

## Build

```bash
bun run build
```

## Staff resource dashboard deployment

Deploy the backend with the managed resource catalog and combined save endpoints before this
dashboard. When rolling back to a backend without those endpoints, roll back the dashboard
first. The dashboard can still show the public catalog in read-only mode during a version
mismatch.
