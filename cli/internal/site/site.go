// Package site builds the pages: it finds the files, checks the links, and writes the result.
package site

import (
	"bytes"
	"errors"
	"fmt"
	"io/fs"
	"maps"
	"os"
	"path"
	"path/filepath"
	"runtime"
	"slices"
	"sort"
	"strings"
	"sync"

	"github.com/RandomCodeSpace/nodaic/cli/internal/config"
	"github.com/RandomCodeSpace/nodaic/cli/internal/input"
	"github.com/RandomCodeSpace/nodaic/cli/internal/markdown"
)

// Page is one Markdown file.
type Page struct {
	// File is the path in the docs folder, with `/`.
	File string
	// Path is the address in the site, without a `/` at the start: `guide/first/` or `guide/first.html`.
	Path        string
	Title       string
	Description string
	order       int
	source      []byte
	read        markdown.Page
	ids         map[string]bool
	styles      []string
	// In the order of the navigation.
	previous, next *Page
	group          *Group
	anchors        []anchor
	examples       []string
}

// anchor is a link to a heading. The program can check it only when it knows all pages.
type anchor struct {
	page *Page
	id   string
	raw  string
}

// Fault is something that the author must correct.
type Fault struct {
	File    string
	Line    int
	Message string
}

func (f Fault) Error() string {
	if f.Line == 0 {
		return f.File + ": " + f.Message
	}
	return fmt.Sprintf("%s:%d: %s", f.File, f.Line, f.Message)
}

// Parts are the pieces that need more than Markdown.
type Parts struct {
	Code    func(block markdown.CodeBlock) (string, error)
	Diagram func(text string) (string, error)
	// Props gives the table of a component: the absolute path of its source, and the name of the type.
	Props func(file, name string) (string, error)
	// Examples bundles the live examples of the site, and gives a function that draws one.
	Examples func(names []string) (Examples, error)
}

// Examples are the live examples after the build.
type Examples interface {
	HTML(name, prefix string) (string, error)
	Styles(name string) []string
}

// Site is a documentation site in memory.
type Site struct {
	Config *config.Config
	Pages  []*Page
	// Files are the other files of the docs folder, such as pictures. They go into the site without a change.
	Files  []string
	Nav    []*Group
	Faults []Fault
	Notes  []string

	parts Parts
	pages map[string]*Page
	files map[string]bool
	// icons are the names of icons that Nodaic does not have.
	icons map[string]bool
	mutex sync.Mutex
}

// Load reads all pages. Faults in the files are in `Faults`; the error is for a site that cannot be read.
func Load(c *config.Config, parts Parts) (*Site, error) {
	s := &Site{Config: c, parts: parts, pages: map[string]*Page{}, files: map[string]bool{}, icons: map[string]bool{}, Notes: c.Notes}
	if err := s.find(); err != nil {
		return nil, err
	}
	saveMemory(len(s.Pages))
	reader := markdown.New(markdown.Options{Extensions: c.Extensions, Annotate: c.Annotate})
	for _, name := range reader.Unknown() {
		s.Notes = append(s.Notes, filepath.Base(c.File)+": markdown_extensions: "+name+" has no effect.")
	}
	each(len(s.Pages), func(i int) { s.readPage(reader, s.Pages[i]) })
	if len(s.icons) > 0 {
		names := slices.Sorted(maps.Keys(s.icons))
		s.Notes = append(s.Notes, fmt.Sprintf("Nodaic does not have %d icons of the pages, so they are not there: %s", len(names), strings.Join(names[:min(5, len(names))], ", ")))
	}
	s.navigation()
	s.checkAnchors()
	if err := s.drawExamples(); err != nil {
		return nil, err
	}
	sort.Slice(s.Faults, func(i, j int) bool {
		a, b := s.Faults[i], s.Faults[j]
		return a.File < b.File || a.File == b.File && a.Line < b.Line
	})
	s.Faults = shorten(s.Faults)
	return s, nil
}

