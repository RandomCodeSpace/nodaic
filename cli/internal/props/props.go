// Package props reads the properties of a React component from its TypeScript source, for a table in a page.
package props

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"

	"github.com/RandomCodeSpace/nodaic/cli/internal/input"
)

// Property is one row of the table.
type Property struct {
	Name     string
	Type     string
	Required bool
	Initial  string
	Comment  string
}

type reader struct {
	root    *os.Root
	sources map[string]*source
	active  map[reference]bool
	steps   int
}

// Read returns the rows of one table. File is relative to the component
// folder or an absolute path below it. Each call has its own source cache.
func Read(components, file, name string) (rows []Property, err error) {
	defer catch(&err)
	root, err := os.OpenRoot(components)
	if err != nil {
		return nil, fmt.Errorf("%s:1: open the component folder: %w", file, err)
	}
	defer root.Close()
	if filepath.IsAbs(file) {
		dir, err := filepath.Abs(components)
		if err != nil {
			return nil, err
		}
		file, err = filepath.Rel(dir, file)
		if err != nil {
			return nil, err
		}
	}
	r := reader{root: root, sources: map[string]*source{}, active: map[reference]bool{}}
	s := r.open(filepath.Clean(file), file, 1)
	rows = r.named(s, name, 1, nil, nil)
	// A property can be impossible beside a different one. It has no type of its own then.
	rows = slices.DeleteFunc(rows, func(row Property) bool { return row.Type == "never" })
	if len(rows) == 0 {
		s.fail(max(1, s.types[name].line), "Link to an interface or an object type with properties.")
	}
	for i := range rows {
		tidy(&rows[i])
	}
	defaults := s.defaults[strings.TrimSuffix(name, "Props")]
	for i := range rows {
		rows[i].Initial = defaults[rows[i].Name]
	}
	return rows, nil
}

func (r *reader) open(file, from string, line int) *source {
	if s := r.sources[file]; s != nil {
		return s
	}
	info, err := r.root.Stat(file)
	if err != nil || !info.Mode().IsRegular() {
		panic(parseError{fmt.Errorf("%s:%d: use a file inside the component folder: %s", from, line, file)})
	}
	data, err := r.root.ReadFile(file)
	if err != nil {
		panic(parseError{fmt.Errorf("%s:%d: read %s: %w", from, line, file, err)})
	}
	s, err := parse(file, string(input.Clean(data)))
	if err != nil {
		panic(parseError{err})
	}
	r.sources[file] = s
	return s
}

// External packages supply native HTML and React types. Their properties
// do not belong in the component table.
func (r *reader) resolve(s *source, name string) (*source, string) {
	for depth := 0; ; depth++ {
		ref, ok := s.imports[name]
		if !ok {
			return s, name
		}
		if depth == 32 {
			s.fail(ref.line, "Check for a type import cycle.")
		}
		if ref.path != "" {
			if !strings.HasPrefix(ref.path, ".") {
				return nil, ""
			}
			file := filepath.Join(filepath.Dir(s.file), ref.path)
			s = r.open(file, s.file, ref.line)
		}
		name = ref.name
	}
}

// scope has the types that the names in the brackets of a generic type have here.
type scope struct {
	given map[string]string
	other map[string]string
}

var name = regexp.MustCompile(`'[^']*'|"[^"]*"|[\w$]+`)

// fill puts these types into a text. A type that nobody gave is only for a name that stands alone: `Keys<Columns>`
// says more than the same with a long type in it.
func (e *scope) fill(text string) string {
	if e == nil {
		return text
	}
	if other, ok := e.other[text]; ok {
		return other
	}
	if given, ok := e.given[text]; ok {
		return given
	}
	return name.ReplaceAllStringFunc(text, func(word string) string {
		given, ok := e.given[word]
		if !ok {
			return word
		}
		if strings.Contains(given, " | ") {
			return "(" + given + ")"
		}
		return given
	})
}

func (r *reader) scope(s, from *source, params []parameter, args []tokens, outer *scope) *scope {
	if len(params) == 0 {
		return nil
	}
	e := &scope{given: map[string]string{}, other: map[string]string{}}
	for i, param := range params {
		if i < len(args) {
			e.given[param.name] = r.typeText(from, args[i], outer)
		} else if given, ok := e.given[param.other.head()]; ok && len(param.other) == 1 {
			// `Change = Value`: the type is the one of an earlier name.
			e.given[param.name] = given
		} else if param.other != nil {
			e.other[param.name] = e.fill(s.raw(param.other))
		}
	}
	return e
}

