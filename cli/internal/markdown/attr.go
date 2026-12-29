package markdown

import (
	"bytes"
	"strings"
)

// attributes are from `{#id .class key=value}` or from a raw tag.
type attributes struct {
	id      string
	classes []string
	pairs   []pair
	// raw is true if the attributes are from raw HTML.
	raw bool
}

type pair struct{ name, value string }

// scanAttributes reads the text after `{`. It gives the place where it must stop: at `}`, or at a text that is
// not an attribute.
func scanAttributes(text []byte) (*attributes, int) {
	a := &attributes{}
	i := 0
	for i < len(text) {
		if text[i] == ' ' {
			i++
			continue
		}
		start := i
		for i < len(text) && text[i] != ' ' && text[i] != '=' && text[i] != '}' && text[i] != '\n' {
			i++
		}
		if i == start {
			break
		}
		name := string(text[start:i])
		if i+1 >= len(text) || text[i] != '=' {
			switch name[0] {
			case '.':
				a.classes = append(a.classes, name[1:])
			case '#':
				a.id = name[1:]
			default:
				a.pairs = append(a.pairs, pair{name, name})
			}
			continue
		}
		value := ""
		quote := text[i+1]
		if close := -1; quote == '"' || quote == '\'' {
			if close = bytes.IndexByte(text[i+2:], quote); close >= 0 {
				value = string(text[i+2 : i+2+close])
				i += close + 3
				a.set(name, value)
				continue
			}
		}
		end := i + 1
		for end < len(text) && text[end] != ' ' && text[end] != '=' && text[end] != '}' && text[end] != '\n' {
			end++
		}
		if end == i+1 {
			break
		}
		a.set(name, string(text[i+1:end]))
		i = end
	}
	return a, i
}

func (a *attributes) set(name, value string) {
	switch name {
	case "class":
		a.classes = strings.Fields(value)
	case "id":
		a.id = value
	default:
		a.pairs = append(a.pairs, pair{name, value})
	}
}

func (a *attributes) merge(b *attributes) *attributes {
	if a == nil {
		return b
	}
	if b.id != "" {
		a.id = b.id
	}
	a.classes = append(a.classes, b.classes...)
	a.pairs = append(a.pairs, b.pairs...)
	return a
}

// listStart gives the place after `{`, `:` and spaces, or -1 if this is no list of attributes.
func listStart(text []byte) int {
	if len(text) < 3 || text[0] != '{' {
		return -1
	}
	i := 1
	if text[i] == ':' {
		i++
	}
	for i < len(text) && text[i] == ' ' {
		i++
	}
	if i >= len(text) || text[i] == ':' || text[i] == '}' || text[i] == '\n' {
		return -1
	}
	return i
}

// endAttributes reads a list at the end of a text. It gives the length of the text before the list.
func endAttributes(text []byte) (*attributes, int) {
	end := len(bytes.TrimRight(text, " "))
	if end == 0 || text[end-1] != '}' {
		return nil, 0
	}
	// The first `{` counts, as in Python-Markdown.
	for from := 0; from < end; {
		i := bytes.IndexByte(text[from:end], '{')
		if i < 0 {
			return nil, 0
		}
		i += from
		if start := listStart(text[i:end]); start >= 0 && (i == 0 || text[i-1] == ' ') {
			a, stop := scanAttributes(text[i+start : end])
			if i+start+stop != end-1 {
				return nil, 0
			}
			return a, len(bytes.TrimRight(text[:i], " "))
		}
		from = i + 1
	}
	return nil, 0
}
