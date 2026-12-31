// Package examples bundles the live React examples of a site: one time for the browser, and one time to draw their
// first HTML in this program. The packages come from `node_modules` beside the configuration.
package examples

import (
	"encoding/json"
	"errors"
	"fmt"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/evanw/esbuild/pkg/api"

	"github.com/RandomCodeSpace/nodaic/cli/internal/script"
)

// Set has all examples of a site.
type Set struct {
	// Files are the scripts and the styles for the browser, with their path in the site.
	Files map[string][]byte
	// styles has the style files that a page needs for an example.
	styles map[string][]string
	server *script.Program
}

// The oldest browsers that Nodaic supports
var browsers = []api.Engine{
	{Name: api.EngineChrome, Version: "111"},
	{Name: api.EngineSafari, Version: "16.4"},
	{Name: api.EngineFirefox, Version: "128"},
}

var loaders = map[string]api.Loader{
	".woff2": api.LoaderFile, ".woff": api.LoaderFile, ".png": api.LoaderFile, ".jpg": api.LoaderFile,
	".jpeg": api.LoaderFile, ".svg": api.LoaderFile, ".webp": api.LoaderFile, ".avif": api.LoaderFile, ".gif": api.LoaderFile,
}

const limit = 10 * time.Second

// Build bundles the examples. The names are paths in the folder, such as `button/sizes.tsx`. `styles` has the style
// file of each package that has one.
func Build(root, folder string, names []string, styles map[string]string) (*Set, error) {
	names = append([]string{}, names...)
	sort.Strings(names)
	set := &Set{Files: map[string][]byte{}, styles: map[string][]string{}}
	var group sync.WaitGroup
	var errs [2]error
	group.Go(func() { errs[0] = set.browser(root, folder, names, styles) })
	group.Go(func() { errs[1] = set.first(root, folder, names) })
	group.Wait()
	return set, errors.Join(errs[:]...)
}

// entry gives esbuild a file that does not exist: it starts one example.
func entry(folder string) api.Plugin {
	return api.Plugin{Name: "example", Setup: func(b api.PluginBuild) {
		b.OnResolve(api.OnResolveOptions{Filter: `^example:`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
			return api.OnResolveResult{Path: strings.TrimPrefix(args.Path, "example:"), Namespace: "example"}, nil
		})
		b.OnLoad(api.OnLoadOptions{Filter: `.*`, Namespace: "example"}, func(args api.OnLoadArgs) (api.OnLoadResult, error) {
			source := fmt.Sprintf(`import Example from %q;
import { createElement } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
export const start = (element, identifierPrefix) => {
  const example = createElement(Example);
  if (element.hasChildNodes()) hydrateRoot(element, example, { identifierPrefix });
  else createRoot(element, { identifierPrefix }).render(example);
};`, filepath.Join(folder, filepath.FromSlash(args.Path)))
			return api.OnLoadResult{Contents: &source, Loader: api.LoaderJS, ResolveDir: folder}, nil
		})
	}}
}

func (set *Set) browser(root, folder string, names []string, styles map[string]string) error {
	points := make([]api.EntryPoint, 0, len(names)+len(styles))
	for _, name := range names {
		points = append(points, api.EntryPoint{InputPath: "example:" + name, OutputPath: strings.TrimSuffix(name, path.Ext(name))})
	}
	for name, file := range styles {
		points = append(points, api.EntryPoint{InputPath: file, OutputPath: "package/" + slug(name)})
	}
	result := api.Build(api.BuildOptions{
		AbsWorkingDir: root, EntryPointsAdvanced: points, Outdir: filepath.Join(root, "examples"), Bundle: true,
		Splitting: true, Format: api.FormatESModule, Platform: api.PlatformBrowser, Engines: browsers,
		MinifyIdentifiers: true, MinifySyntax: true, MinifyWhitespace: true, JSX: api.JSXAutomatic,
		Define:     map[string]string{"process.env.NODE_ENV": `"production"`},
		ChunkNames: "part/[hash]", AssetNames: "file/[name]-[hash]", Loader: loaders, Metafile: true,
		Plugins: []api.Plugin{entry(folder)}, LogLevel: api.LogLevelSilent, LegalComments: api.LegalCommentsNone,
	})
	if err := fault(result.Errors); err != nil {
		return err
	}
	for _, file := range result.OutputFiles {
		relative, err := filepath.Rel(root, file.Path)
		if err != nil {
			return err
		}
		set.Files[filepath.ToSlash(relative)] = file.Contents
	}
	return set.readStyles(result.Metafile, folder, names, styles)
}

