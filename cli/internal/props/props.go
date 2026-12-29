// Package props reads the properties of a React component from its TypeScript source, for a table in a page.
package props

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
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
	rows = r.named(s, name, 1)
	if len(rows) == 0 {
		s.fail(max(1, s.types[name].line), "Link to an interface or an object type with properties.")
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
	s, err := parse(file, string(data))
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

func (r *reader) named(s *source, name string, line int) []Property {
	// These are the attributes of the element. They do not belong in the table.
	if name == "NativeProps" {
		return nil
	}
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
	if d.alias != nil {
		return r.expression(s, d.alias)
	}
	var rows []Property
	for _, base := range d.bases {
		rows = merge(rows, r.expression(s, base))
	}
	return merge(rows, r.fields(s, d.fields))
}

func (r *reader) expression(s *source, ts tokens) []Property {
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
			variants = append(variants, r.expression(s, part))
		}
		return union(variants)
	}
	if parts := s.split(ts, "&"); len(parts) > 1 {
		var rows []Property
		for _, part := range parts {
			rows = merge(rows, r.expression(s, part))
		}
		return rows
	}
	if len(ts) == 1 {
		if ts.group(0, '{') {
			return r.fields(s, ts[0].inner)
		}
		if ts.group(0, '(') {
			return r.expression(s, ts[0].inner)
		}
	}
	key := ts.head()
	if !identifier(key) || len(s.afterGeneric(ts[1:])) != 0 {
		s.fail(line, "Use an interface or object type.")
	}
	if len(ts) > 1 {
		switch key {
		case "Omit", "Partial", "Required", "Readonly":
			args := s.split(ts[2:len(ts)-1], ",")
			if (key == "Omit" && len(args) != 2) || (key != "Omit" && len(args) != 1) {
				s.fail(line, "Check the arguments of "+key+".")
			}
			rows := r.expression(s, args[0])
			if key == "Omit" {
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
	rows := r.named(s, key, line)
	if len(ts) == 1 || len(rows) == 0 {
		return rows
	}
	home, name := r.resolve(s, key)
	args := s.split(ts[2:len(ts)-1], ",")
	for i, param := range home.types[name].params {
		value := param.initial
		if i < len(args) {
			value = s.raw(args[i])
		}
		if value == "" || value == param.name {
			continue
		}
		word := regexp.MustCompile(`\b` + regexp.QuoteMeta(param.name) + `\b`)
		for j := range rows {
			// A default can be an earlier parameter, which has its value only now.
			rows[j].Type = clean(word.ReplaceAllLiteralString(rows[j].Type, substitute(value, home.types[name].params[:i], args, s)))
		}
	}
	return rows
}

func substitute(value string, params []parameter, args []tokens, s *source) string {
	for i, param := range params {
		if i < len(args) && value == param.name {
			return s.raw(args[i])
		}
	}
	return value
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
		} else {
			// A comment on a base type stays, because a shared union says nothing about one component.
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
			if !slices.Contains(types[n], p.Type) {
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
	}
	return rows
}

// either joins the types of one property. `true` or `false` in one part of a union is a `boolean` for the user.
func either(types []string) string {
	var result []string
	for _, text := range types {
		switch {
		case text == "true" || text == "false":
			text = "boolean"
		case len(types) > 1 && strings.Contains(text, "=>"):
			text = "(" + text + ")"
		}
		if !slices.Contains(result, text) {
			result = append(result, text)
		}
	}
	return strings.Join(result, " | ")
}

var helpers = []struct {
	name *regexp.Regexp
	text string
}{
	{regexp.MustCompile(`NoInfer<([\w.]+)>`), "$1"},
	{regexp.MustCompile(`\bName<\w+>`), "string"},
	{regexp.MustCompile(`\bTitle<\w+>`), "ReactNode"},
}

// clean removes what helps only the compiler.
func clean(text string) string {
	for _, helper := range helpers {
		text = helper.name.ReplaceAllString(text, helper.text)
	}
	return text
}

func (r *reader) typeText(s *source, ts tokens) string {
	var text []string
	if last := ts[len(ts)-1]; last.text == "|" || last.text == "&" || last.text == "=>" {
		s.fail(last.line, "Complete the property type.")
	}
	for _, part := range s.split(ts, "|") {
		value := s.raw(part)
		if len(part) == 1 && identifier(part.head()) {
			home, key := r.resolve(s, part.head())
			if home != nil {
				alias := home.types[key].alias
				if len(home.split(alias, "|")) > 1 {
					value = strings.TrimSpace(strings.TrimPrefix(home.raw(alias), "|"))
				}
			}
		}
		if value != "" && (value != "undefined" || len(text) == 0 || strings.Contains(text[len(text)-1], "=>")) {
			text = append(text, value)
		}
	}
	return clean(strings.Join(strings.Fields(strings.Join(text, " | ")), " "))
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

func (r *reader) fields(s *source, ts tokens) []Property {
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
		// `never` closes a combination. The property is in a different part of the union.
		if end == 1 && ts.head() == "never" {
			ts = ts[end:]
			continue
		}
		lines := strings.Split(first.comment, "\n")
		for j, line := range lines {
			lines[j] = strings.TrimPrefix(strings.TrimSpace(line), "*")
		}
		comment := strings.Join(strings.Fields(strings.Join(lines, " ")), " ")
		rows = append(rows, Property{Name: label, Type: r.typeText(s, ts[:end]), Required: required, Comment: comment})
		ts = ts[end:]
	}
	return rows
}
