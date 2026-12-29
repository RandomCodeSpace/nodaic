// Package config reads `mkdocs.yml`. A site for MkDocs works without a change. The settings that only Nodaic has
// are in `extra.nodaic`.
package config

import (
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sort"
	"strings"

	"github.com/RandomCodeSpace/nodaic/cli/internal/input"
	"github.com/goccy/go-yaml"
	"github.com/goccy/go-yaml/ast"
	"github.com/goccy/go-yaml/parser"
	"github.com/goccy/go-yaml/token"
)

// Config has the settings of a site. All paths are absolute.
type Config struct {
	// Root is the folder of the configuration file.
	Root        string
	File        string
	Name        string
	URL         *url.URL
	Description string
	Copyright   string
	Language    string
	Docs        string
	Out         string
	Repo        string
	// Edit is the address of the folder with the Markdown files, for a link to the source.
	Edit string
	// Folders is false for `page.html` instead of `page/index.html`.
	Folders    bool
	Strict     bool
	Nav        []Entry
	Extensions map[string]map[string]any
	Plugins    map[string]map[string]any
	Logo       string
	Favicon    string
	// Annotate is the feature `content.code.annotate` of the theme.
	Annotate bool
	// Exclude has the patterns of `exclude_docs`.
	Exclude []string
	Nodaic  Nodaic
	// Notes says which settings have no effect.
	Notes []string
}

// Nodaic has the settings that MkDocs does not know.
type Nodaic struct {
	// Look is `paper` or `transit`.
	Look string
	// Scheme is `light`, `dark` or `system`.
	Scheme string
	// Examples is the folder with live React examples, or empty.
	Examples string
	// Components is the folder with the sources for the property tables, or empty.
	Components string
	// Styles has the style file of each package that an example can import.
	Styles map[string]string
	// Images are the servers that pictures can come from, for example `img.shields.io`. The content policy permits no
	// other one.
	Images []string
}

// Entry is one line of `nav`: a page, a link to a different site, or a group.
type Entry struct {
	Title string
	// Path is a file in the docs folder, or an address.
	Path string
	// Items is not nil for a group.
	Items []Entry
}

// Base is the path of the site on its server, without the slash at the end.
func (c *Config) Base() string { return strings.TrimSuffix(c.URL.Path, "/") }

// Load reads the file, and the file that it inherits from.
func Load(file string) (*Config, error) {
	file, err := filepath.Abs(file)
	if err != nil {
		return nil, err
	}
	values, err := read(file, 0)
	if err != nil {
		return nil, err
	}
	return build(file, values)
}

func read(file string, depth int) (map[string]any, error) {
	if depth > 10 {
		return nil, fmt.Errorf("%s: too many files inherit from each other", file)
	}
	source, err := input.Read(file)
	if err != nil {
		return nil, err
	}
	// Only Python knows these tags. The parser would take the next line as the value of a tag that has none.
	source = pythonName.ReplaceAll(source, []byte("python"))
	source = pythonObject.ReplaceAll(source, nil)
	tree, err := parser.ParseBytes(source, 0)
	if err != nil {
		return nil, fmt.Errorf("%s: %w", filepath.Base(file), err)
	}
	values := map[string]any{}
	for _, doc := range tree.Docs {
		if doc.Body == nil {
			continue
		}
		ast.Walk(variables{}, doc)
		if err := yaml.NodeToValue(doc.Body, &values, yaml.UseOrderedMap()); err != nil {
			return nil, fmt.Errorf("%s: %w", filepath.Base(file), err)
		}
	}
	values = simple(values).(map[string]any)
	parent, ok := values["INHERIT"].(string)
	if !ok {
		return values, nil
	}
	delete(values, "INHERIT")
	above, err := read(filepath.Join(filepath.Dir(file), parent), depth+1)
	if err != nil {
		return nil, err
	}
	return merge(above, values), nil
}

