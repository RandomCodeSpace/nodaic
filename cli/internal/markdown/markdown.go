// Package markdown reads Markdown as MkDocs does, and writes HTML with the parts of Nodaic.
package markdown

// Issue is a fault in a file, with the line from 1.
type Issue struct {
	Line    int
	Message string
}

// Heading is an entry of the contents of a page.
type Heading struct {
	ID    string
	Title string
	Level int
}

// Hooks are the parts of a page that need more than the text of the file. A hook can be nil. An error becomes an issue with the line of the part.
type Hooks struct {
	// Code gives the HTML of a code block. Marked lines count from 1.
	Code func(block CodeBlock) (string, error)
	// Diagram gives the HTML of a Mermaid text.
	Diagram func(text string) (string, error)
	// Link gives the address for the page. The destination is as in the file. `image` is true for a picture.
	Link func(destination string, image bool) (string, error)
	// Block gives the HTML for a link that is alone in a paragraph, for example a live example. If it is not such a
	// link, it returns false.
	Block func(destination, title string) (html string, ok bool, err error)
	// Include gives the text of a file for a snippet.
	Include func(path string) (string, error)
}

// CodeBlock is a block of code with the options of its first line.
type CodeBlock struct {
	Language string
	Title    string
	Text     string
	// Numbers is the number of the first line, or 0 for no numbers.
	Numbers int
	Marked  []int
}

// Options are the settings from `mkdocs.yml` that change how a file is read.
type Options struct {
	// Extensions has the names from `markdown_extensions`, and their options.
	Extensions map[string]map[string]any
}

// Page is the result for one file.
type Page struct {
	// Meta is the front matter.
	Meta map[string]any
	// Title is from the front matter, or from the first heading.
	Title string
	// HasTitle is true if the text itself starts with a heading of level 1.
	HasTitle bool
	// Headings has all headings, also the title, because a link can go to each id.
	Headings []Heading
	HTML     string
	// Text has the words of the page, for the search.
	Text   string
	Issues []Issue
}
