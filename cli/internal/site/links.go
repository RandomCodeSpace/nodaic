package site

import (
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"net/url"
	"path"
	"path/filepath"
	"slices"
	"strings"

	"github.com/RandomCodeSpace/nodaic/cli/internal/input"
	"github.com/RandomCodeSpace/nodaic/cli/internal/markdown"
)

// hooks connects the text of a page with the site around it.
func (s *Site) hooks(page *Page) markdown.Hooks {
	return markdown.Hooks{
		Code:    s.parts.Code,
		Diagram: s.parts.Diagram,
		Link:    func(destination string, image bool) (string, error) { return s.link(page, destination, image) },
		RawLink: func(destination string, image bool) (string, error) { return s.rawLink(page, destination, image) },
		Icon:    s.icon,
		Block:   func(destination, title string) (string, bool, error) { return s.block(page, destination, title) },
		Include: s.include,
	}
}

// The icons of Nodaic, with the names that Material uses. `pnpm --dir packages/docs assets` makes the file.
//
//go:embed icons.json
var iconSource []byte

var icons = func() map[string]string {
	result := map[string]string{}
	if err := json.Unmarshal(iconSource, &result); err != nil {
		panic(err)
	}
	return result
}()

// The sets of icons that Material has. A name of a different kind is an emoji or a text.
var sets = []string{"material-", "octicons-", "fontawesome-", "simple-"}

func (s *Site) icon(name string) (string, bool) {
	for _, set := range sets {
		short, ok := strings.CutPrefix(name, set)
		if !ok {
			continue
		}
		short = strings.TrimSuffix(strings.TrimSuffix(short, "-outline"), "-24")
		html, ok := icons[short]
		if !ok {
			// The name of an icon says nothing to a reader, so it does not stay in the text.
			s.mutex.Lock()
			s.icons[name] = true
			s.mutex.Unlock()
		}
		return html, true
	}
	return "", false
}

var errProtocol = errors.New("use an HTTP, HTTPS, telephone or email link")

// link gives the address for a page. All addresses in the site are relative, so the site works in each folder.
func (s *Site) link(page *Page, raw string, image bool) (string, error) {
	target, err := url.Parse(raw)
	if err != nil {
		return "", errors.New("correct the address " + raw)
	}
	if target.Scheme != "" || target.Host != "" {
		switch target.Scheme {
		case "http", "https", "mailto", "tel":
		default:
			return "", errProtocol
		}
		if image && (target.Scheme != "https" || !slices.Contains(s.Config.Nodaic.Images, strings.ToLower(target.Host))) {
			return "", fmt.Errorf("put the picture into the docs folder, or add %s to extra.nodaic.images. The content policy permits no other server", target.Host)
		}
		return raw, nil
	}
	if target.Path == "" {
		if target.Fragment != "" {
			page.anchors = append(page.anchors, anchor{page, target.Fragment, raw})
		}
		return raw, nil
	}
	name := path.Join(path.Dir(page.File), target.Path)
	if strings.HasPrefix(target.Path, "/") {
		name = strings.TrimPrefix(path.Clean(target.Path), "/")
	}
	suffix := ""
	if target.RawQuery != "" {
		suffix = "?" + target.RawQuery
	}
	if target.Fragment != "" {
		suffix += "#" + target.EscapedFragment()
	}
	if to := s.pageAt(name, target.Path); to != nil && !image {
		if target.Fragment != "" {
			page.anchors = append(page.anchors, anchor{to, target.Fragment, raw})
		}
		return relative(page.Path, to.Path) + suffix, nil
	}
	if s.files[name] {
		return relative(page.Path, name) + suffix, nil
	}
	return "", errors.New("correct the link, or add the file " + name)
}

// rawLink is for an address in HTML. The author wrote it for the address of the page, and MkDocs does not change it. So
// this only looks if the file is there.
func (s *Site) rawLink(page *Page, raw string, image bool) (string, error) {
	target, err := url.Parse(raw)
	if err != nil || target.Scheme != "" || target.Host != "" || target.Path == "" || strings.HasPrefix(target.Path, "/") {
		return s.outside(page, raw, target, image)
	}
	name := path.Join(path.Dir(page.Path+"x"), target.Path)
	if !strings.HasPrefix(name, "../") && (s.files[name] || s.pageAt(name, strings.TrimSuffix(target.Path, "/")+"/") != nil) {
		return raw, nil
	}
	// Some authors write the address of the file. Then the program can still help.
	if to, err := s.link(page, raw, image); err == nil {
		return to, nil
	}
	return "", errors.New("correct the address, or add the file " + raw)
}

func (s *Site) outside(page *Page, raw string, target *url.URL, image bool) (string, error) {
	if target == nil || target.Scheme != "" || target.Host != "" || target.Path == "" {
		return s.link(page, raw, image)
	}
	// An address from the start of the server stays, because a different part of the server can answer it.
	return raw, nil
}