var (
	pythonName   = regexp.MustCompile(`!!python/name:[^\s,}\]]*(?: +(?:''|""))?`)
	pythonObject = regexp.MustCompile(`!!python/[^\s,}\]]*`)
)

// variables replaces `!ENV NAME` with the value of the variable.
type variables struct{}

func (variables) Visit(node ast.Node) ast.Visitor {
	replace := func(value ast.Node) ast.Node {
		if tag, ok := value.(*ast.TagNode); ok && tag.Start.Value == "!ENV" {
			return environment(tag)
		}
		return value
	}
	switch node := node.(type) {
	case *ast.MappingValueNode:
		node.Value = replace(node.Value)
	case *ast.SequenceNode:
		for i, value := range node.Values {
			node.Values[i] = replace(value)
		}
	}
	return variables{}
}

func text(tag *ast.TagNode, value string) ast.Node {
	return ast.String(token.New(value, value, tag.Start.Position))
}

func environment(tag *ast.TagNode) ast.Node {
	names := []string{}
	switch value := tag.Value.(type) {
	case *ast.SequenceNode:
		for _, item := range value.Values {
			names = append(names, strings.Trim(item.String(), `"' `))
		}
	case nil:
	default:
		names = append(names, strings.Trim(value.String(), `"' `))
	}
	for i, name := range names {
		if found, ok := os.LookupEnv(name); ok {
			return text(tag, found)
		}
		// The last one of a list is the value without a variable.
		if i == len(names)-1 && i > 0 {
			return text(tag, name)
		}
	}
	return text(tag, "")
}

// pair keeps the order of a map with one line, as in `nav`.
type pair struct {
	key   string
	value any
}

// simple makes normal maps of ordered ones. A list of maps with one key becomes a list of pairs.
func simple(value any) any {
	switch value := value.(type) {
	case map[string]any:
		for key, item := range value {
			value[key] = simple(item)
		}
		return value
	case yaml.MapSlice:
		if len(value) == 1 {
			return pair{fmt.Sprint(value[0].Key), simple(value[0].Value)}
		}
		result := map[string]any{}
		for _, item := range value {
			result[fmt.Sprint(item.Key)] = simple(item.Value)
		}
		return result
	case []any:
		for i, item := range value {
			value[i] = simple(item)
		}
		return value
	}
	return value
}

func asMap(value any) map[string]any {
	switch value := value.(type) {
	case map[string]any:
		return value
	case pair:
		return map[string]any{value.key: value.value}
	}
	return map[string]any{}
}

// whole makes maps of all pairs. Only `nav` needs a pair, for its order.
func whole(value any) any {
	switch value := value.(type) {
	case pair:
		return map[string]any{value.key: whole(value.value)}
	case map[string]any:
		for key, item := range value {
			value[key] = whole(item)
		}
	case []any:
		for i, item := range value {
			value[i] = whole(item)
		}
	}
	return value
}

func merge(below, above map[string]any) map[string]any {
	for key, value := range above {
		old, isMap := below[key]
		_, list := value.([]any)
		if isMap && !list && len(asMap(old)) > 0 && len(asMap(value)) > 0 {
			below[key] = merge(asMap(old), asMap(value))
			continue
		}
		below[key] = value
	}
	return below
}

