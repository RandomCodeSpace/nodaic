// The program of Nodaic makes a static site from Markdown, and answers the questions of coding agents. It reads the
// sites of MkDocs without a change.
package main

import (
	"flag"
	"fmt"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/RandomCodeSpace/nodaic/cli/internal/build"
	"github.com/RandomCodeSpace/nodaic/cli/internal/serve"
)

const usage = `Nodaic makes a documentation site from Markdown, and helps coding agents to use the design system.

  nodaic dev       Show the site, and load a page again when a file changes
  nodaic build     Write the site
  nodaic check     Find wrong links and other faults, and write nothing
  nodaic preview   Show the site that is written
  nodaic mcp       Answer the questions of a coding agent (MCP on the standard input and output, offline)

  -f file      The configuration. The normal one is mkdocs.yml
  -strict      A fault stops the build
  -port 8000   The port for dev and preview
`

var version = "dev"

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(args []string) error {
	flags := flag.NewFlagSet("nodaic", flag.ContinueOnError)
	flags.Usage = func() { fmt.Fprint(os.Stderr, usage) }
	file := flags.String("f", "", "")
	strict := flags.Bool("strict", false, "")
	port := flags.Int("port", 8000, "")
	command := ""
	if len(args) > 0 && args[0] != "" && args[0][0] != '-' {
		command, args = args[0], args[1:]
	}
	if err := flags.Parse(args); err != nil {
		if err == flag.ErrHelp {
			return nil
		}
		return err
	}
	options := build.Options{File: *file, Strict: *strict}
	start := time.Now()
	switch command {
	case "build", "check":
		options.Write = command == "build"
		site, err := build.Run(options)
		if site != nil {
			report(site, os.Stderr)
		}
		if err != nil {
			return err
		}
		fmt.Printf("%d pages in %.2f s\n", len(site.Pages), time.Since(start).Seconds())
		return nil
	case "dev", "preview":
		stop := make(chan os.Signal, 1)
		signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
		return serve.Run(serve.Options{Build: options, Port: *port, Dev: command == "dev"}, stop)
	case "mcp":
		return agents(options)
	case "export":
		return export(options, os.Stdout)
	case "version":
		fmt.Println(version)
		return nil
	case "", "help":
		fmt.Print(usage)
		return nil
	}
	return fmt.Errorf("there is no command %q\n\n%s", command, usage)
}
