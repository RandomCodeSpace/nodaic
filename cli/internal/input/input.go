// Package input reads the files that a person writes: Markdown, YAML, code and styles.
package input

import (
	"bytes"
	"os"
)

var mark = []byte("\xef\xbb\xbf")

// Read gives the text of a file. An editor or Git on Windows can put a mark at the start and end each line with two
// letters. The rest of the program knows only lines that end with \n.
func Read(file string) ([]byte, error) {
	source, err := os.ReadFile(file)
	return Clean(source), err
}

// Clean takes away the mark at the start, and gives each line the same end.
func Clean(source []byte) []byte {
	return bytes.ReplaceAll(bytes.TrimPrefix(source, mark), []byte("\r\n"), []byte("\n"))
}
