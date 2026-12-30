// Package build puts the parts together: the configuration, the pages, the diagrams and the files of the site.
package build

import (
	"errors"
	"fmt"
	"maps"
	"os"
	"sync"
	"time"

	"github.com/RandomCodeSpace/nodaic/cli/internal/assets"
	"github.com/RandomCodeSpace/nodaic/cli/internal/config"
	"github.com/RandomCodeSpace/nodaic/cli/internal/examples"
	"github.com/RandomCodeSpace/nodaic/cli/internal/highlight"
	"github.com/RandomCodeSpace/nodaic/cli/internal/props"
	"github.com/RandomCodeSpace/nodaic/cli/internal/script"
	"github.com/RandomCodeSpace/nodaic/cli/internal/site"
)

// Options are the settings of a command.
type Options struct {
	// File is the configuration. Empty means `mkdocs.yml` or `mkdocs.yaml`.
	File   string
	Strict bool
	// Write is false if the program only checks the site.
	Write bool
}

// Run reads the site, and writes it if the options say so. The site is not nil if the program could read it.
func Run(options Options) (*site.Site, error) {
	c, err := Config(options)
	if err != nil {
		return nil, err
	}
	defer site.UseMemory()()
	files, err := assets.Site()
	if err != nil {
		return nil, err
	}
	s, err := site.Load(c, parts(c, files))
	if err != nil {
		return nil, err
	}
	if len(s.Faults) > 0 && (c.Strict || !options.Write) {
		return s, fmt.Errorf("%d faults", len(s.Faults))
	}
	if !options.Write {
		return s, nil
	}
	return s, s.Write(files)
}

// Diagram gives an error if a Mermaid text is wrong.
func Diagram(text string) error {
	program, err := mermaid()
	if err == nil {
		_, err = program.Call("mermaid", text)
	}
	return err
}

// Config finds and reads the configuration.
func Config(options Options) (*config.Config, error) {
	file := options.File
	if file == "" {
		for _, name := range []string{"mkdocs.yml", "mkdocs.yaml"} {
			if _, err := os.Stat(name); err == nil {
				file = name
				break
			}
		}
	}
	if file == "" {
		return nil, errors.New("add mkdocs.yml, or give the configuration with -f")
	}
	c, err := config.Load(file)
	if err != nil {
		return nil, err
	}
	c.Strict = c.Strict || options.Strict
	return c, nil
}

// A diagram that needs more time than this is not a diagram that a person can read.
const limit = 10 * time.Second

func load(name string) func() (*script.Program, error) {
	return sync.OnceValues(func() (*script.Program, error) {
		source, err := assets.Script(name)
		if err != nil {
			return nil, err
		}
		return script.Compile(name, source, limit)
	})
}

var mermaid, code = load("mermaid.js"), load("code.js")

// ReadCode gives the imports and the elements of code with JSX, for `system.Check`.
func ReadCode(text string) (string, error) {
	program, err := code()
	if err != nil {
		return "", err
	}
	return program.Call("read", text)
}

// parts gives the pieces that need more than Markdown. The files of the examples go to the files of the site. The same
// diagram is drawn one time.
func parts(c *config.Config, files map[string][]byte) site.Parts {
	type drawing struct {
		once sync.Once
		html string
		err  error
	}
	var drawings sync.Map
	return site.Parts{
		Code:  highlight.Block,
		Props: props.Tables(c.Nodaic.Components),
		Diagram: func(text string) (string, error) {
			value, _ := drawings.LoadOrStore(text, &drawing{})
			d := value.(*drawing)
			d.once.Do(func() {
				program, err := mermaid()
				if err != nil {
					d.err = err
					return
				}
				d.html, d.err = program.Call("mermaid", text)
			})
			return d.html, d.err
		},
		Examples: func(names []string) (site.Examples, error) {
			set, err := examples.Build(c.Root, c.Nodaic.Examples, names, c.Nodaic.Styles)
			if err != nil {
				return nil, err
			}
			maps.Copy(files, set.Files)
			return set, nil
		},
	}
}