// pageAt also finds a page by its address, for example `../first/`.
func (s *Site) pageAt(name, raw string) *Page {
	if page := s.pages[name]; page != nil {
		return page
	}
	if !strings.HasSuffix(raw, "/") && path.Ext(raw) != ".html" {
		return nil
	}
	if name == "." {
		name = ""
	}
	base := strings.TrimSuffix(name, ".html")
	for _, file := range []string{base + ".md", path.Join(base, "index.md"), path.Join(base, "README.md")} {
		if page := s.pages[file]; page != nil {
			return page
		}
	}
	return nil
}

// relative gives the way from one address to a different one.
func relative(from, to string) string {
	folder := path.Dir(from + "x")
	up := 0
	if folder != "." {
		up = strings.Count(folder, "/") + 1
	}
	// The part that both have in common is not necessary.
	a := strings.Split(folder, "/")
	b := strings.Split(to, "/")
	same := 0
	for same < up && same < len(b)-1 && a[same] == b[same] {
		same++
	}
	way := strings.Repeat("../", up-same) + escape(strings.Join(b[same:], "/"))
	if way == "" {
		return "./"
	}
	return way
}

func escape(address string) string {
	return (&url.URL{Path: address}).EscapedPath()
}

// block draws a live example for a link such as `../examples/button.tsx`, and the property table for a link such as
// `../src/button.tsx#ButtonProps`.
func (s *Site) block(page *Page, raw, title string) (string, bool, error) {
	target, err := url.Parse(raw)
	if err != nil || target.IsAbs() || strings.HasPrefix(target.Path, "/") {
		return "", false, nil
	}
	extension := path.Ext(target.Path)
	if extension != ".tsx" && (extension != ".ts" || target.Fragment == "") {
		return "", false, nil
	}
	file := filepath.Join(s.Config.Docs, filepath.FromSlash(path.Dir(page.File)), filepath.FromSlash(target.Path))
	if target.Fragment != "" {
		if s.parts.Props == nil || s.Config.Nodaic.Components == "" || !strings.HasPrefix(file, s.Config.Nodaic.Components+string(filepath.Separator)) {
			return "", false, errors.New("set extra.nodaic.components to the folder of this source file")
		}
		table, err := s.parts.Props(file, target.Fragment)
		return table, true, err
	}
	folder := s.Config.Nodaic.Examples
	if folder == "" || s.parts.Examples == nil || !strings.HasPrefix(file, folder+string(filepath.Separator)) {
		return "", false, nil
	}
	source, err := input.Read(file)
	if err != nil {
		return "", false, errors.New("add the example " + raw)
	}
	name, err := filepath.Rel(folder, file)
	if err != nil {
		return "", false, err
	}
	name = filepath.ToSlash(name)
	code := "<pre><code>" + html.EscapeString(string(source)) + "</code></pre>"
	if s.parts.Code != nil {
		if code, err = s.parts.Code(markdown.CodeBlock{Language: "tsx", Text: string(source)}); err != nil {
			return "", false, err
		}
	}
	index := len(page.examples)
	page.examples = append(page.examples, name)
	return fmt.Sprintf(`<section class="docs-example" aria-label="%s"><div class="docs-stage" data-example="%s" data-index="%d">%s</div><details><summary>Code</summary>%s</details></section>`,
		html.EscapeString(title), html.EscapeString(strings.TrimSuffix(name, ".tsx")), index, place(index), code), true, nil
}

// include reads a file for a snippet. It must be in the folder of the configuration.
func (s *Site) include(name string) (string, error) {
	for _, folder := range []string{s.Config.Root, s.Config.Docs} {
		file := filepath.Join(folder, filepath.FromSlash(name))
		real, err := filepath.EvalSymlinks(file)
		if err != nil {
			continue
		}
		root, err := filepath.EvalSymlinks(s.Config.Root)
		if err != nil || !strings.HasPrefix(real, root+string(filepath.Separator)) {
			return "", errors.New("the snippet " + name + " is outside of the folder of the site")
		}
		source, err := input.Read(real)
		return string(source), err
	}
	return "", errors.New("add the snippet file " + name)
}

// excluded knows the simple patterns of `exclude_docs`: names, folders, `*` and `**`, and `!` for an exception.
func excluded(patterns []string, name string, folder bool) bool {
	out := false
	for _, pattern := range patterns {
		pattern, keep := strings.CutPrefix(pattern, "!")
		pattern, onlyFolder := strings.CutSuffix(pattern, "/")
		if onlyFolder && !folder {
			continue
		}
		if match(pattern, name) {
			out = !keep
		}
	}
	return out
}

func match(pattern, name string) bool {
	if !strings.Contains(strings.TrimPrefix(pattern, "/"), "/") && !strings.HasPrefix(pattern, "/") {
		ok, _ := path.Match(pattern, path.Base(name))
		return ok
	}
	return matchParts(strings.Split(strings.TrimPrefix(pattern, "/"), "/"), strings.Split(name, "/"))
}

func matchParts(pattern, name []string) bool {
	if len(pattern) == 0 {
		return len(name) == 0
	}
	if pattern[0] == "**" {
		return matchParts(pattern[1:], name) || len(name) > 0 && matchParts(pattern, name[1:])
	}
	if len(name) == 0 {
		return false
	}
	ok, _ := path.Match(pattern[0], name[0])
	return ok && matchParts(pattern[1:], name[1:])
}