// readStyles finds the packages that each example imports. A type import does not count, because it is not there
// after the build.
func (set *Set) readStyles(meta, folder string, names []string, styles map[string]string) error {
	var graph struct {
		Inputs map[string]struct {
			Imports []struct {
				Path     string `json:"path"`
				Original string `json:"original"`
			} `json:"imports"`
		} `json:"inputs"`
	}
	if err := json.Unmarshal([]byte(meta), &graph); err != nil {
		return err
	}
	for _, name := range names {
		stem := strings.TrimSuffix(name, path.Ext(name))
		var found []string
		seen, used := map[string]bool{}, map[string]bool{}
		var walk func(input string)
		walk = func(input string) {
			if seen[input] {
				return
			}
			seen[input] = true
			for _, item := range graph.Inputs[input].Imports {
				for pack := range styles {
					if item.Original == pack || strings.HasPrefix(item.Original, pack+"/") {
						used[pack] = true
					}
				}
				// Only the files of the site. What a package imports is a part of its own styles.
				if strings.HasPrefix(item.Original, ".") || strings.HasPrefix(input, "example:") {
					walk(item.Path)
				}
			}
		}
		walk("example:" + name)
		for pack := range used {
			found = append(found, "examples/package/"+slug(pack)+".css")
		}
		sort.Strings(found)
		if css := "examples/" + stem + ".css"; set.Files[css] != nil {
			found = append(found, css)
		}
		set.styles[name] = found
	}
	return nil
}

func (set *Set) first(root, folder string, names []string) error {
	var source strings.Builder
	source.WriteString("import { createElement } from 'react';\nimport { renderToString } from 'react-dom/server';\nconst all = {};\n")
	for i, name := range names {
		fmt.Fprintf(&source, "import * as example%d from %q;\nall[%q] = example%d;\n", i, filepath.Join(folder, filepath.FromSlash(name)), name, i)
	}
	source.WriteString(`globalThis.example = (name, identifierPrefix) => renderToString(createElement(all[name].default), { identifierPrefix });
globalThis.has = (name) => String(typeof all[name].default === 'function' || typeof all[name].default === 'object');`)
	empty := map[string]api.Loader{".css": api.LoaderEmpty}
	for extension := range loaders {
		empty[extension] = api.LoaderEmpty
	}
	result := api.Build(api.BuildOptions{
		AbsWorkingDir: root, Stdin: &api.StdinOptions{Contents: source.String(), ResolveDir: folder, Loader: api.LoaderTSX},
		// There is no page here. Some packages have a file for a browser that uses "document" when it loads.
		Conditions: []string{"worker", "module"},
		Bundle:     true, Format: api.FormatIIFE, Platform: api.PlatformBrowser, Target: api.ES2017, MinifySyntax: true,
		JSX: api.JSXAutomatic, Define: map[string]string{"process.env.NODE_ENV": `"production"`}, Loader: empty,
		LogLevel: api.LogLevelSilent, LegalComments: api.LegalCommentsNone,
	})
	if err := fault(result.Errors); err != nil {
		return err
	}
	server, err := script.Compile("examples.js", string(result.OutputFiles[0].Contents), limit)
	set.server = server
	return err
}

// Styles gives the style files that a page needs for an example.
func (set *Set) Styles(name string) []string { return set.styles[name] }

// HTML draws an example. It is empty if the example needs a part of a browser. Then it starts in the browser.
func (set *Set) HTML(name, prefix string) (string, error) {
	has, err := set.server.Call("has", name)
	if err != nil {
		return "", err
	}
	if has != "true" {
		return "", errors.New("export the example as the default component")
	}
	html, err := set.server.Call("example", name, prefix)
	if err != nil {
		return "", nil //nolint:nilerr // see above
	}
	return html, nil
}

func slug(name string) string {
	return strings.ReplaceAll(strings.TrimPrefix(name, "@"), "/", "-")
}

func fault(messages []api.Message) error {
	errs := make([]error, 0, len(messages))
	for _, message := range messages {
		if place := message.Location; place != nil {
			errs = append(errs, fmt.Errorf("%s:%d: %s", place.File, place.Line, message.Text))
			continue
		}
		errs = append(errs, errors.New(message.Text))
	}
	return errors.Join(errs...)
}