func (r *reader) named(s *source, name string, line int, args []tokens, outer *scope) []Property {
	from := s
	s, name = r.resolve(s, name)
	if s == nil {
		return nil
	}
	d, ok := s.types[name]
	if !ok {
		from.fail(line, "Declare or import the object type "+name+".")
	}
	key := reference{path: s.file, name: name}
	if r.active[key] {
		s.fail(d.line, "Remove the type cycle at "+name+".")
	}
	r.active[key] = true
	defer delete(r.active, key)
	e := r.scope(s, from, d.params, args, outer)
	if d.alias != nil {
		return r.expression(s, d.alias, e)
	}
	var rows []Property
	for _, base := range d.bases {
		rows = merge(rows, r.expression(s, base, e))
	}
	return merge(rows, r.fields(s, d.fields, e))
}

func (r *reader) expression(s *source, ts tokens, e *scope) []Property {
	r.steps++
	if r.steps > 4096 || len(r.active) > 64 {
		s.fail(1, "Simplify the type expression.")
	}
	if len(ts) == 0 {
		s.fail(1, "Give the property table an object type.")
	}
	line := ts[0].line
	if ts.head() == "|" || ts.head() == "&" {
		ts = ts[1:]
	}
	if len(ts) == 0 || ts.at(len(ts)-1) == "|" || ts.at(len(ts)-1) == "&" {
		s.fail(line, "Complete the type expression.")
	}
	if parts := s.split(ts, "|"); len(parts) > 1 {
		var variants [][]Property
		for _, part := range parts {
			variants = append(variants, r.expression(s, part, e))
		}
		return union(variants)
	}
	if parts := s.split(ts, "&"); len(parts) > 1 {
		var rows []Property
		for _, part := range parts {
			rows = merge(rows, r.expression(s, part, e))
		}
		return rows
	}
	if len(ts) == 1 {
		if ts.group(0, '{') {
			return r.fields(s, ts[0].inner, e)
		}
		if ts.group(0, '(') {
			return r.expression(s, ts[0].inner, e)
		}
	}
	// A condition gives the attributes of an HTML element, and they are not in the table.
	if ts.at(1) == "extends" {
		return nil
	}
	key := ts.head()
	if !identifier(key) || len(s.afterGeneric(ts[1:])) != 0 {
		s.fail(line, "Use an interface or object type.")
	}
	var args []tokens
	if len(ts) > 1 {
		args = s.split(ts[2:len(ts)-1], ",")
		switch key {
		case "Omit", "Partial", "Required", "Readonly":
			if (key == "Omit" && len(args) != 2) || (key != "Omit" && len(args) != 1) {
				s.fail(line, "Check the arguments of "+key+".")
			}
			rows := r.expression(s, args[0], e)
			// The attributes of an HTML element have no rows, so there is nothing to omit.
			if key == "Omit" && len(rows) > 0 {
				for _, part := range s.split(args[1], "|") {
					if len(part) != 1 {
						s.fail(line, "List the quoted keys to omit.")
					}
					label := s.literal(part.head(), line)
					rows = slices.DeleteFunc(rows, func(row Property) bool { return label == row.Name })
				}
			}
			if key == "Partial" || key == "Required" {
				for i := range rows {
					rows[i].Required = key == "Required"
				}
			}
			return rows
		}
	}
	return r.named(s, key, line, args, e)
}

// Later fields override earlier ones without changing the order.
func merge(rows, fields []Property) []Property {
	if len(rows) == 0 {
		return fields
	}
	for _, field := range fields {
		i := slices.IndexFunc(rows, func(p Property) bool { return p.Name == field.Name })
		if i < 0 {
			rows = append(rows, field)
		} else if field.Type != "never" {
			// A shared type has no comment about one component, so the comment of the component stays.
			if field.Comment == "" {
				field.Comment = rows[i].Comment
			}
			rows[i] = field
		}
	}
	return rows
}

