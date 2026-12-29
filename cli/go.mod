module github.com/RandomCodeSpace/nodaic/cli

go 1.26.12

// pnpm makes junctions on Windows, and esbuild must see them as links.
godebug winsymlink=0

require (
	github.com/alecthomas/chroma/v2 v2.27.0
	github.com/dop251/goja v0.0.0-20261229123615-bc4beeab621b
	github.com/evanw/esbuild v0.28.2
	github.com/goccy/go-yaml v1.19.2
	github.com/modelcontextprotocol/go-sdk v1.9.1
	github.com/yuin/goldmark v1.8.8
	github.com/yuin/goldmark-emoji v1.0.6
	golang.org/x/net v0.65.0
	golang.org/x/text v0.45.0
)

require (
	github.com/dlclark/regexp2/v2 v2.19.0 // indirect
	github.com/go-sourcemap/sourcemap v2.1.3+incompatible // indirect
	github.com/google/jsonschema-go v0.4.3 // indirect
	github.com/google/pprof v0.0.0-20230207041349-798e818bf904 // indirect
	github.com/segmentio/asm v1.1.3 // indirect
	github.com/segmentio/encoding v0.5.4 // indirect
	github.com/yosida95/uritemplate/v3 v3.0.2 // indirect
	golang.org/x/oauth2 v0.35.0 // indirect
	golang.org/x/sync v0.25.0 // indirect
	golang.org/x/sys v0.51.0 // indirect
	golang.org/x/time v0.15.0 // indirect
)
