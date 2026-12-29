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
)

//go:embed all:files
var files embed.FS

// Mermaid is the program that draws the diagrams. It runs in this program, not in the browser.
func Mermaid() (string, error) {
	source, err := files.ReadFile("files/mermaid.js")
	if err != nil {
		return "", errors.New("this program was built without its files: run `pnpm --dir packages/docs assets` first")
	}
	return string(source), nil
}

// Knowledge gives the documentation of Nodaic as text, for agents.
func Knowledge() ([]site.Text, error) {
	file, err := files.Open("files/knowledge.json.gz")
	if err != nil {
		return nil, errors.New("this program was built without its files: run `pnpm --dir packages/docs assets` first")
	}
	defer file.Close()
	content, err := gzip.NewReader(file)
	if err != nil {
		return nil, err
	}
	var pages []site.Text
	return pages, json.NewDecoder(content).Decode(&pages)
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
		return nil, errors.New("this program was built without its files: run `pnpm --dir packages/docs assets` first")
	}
	return result, err
}