// shorten keeps only the first of many faults that say the same, for example for a file that 90 pages need.
func shorten(faults []Fault) []Fault {
	count := map[string]int{}
	for _, fault := range faults {
		count[fault.Message]++
	}
	var result []Fault
	for _, fault := range faults {
		n := count[fault.Message]
		if n == 0 {
			continue
		}
		if n > 3 {
			count[fault.Message] = 0
			fault.Message += fmt.Sprintf(" (and in %d more places)", n-1)
		}
		result = append(result, fault)
	}
	return result
}

// each runs the work for all numbers below count, on all cores.
func each(count int, run func(i int)) {
	var group sync.WaitGroup
	next := make(chan int, 64)
	for range min(count, runtime.GOMAXPROCS(0)) {
		group.Go(func() {
			for i := range next {
				run(i)
			}
		})
	}
	for i := range count {
		next <- i
	}
	close(next)
	group.Wait()
}

func (s *Site) find() error {
	err := filepath.WalkDir(s.Config.Docs, func(file string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		relative, err := filepath.Rel(s.Config.Docs, file)
		if err != nil || relative == "." {
			return err
		}
		name := filepath.ToSlash(relative)
		// MkDocs leaves these out too.
		if strings.HasPrefix(entry.Name(), ".") || excluded(s.Config.Exclude, name, entry.IsDir()) {
			if entry.IsDir() {
				return filepath.SkipDir
			}
			return nil
		}
		if entry.IsDir() {
			return nil
		}
		if entry.Type()&fs.ModeSymlink != 0 && !s.inside(file) {
			s.fault(name, 0, "The link goes to a file outside of the docs folder.")
			return nil
		}
		extension := strings.ToLower(path.Ext(name))
		if extension != ".md" && extension != ".markdown" {
			s.Files = append(s.Files, name)
			s.files[name] = true
			return nil
		}
		page := &Page{File: name, Path: s.address(name)}
		s.Pages = append(s.Pages, page)
		s.pages[name] = page
		return nil
	})
	if errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("the docs folder %s does not exist", s.Config.Docs)
	}
	if err != nil {
		return err
	}
	if len(s.Pages) == 0 {
		return fmt.Errorf("the docs folder %s has no Markdown file", s.Config.Docs)
	}
	// Two files can have the same address, for example `a.md` and `a/index.md`.
	used := map[string]string{}
	for _, name := range s.Files {
		used[name] = name
	}
	for _, page := range s.Pages {
		out := output(page.Path)
		if other, ok := used[out]; ok {
			s.fault(page.File, 0, "Rename the file. It has the same address as "+other+".")
		}
		used[out] = page.File
	}
	return nil
}

func (s *Site) inside(file string) bool {
	real, err := filepath.EvalSymlinks(file)
	if err != nil {
		return false
	}
	root, err := filepath.EvalSymlinks(s.Config.Docs)
	if err != nil {
		return false
	}
	info, err := os.Stat(real)
	return err == nil && info.Mode().IsRegular() && strings.HasPrefix(real, root+string(filepath.Separator))
}

// address gives the address of a file. `README.md` is an index, as in MkDocs.
func (s *Site) address(name string) string {
	folder, file := path.Split(name)
	base := strings.TrimSuffix(file, path.Ext(file))
	if base == "index" || base == "README" && !s.exists(folder+"index.md") {
		if s.Config.Folders {
			return folder
		}
		return folder + "index.html"
	}
	if s.Config.Folders {
		return folder + base + "/"
	}
	return folder + base + ".html"
}

func (s *Site) exists(name string) bool {
	_, err := os.Stat(filepath.Join(s.Config.Docs, filepath.FromSlash(name)))
	return err == nil
}

// isIndex is true for the page of a folder.
func (p *Page) isIndex() bool {
	name := path.Base(output(p.Path))
	return name == "index.html" && (p.File == "index.md" || strings.HasSuffix(p.File, "/index.md") ||
		p.File == "README.md" || strings.HasSuffix(p.File, "/README.md"))
}

// complete is the address of a page with the name of the server.
func (s *Site) complete(page *Page) string {
	address := *s.Config.URL
	address.Path = strings.TrimSuffix(address.Path, "/") + "/" + page.Path
	return address.String()
}