func build(file string, values map[string]any) (*Config, error) {
	c := &Config{Root: filepath.Dir(file), File: file, Folders: true, Language: "en"}
	var faults []error
	fail := func(format string, args ...any) { faults = append(faults, fmt.Errorf(format, args...)) }
	word := func(from map[string]any, key, other string) string {
		switch value := from[key].(type) {
		case nil:
			return other
		case string:
			return value
		case bool, int, int64, uint64, float64:
			return fmt.Sprint(value)
		default:
			fail("%s must be a text", key)
			return other
		}
	}
	flag := func(key string, other bool) bool {
		value, ok := values[key]
		if !ok || value == nil {
			return other
		}
		on, ok := value.(bool)
		if !ok {
			fail("%s must be true or false", key)
		}
		return on
	}
	path := func(value string) string {
		if value == "" || filepath.IsAbs(value) {
			return value
		}
		return filepath.Join(c.Root, filepath.FromSlash(value))
	}

	if c.Name = word(values, "site_name", ""); c.Name == "" {
		fail("add site_name")
	}
	c.Description = word(values, "site_description", "")
	c.Copyright = word(values, "copyright", "")
	c.Docs = path(word(values, "docs_dir", "docs"))
	c.Out = path(word(values, "site_dir", "site"))
	c.Folders = flag("use_directory_urls", true)
	c.Strict = flag("strict", false)
	address, err := url.Parse(word(values, "site_url", ""))
	if err != nil {
		fail("site_url is not an address: %w", err)
		address = &url.URL{}
	}
	if !strings.HasSuffix(address.Path, "/") {
		address.Path += "/"
	}
	c.URL = address
	if within(c.Docs, c.Out) || within(c.Out, c.Docs) || c.Out == c.Root {
		fail("site_dir must not be in docs_dir, and must not have your files in it")
	}

	c.Repo = strings.TrimSuffix(word(values, "repo_url", ""), "/")
	c.Edit = edit(c.Repo, word(values, "edit_uri", ""))

	theme := asMap(values["theme"])
	if name, ok := values["theme"].(string); ok {
		theme = map[string]any{"name": name}
	}
	c.Language = word(theme, "language", word(theme, "locale", "en"))
	c.Logo = word(theme, "logo", "")
	c.Favicon = word(theme, "favicon", "")
	if features, ok := theme["features"].([]any); ok {
		c.Annotate = slices.Contains(features, any("content.code.annotate"))
	}
	if theme["custom_dir"] != nil {
		c.note("theme.custom_dir: the pages have the look of Nodaic, so a template for MkDocs has no effect.")
	}

	own := asMap(asMap(values["extra"])["nodaic"])
	c.Nodaic = Nodaic{
		Look:       word(own, "look", "paper"),
		Scheme:     word(own, "scheme", scheme(theme["palette"])),
		Examples:   path(word(own, "examples", "")),
		Components: path(word(own, "components", "")),
		Styles:     map[string]string{},
	}
	if c.Nodaic.Look != "paper" && c.Nodaic.Look != "transit" {
		fail("extra.nodaic.look must be paper or transit")
	}
	for _, item := range list(own["images"]) {
		host := strings.ToLower(fmt.Sprint(item))
		if !server.MatchString(host) {
			fail("extra.nodaic.images: %q must be the name of a server, for example img.shields.io", host)
			continue
		}
		c.Nodaic.Images = append(c.Nodaic.Images, host)
	}
	for name, value := range asMap(own["styles"]) {
		c.Nodaic.Styles[name] = fmt.Sprint(value)
	}

	c.Extensions = options(values["markdown_extensions"])
	if values["plugins"] == nil {
		c.Plugins = map[string]map[string]any{"search": {}}
	} else {
		c.Plugins = options(values["plugins"])
	}
	for _, name := range keys(c.Plugins) {
		if !plugins[strings.TrimPrefix(name, "material/")] {
			c.note("plugins: " + name + " is a Python program, so it has no effect.")
		}
	}
	if len(list(values["extra_css"])) > 0 {
		c.note("extra_css: the look of Nodaic is closed, so that each page stays well designed. These files have no effect.")
	}
	if len(list(values["extra_javascript"])) > 0 {
		c.note("extra_javascript: the content policy of the site permits only its own scripts, so these files have no effect.")
	}
	if len(list(values["hooks"])) > 0 {
		c.note("hooks: these files are Python programs, so they have no effect.")
	}
	for _, line := range strings.Split(word(values, "exclude_docs", ""), "\n") {
		if line = strings.TrimSpace(line); line != "" && !strings.HasPrefix(line, "#") {
			c.Exclude = append(c.Exclude, line)
		}
	}
	if nav, ok := values["nav"].([]any); ok {
		if c.Nav, err = entries(nav); err != nil {
			fail("nav: %w", err)
		}
	}
	for i, err := range faults {
		faults[i] = fmt.Errorf("%s: %w", filepath.Base(file), err)
	}
	return c, errors.Join(faults...)
}

