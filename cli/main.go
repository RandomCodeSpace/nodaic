// Nodaic Docs makes a static site from Markdown. It reads the sites of MkDocs without a change.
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

const usage = `Nodaic Docs makes a static site from Markdown.

  nodaic-docs dev       Show the site, and load a page again when a file changes
  nodaic-docs build     Write the site
  nodaic-docs check     Find wrong links and other faults, and write nothing
  nodaic-docs preview   Show the site that is written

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
	flags := flag.NewFlagSet("nodaic-docs", flag.ContinueOnError)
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
	case "version":
		fmt.Println(version)
		return nil
	case "", "help":
		fmt.Print(usage)
		return nil
	}
	return fmt.Errorf("there is no command %q\n\n%s", command, usage)
}