// output is the file for an address.
func output(address string) string {
	if address == "" || strings.HasSuffix(address, "/") {
		return address + "index.html"
	}
	return address
}

func (s *Site) fault(file string, line int, message string) {
	s.mutex.Lock()
	defer s.mutex.Unlock()
	s.Faults = append(s.Faults, Fault{File: file, Line: line, Message: message})
}

func (s *Site) readPage(reader *markdown.Reader, page *Page) {
	source, err := input.Read(filepath.Join(s.Config.Docs, filepath.FromSlash(page.File)))
	if err != nil {
		s.fault(page.File, 0, err.Error())
		return
	}
	page.source = source
	page.read = reader.Read(page.File, source, s.hooks(page))
	for _, issue := range page.read.Issues {
		s.fault(page.File, issue.Line, issue.Message)
	}
	page.Title = page.read.Title
	if page.Title == "" {
		page.Title = titleOf(page.File)
	}
	page.Description = word(page.read.Meta["description"])
	page.order = number(page.read.Meta["order"])
	page.ids = make(map[string]bool, len(page.read.IDs))
	for _, id := range page.read.IDs {
		page.ids[id] = true
	}
}

// titleOf makes `First steps` of `first-steps.md`.
func titleOf(file string) string {
	name := strings.TrimSuffix(path.Base(file), path.Ext(file))
	if name == "index" || name == "README" {
		if name = path.Base(path.Dir(file)); name == "." {
			return "Home"
		}
	}
	name = strings.TrimSpace(strings.NewReplacer("-", " ", "_", " ").Replace(name))
	if name == "" {
		return file
	}
	if strings.ToLower(name) != name {
		return name
	}
	letters := []rune(name)
	return strings.ToUpper(string(letters[0])) + string(letters[1:])
}

func word(value any) string {
	if value == nil {
		return ""
	}
	return fmt.Sprint(value)
}

func number(value any) int {
	switch value := value.(type) {
	case int:
		return value
	case int64:
		return int(value)
	case uint64:
		return int(value)
	}
	return 1 << 30
}

func (s *Site) checkAnchors() {
	for _, page := range s.Pages {
		for _, link := range page.anchors {
			// A plugin of MkDocs makes the headings of a page with `:::`, so they are not known here.
			if !link.page.ids[link.id] && !bytes.Contains(link.page.source, []byte("\n::: ")) {
				line := 0
				if i := bytes.Index(page.source, []byte(link.raw)); i >= 0 {
					line = bytes.Count(page.source[:i], []byte("\n")) + 1
				}
				s.fault(page.File, line, fmt.Sprintf("Link to a heading that exists in %s. Check %s.", link.page.File, link.raw))
			}
		}
	}
}

// drawExamples fills the places of the live examples. All pages must be read, because one bundle has all examples, and
// so the examples of a site share their code.
func (s *Site) drawExamples() error {
	used := map[string]bool{}
	var pages []*Page
	for _, page := range s.Pages {
		if len(page.examples) == 0 {
			continue
		}
		pages = append(pages, page)
		for _, name := range page.examples {
			used[name] = true
		}
	}
	if len(used) == 0 {
		return nil
	}
	names := make([]string, 0, len(used))
	for name := range used {
		names = append(names, name)
	}
	examples, err := s.parts.Examples(names)
	if err != nil {
		return err
	}
	each(len(pages), func(i int) {
		page := pages[i]
		styles := map[string]bool{}
		for index, name := range page.examples {
			html, err := examples.HTML(name, fmt.Sprintf("example%d", index))
			if err != nil {
				s.fault(page.File, 0, name+": "+err.Error())
			}
			page.read.HTML = strings.Replace(page.read.HTML, place(index), html, 1)
			for _, style := range examples.Styles(name) {
				if !styles[style] {
					styles[style] = true
					page.styles = append(page.styles, style)
				}
			}
		}
	})
	return nil
}

func place(index int) string { return fmt.Sprintf("<!--example %d-->", index) }