// A name such as `example.org`. A star would open the policy more than an author expects.
var server = regexp.MustCompile(`^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z][a-z\d-]*[a-z\d]$`)

// These plugins are a part of this program.
var plugins = map[string]bool{"search": true, "redirects": true, "offline": true, "exclude": true}

// Pictures is the part of the content policy for pictures.
func (c *Config) Pictures() string {
	sources := "img-src 'self'"
	for _, host := range c.Nodaic.Images {
		sources += " https://" + host
	}
	return sources
}

func (c *Config) note(text string) { c.Notes = append(c.Notes, filepath.Base(c.File)+": "+text) }

func keys[Value any](values map[string]Value) []string {
	names := make([]string, 0, len(values))
	for name := range values {
		names = append(names, name)
	}
	sort.Strings(names)
	return names
}

func list(value any) []any {
	switch value := value.(type) {
	case nil:
		return nil
	case []any:
		return value
	}
	return []any{value}
}

// options reads a list such as `[toc, {pymdownx.tabbed: {alternate_style: true}}]`, or a map.
func options(value any) map[string]map[string]any {
	result := map[string]map[string]any{}
	add := func(from map[string]any) {
		for name, item := range from {
			result[name] = asMap(whole(item))
		}
	}
	items, ok := value.([]any)
	if !ok {
		add(asMap(value))
		return result
	}
	for _, item := range items {
		if name, ok := item.(string); ok {
			result[name] = map[string]any{}
			continue
		}
		add(asMap(item))
	}
	return result
}

func entries(items []any) ([]Entry, error) {
	var result []Entry
	for _, item := range items {
		switch item := item.(type) {
		case string:
			result = append(result, Entry{Path: item})
		case pair:
			switch value := item.value.(type) {
			case string:
				result = append(result, Entry{Title: item.key, Path: value})
			case []any:
				inside, err := entries(value)
				if err != nil {
					return nil, err
				}
				result = append(result, Entry{Title: item.key, Items: append([]Entry{}, inside...)})
			case nil:
				return nil, fmt.Errorf("%q has no page", item.key)
			default:
				return nil, fmt.Errorf("%q must be a page or a list", item.key)
			}
		default:
			return nil, fmt.Errorf("each line must be a page, or a title with a page or a list")
		}
	}
	return result, nil
}

// scheme reads the palette of Material. More than one palette means that the reader selects.
func scheme(palette any) string {
	name := ""
	switch palette := palette.(type) {
	case map[string]any, pair:
		name = fmt.Sprint(asMap(palette)["scheme"])
	case []any:
		if len(palette) == 1 {
			name = fmt.Sprint(asMap(palette[0])["scheme"])
		}
	}
	switch name {
	case "slate":
		return "dark"
	case "default":
		return "light"
	}
	return "system"
}

func edit(repo, uri string) string {
	if strings.Contains(uri, "://") {
		return strings.TrimSuffix(uri, "/")
	}
	if repo == "" {
		return ""
	}
	if uri == "" {
		switch {
		case strings.Contains(repo, "github.com"):
			uri = "blob/HEAD/docs/"
		case strings.Contains(repo, "gitlab.com"):
			uri = "-/blob/HEAD/docs/"
		default:
			return ""
		}
	}
	return repo + "/" + strings.Trim(uri, "/")
}

func within(folder, path string) bool {
	relative, err := filepath.Rel(folder, path)
	return err == nil && relative != ".." && !strings.HasPrefix(relative, ".."+string(filepath.Separator))
}
