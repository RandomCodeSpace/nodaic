package props

import (
	"slices"
	"strings"
)

type reference struct {
	path, name string
	line       int
}

// A parameter has the text of its default type, if there is one.
type parameter struct{ name, initial string }

type declaration struct {
	params []parameter
	bases  []tokens
	fields tokens
	alias  tokens
	line   int
}
type source struct {
	scanner
	types    map[string]declaration
	imports  map[string]reference
	defaults map[string]map[string]string
}

func parse(file, text string) (src *source, err error) {
	defer catch(&err)
	s := &source{
		scanner:  scanner{file: file, src: text, line: 1},
		types:    map[string]declaration{},
		imports:  map[string]reference{},
		defaults: map[string]map[string]string{},
	}
	ts := s.scan(0, 0)
	for len(ts) > 0 {
		first := ts[0]
		ts = ts[1:]
		switch first.text {
		case "import", "export":
			export := first.text == "export"
			rest := ts
			if rest.head() == "type" {
				rest = rest[1:]
			}
			if !export && rest.at(1) == "," {
				rest = rest[2:]
			}
			if !rest.group(0, '{') {
				continue
			}
			path := ""
			if rest.at(1) == "from" {
				path = s.literal(rest.at(2), first.line)
			} else if !export {
				s.fail(first.line, "Give the import a file.")
			}
			for _, part := range s.split(rest[0].inner, ",") {
				if part.head() == "type" && len(part) > 1 {
					part = part[1:]
				}
				orig, local := part.head(), part.head()
				if part.at(1) == "as" {
					local = part.at(2)
				}
				if path != "" || local != orig {
					s.imports[local] = reference{path, orig, first.line}
				}
			}
			ts = rest[1:]
		case "type", "interface":
			if !identifier(ts.head()) {
				continue
			}
			name := ts.head()
			d := declaration{line: first.line}
			if ts.at(1) == "<" {
				d.params = s.parameters(ts[1 : len(ts)-len(s.afterGeneric(ts[1:]))])
			}
			ts = s.afterGeneric(ts[1:])
			if first.text == "interface" {
				if ts.head() == "extends" {
					i := 1
					for i < len(ts) && !ts.group(i, '{') {
						if ts.at(i) == "<" {
							i = len(ts) - len(s.afterGeneric(ts[i:]))
						} else {
							i++
						}
					}
					d.bases = s.split(ts[1:i], ",")
					ts = ts[i:]
					if len(d.bases) == 0 {
						s.fail(first.line, "Give the interface a base type.")
					}
				}
				if !ts.group(0, '{') {
					s.fail(first.line, "Give the interface a body.")
				}
				d.fields = ts[0].inner
				ts = ts[1:]
			} else {
				if ts.head() != "=" {
					s.fail(first.line, "Give the type an expression after =.")
				}
				ts = ts[1:]
				i := 0
				for i < len(ts) && ts[i].text != ";" {
					if i > 0 && ts[i].line > ts[i-1].line && declarationStart(ts[i].text) {
						break
					}
					i++
				}
				if i == 0 {
					s.fail(first.line, "Give the type a value.")
				}
				d.alias = ts[:i]
				ts = ts[i:]
			}
			if _, ok := s.types[name]; ok {
				s.fail(first.line, "Use a single declaration for "+name+".")
			}
			s.types[name] = d
		case "function":
			if identifier(ts.head()) {
				s.component(ts.head(), ts[1:])
			}
		case "const", "let", "var":
			if identifier(ts.head()) && ts.at(1) == "=" {
				params := ts[2:]
				if identifier(params.head()) && params.group(1, '(') {
					params = params[1].inner
				}
				if params.head() == "function" {
					params = params[1:]
					if identifier(params.head()) {
						params = params[1:]
					}
				}
				s.component(ts.head(), params)
			}
		}
	}
	return s, nil
}

// parameters reads `<Value extends string = string>`, with its marks.
func (s *source) parameters(ts tokens) []parameter {
	var result []parameter
	for _, part := range s.split(ts[1:len(ts)-1], ",") {
		if part.head() == "const" {
			part = part[1:]
		}
		found := parameter{name: part.head()}
		if i := slices.IndexFunc(part, func(t token) bool { return t.text == "=" }); i > 0 && i+1 < len(part) {
			found.initial = s.raw(part[i+1:])
		}
		result = append(result, found)
	}
	return result
}

func declarationStart(name string) bool {
	switch name {
	case "export", "import", "type", "interface", "function", "const", "let", "var", "class":
		return true
	}
	return false
}
func identifier(name string) bool { return name != "" && word(name[0]) }
func (s *source) literal(text string, line int) string {
	if len(text) < 2 || (text[0] != '\'' && text[0] != '"') || strings.Contains(text, "\\") {
		s.fail(line, "Use a simple quoted name.")
	}
	return text[1 : len(text)-1]
}

func (s *source) component(name string, params tokens) {
	params = s.afterGeneric(params)
	if !params.group(0, '(') || !params[0].inner.group(0, '{') {
		return
	}
	values := map[string]string{}
	for _, part := range s.split(params[0].inner[0].inner, ",") {
		if !identifier(part.head()) {
			continue
		}
		i := 1
		if part.at(i) == ":" {
			i += 2
		}
		if part.at(i) == "=" {
			if i+1 >= len(part) {
				s.fail(part[0].line, "Give the parameter a default value.")
			}
			values[part.head()] = s.raw(part[i+1:])
		}
	}
	s.defaults[name] = values
}
