// Package assets has the files that each site needs: the styles, the fonts and the scripts. `pnpm --dir packages/docs
// assets` makes them from the packages of Nodaic. They are not in the repository.
package assets

import (
	"compress/gzip"
	"embed"
	"encoding/json"
	"errors"
	"io/fs"
	"strings"

	"github.com/RandomCodeSpace/nodaic/cli/internal/site"
	"github.com/RandomCodeSpace/nodaic/cli/internal/system"
)

//go:embed all:files
var files embed.FS

var errMissing = errors.New("this program was built without its files: run `pnpm run cli`")

// Script is a program that runs in this program and not in the browser: `mermaid.js` draws the diagrams, and `code.js`
// reads the code of an agent.
func Script(name string) (string, error) {
	source, err := files.ReadFile("files/" + name)
	if err != nil {
		return "", errMissing
	}
	return string(source), nil
}

// Knowledge is what the program knows about Nodaic, for agents.
type Knowledge struct {
	Pages  []site.Text
	System system.System
}

// ReadKnowledge gives the pages and the parts of the design system.
func ReadKnowledge() (*Knowledge, error) {
	file, err := files.Open("files/knowledge.json.gz")
	if err != nil {
		return nil, errMissing
	}
	defer file.Close()
	content, err := gzip.NewReader(file)
	if err != nil {
		return nil, err
	}
	var k Knowledge
	return &k, json.NewDecoder(content).Decode(&k)
}

// Site gives the files for the folder `assets` of a site.
func Site() (map[string][]byte, error) {
	result := map[string][]byte{}
	err := fs.WalkDir(files, "files/site", func(name string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() {
			return err
		}
		content, err := files.ReadFile(name)
		result["assets/"+strings.TrimPrefix(name, "files/site/")] = content
		return err
	})
	if errors.Is(err, fs.ErrNotExist) {
		return nil, errMissing
	}
	return result, err
}
