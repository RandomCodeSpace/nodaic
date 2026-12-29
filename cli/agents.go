package main

import (
	"compress/gzip"
	"context"
	"encoding/json"
	"io"
	"os"
	"os/signal"
	"syscall"

	"github.com/RandomCodeSpace/nodaic/cli/internal/assets"
	"github.com/RandomCodeSpace/nodaic/cli/internal/build"
	"github.com/RandomCodeSpace/nodaic/cli/internal/mcp"
	"github.com/RandomCodeSpace/nodaic/cli/internal/site"
	"github.com/RandomCodeSpace/nodaic/cli/internal/system"
)

// agents runs the MCP server.
func agents(options build.Options) error {
	known, err := assets.ReadKnowledge()
	if err != nil {
		return err
	}
	settings := mcp.Options{
		Version: version, Nodaic: known.Pages, System: &known.System, Diagram: build.Diagram, ReadCode: build.ReadCode,
	}
	if _, err := build.Config(options); err == nil || options.File != "" {
		settings.Site = present(options)
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	return mcp.Run(ctx, settings)
}

// present gives the site as it is now. It reads the files only if one of them changed.
func present(options build.Options) func() ([]site.Text, []site.Fault, error) {
	var last build.Mark
	var texts []site.Text
	var faults []site.Fault
	return func() ([]site.Text, []site.Fault, error) {
		c, err := build.Config(options)
		if err != nil {
			return nil, nil, err
		}
		now := build.State(build.Places(c))
		if texts != nil && now == last {
			return texts, faults, nil
		}
		s, err := build.Run(options)
		if s == nil {
			return nil, nil, err
		}
		texts, faults, last = s.Texts(), s.Faults, now
		return texts, faults, nil
	}
}

// export writes what an agent can ask about Nodaic. Only the build of this program uses it, with the site of Nodaic.
func export(options build.Options, out io.Writer) error {
	s, err := build.Run(options)
	if err != nil {
		if s != nil {
			report(s, os.Stderr)
		}
		return err
	}
	pages := s.Texts()
	parts, err := system.Read(s.Config.Nodaic.Components, pages)
	if err != nil {
		return err
	}
	packed := gzip.NewWriter(out)
	if err := json.NewEncoder(packed).Encode(assets.Knowledge{Pages: pages, System: *parts}); err != nil {
		return err
	}
	return packed.Close()
}