func union(parts [][]Property) []Property {
	var rows []Property
	indexes := map[string]int{}
	types := make([][]string, 0)
	for i, part := range parts {
		for _, p := range part {
			n, found := indexes[p.Name]
			if !found {
				n = len(rows)
				indexes[p.Name] = n
				rows = append(rows, Property{Name: p.Name, Required: i == 0})
				types = append(types, nil)
			}
			row := &rows[n]
			row.Required = row.Required && p.Required
			if row.Comment == "" {
				row.Comment = p.Comment
			}
			if p.Type != "never" && !slices.Contains(types[n], p.Type) {
				types[n] = append(types[n], p.Type)
			}
		}
		for j, row := range rows {
			if !slices.ContainsFunc(part, func(p Property) bool { return p.Name == row.Name }) {
				rows[j].Required = false
			}
		}
	}
	for i := range rows {
		rows[i].Type = either(types[i])
		if rows[i].Type == "" {
			rows[i].Type = "never"
		}
	}
	return rows
}

// tidy gives the type that a reader needs. `@shown` in the comment is for a type that says more to TypeScript than to a
// person, for example the ids of the nodes in the edges of a graph.
func tidy(row *Property) {
	if before, shown, ok := strings.Cut(row.Comment, "@shown "); ok {
		row.Comment, row.Type = strings.TrimSpace(before), strings.TrimSpace(shown)
		return
	}
	var parts []string
	all := splitText(row.Type)
	for _, part := range all {
		// The table says already that a property is not necessary.
		if part == "undefined" && !row.Required || part == "false" && slices.Contains(all, "boolean") || slices.Contains(parts, part) {
			continue
		}
		parts = append(parts, part)
	}
	if len(parts) == 0 {
		return
	}
	// A function alone needs no brackets.
	if only := parts[0]; len(parts) == 1 && strings.HasPrefix(only, "((") && strings.HasSuffix(only, ")") {
		parts[0] = only[1 : len(only)-1]
	}
	row.Type = strings.Join(parts, " | ")
}

// splitText splits a union, but not a union in brackets. After an arrow, all is the result of the function.
func splitText(text string) []string {
	var parts []string
	depth, start := 0, 0
	for i := 0; i < len(text); i++ {
		switch c := text[i]; c {
		case '\'', '"', '`':
			if end := strings.IndexByte(text[i+1:], c); end >= 0 {
				i += end + 1
			}
		case '(', '[', '{', '<':
			depth++
		case ')', ']', '}':
			depth--
		case '>':
			if i > 0 && text[i-1] == '=' {
				if depth == 0 {
					i = len(text)
				}
			} else {
				depth--
			}
		case '|':
			if depth == 0 {
				parts = append(parts, strings.TrimSpace(text[start:i]))
				start = i + 1
			}
		}
	}
	return append(parts, strings.TrimSpace(text[start:]))
}

var member = regexp.MustCompile(`\b(\w+)\['(\w+)'\]`)

// memberType gives `string` for `GraphNode['id']`.
func (r *reader) memberType(s *source, found string) string {
	parts := member.FindStringSubmatch(found)
	home, key := r.resolve(s, parts[1])
	if home == nil {
		return found
	}
	if _, ok := home.types[key]; !ok || r.active[reference{path: home.file, name: key}] {
		return found
	}
	for _, row := range r.named(home, key, 1, nil, nil) {
		if row.Name == parts[2] && len(splitText(row.Type)) == 1 {
			return row.Type
		}
	}
	return found
}

// either joins the types of one property. `true` or `false` in one part of a union is a `boolean` for the user.
func either(types []string) string {
	var result []string
	for _, text := range types {
		switch {
		case text == "true" || text == "false":
			text = "boolean"
		case len(types) > 1 && strings.Contains(text, "=>") && !strings.HasPrefix(text, "(("):
			text = "(" + text + ")"
		}
		if !slices.Contains(result, text) {
			result = append(result, text)
		}
	}
	return strings.Join(result, " | ")
}

// `Name` and `Title` of `closed-types.ts` do not accept an empty text.
var nameType, titleType = regexp.MustCompile(`\bName<[^<>]+>`), regexp.MustCompile(`\bTitle<[^<>]+>`)

// These say something to TypeScript only. `Exclude` takes away the empty values, and the property is required then.
var onlyChecks = regexp.MustCompile(`(?:NoInfer<((?:\w+)(?:\['\w+'\])?)>|Exclude<(\w+), (?:(?:boolean|null|undefined)(?: \| )?)+>)`)

func (r *reader) typeText(s *source, ts tokens, e *scope) string {
	var text []string
	if last := ts[len(ts)-1]; last.text == "|" || last.text == "&" || last.text == "=>" {
		s.fail(last.line, "Complete the property type.")
	}
	for _, part := range s.split(ts, "|") {
		value := e.fill(s.raw(part))
		// `undefined` says the same as an optional property. In the result of a function it is news.
		if value == "never" || value == "undefined" && !(len(text) > 0 && strings.Contains(text[len(text)-1], "=>")) {
			continue
		}
		if len(part) > 1 && identifier(part.head()) && part.at(1) == "<" && len(s.afterGeneric(part[1:])) == 0 {
			// A name for a function says nothing to the reader of the table.
			home, key := r.resolve(s, part.head())
			if home != nil {
				d := home.types[key]
				if d.alias.group(0, '(') && d.alias.at(1) == "=>" {
					in := r.scope(home, s, d.params, s.split(part[2:len(part)-1], ","), e)
					value = "(" + in.fill(home.raw(d.alias)) + ")"
				}
			}
		}
		if len(part) == 1 && identifier(part.head()) && value == part.head() {
			home, key := r.resolve(s, part.head())
			if home != nil {
				alias := home.types[key].alias
				if len(home.split(alias, "|")) > 1 {
					value = strings.TrimSpace(strings.TrimPrefix(home.raw(alias), "|"))
				}
			}
		}
		if value != "" {
			text = append(text, value)
		}
	}
	if len(text) == 0 {
		return "never"
	}
	for i := range text {
		text[i] = member.ReplaceAllStringFunc(text[i], func(found string) string { return r.memberType(s, found) })
	}
	result := onlyChecks.ReplaceAllString(strings.Join(strings.Fields(strings.Join(text, " | ")), " "), "$1$2")
	return titleType.ReplaceAllString(nameType.ReplaceAllString(result, "string"), "ReactNode")
}

// Field declarations can end at a semicolon, a comma or the next name
// on a new line. A comma in a type argument stays inside that argument.
func (s *source) fieldEnd(ts tokens) int {
	for i := 0; i < len(ts); i++ {
		switch ts[i].text {
		case ";", ",":
			return i
		case "<":
			i = len(ts) - len(s.afterGeneric(ts[i:])) - 1
		case ":":
			s.fail(ts[i].line, "Separate properties with a comma or a semicolon.")
		default:
			if i > 0 && ts[i].line > ts[i-1].line && (ts.at(i+1) == ":" || ts.at(i+1) == "?" && ts.at(i+2) == ":" || ts.at(i) == "readonly" && identifier(ts.at(i+1))) {
				return i
			}
		}
	}
	return len(ts)
}

func (r *reader) fields(s *source, ts tokens, e *scope) []Property {
	var rows []Property
	seen := map[string]bool{}
	for len(ts) > 0 {
		first := ts[0]
		if first.text == ";" || first.text == "," {
			ts = ts[1:]
			continue
		}
		if first.text == "readonly" && ts.at(1) != ":" && ts.at(1) != "?" {
			ts = ts[1:]
		}
		label := ts.head()
		if !identifier(label) {
			label = s.literal(label, first.line)
		}
		if seen[label] {
			s.fail(first.line, "Declare "+label+" only once.")
		}
		seen[label] = true
		i := 1
		required := ts.at(i) != "?"
		if !required {
			i++
		}
		if ts.at(i) != ":" || i+1 >= len(ts) {
			s.fail(first.line, "Give "+label+" a type after the colon.")
		}
		ts = ts[i+1:]
		end := s.fieldEnd(ts)
		if end == 0 {
			s.fail(first.line, "Give "+label+" a property type.")
		}
		lines := strings.Split(first.comment, "\n")
		for j, line := range lines {
			lines[j] = strings.TrimPrefix(strings.TrimSpace(line), "*")
		}
		comment := strings.Join(strings.Fields(strings.Join(lines, " ")), " ")
		rows = append(rows, Property{Name: label, Type: r.typeText(s, ts[:end], e), Required: required, Comment: comment})
		ts = ts[end:]
	}
	return rows
}
