package site

import (
	"bytes"
	_ "embed"
	"encoding/json"
	"encoding/xml"
	"errors"
	"fmt"
	"html/template"
	"maps"
	"os"
	"path"
	"path/filepath"
	"slices"
	"sort"
	"strings"
	"unicode"

	"github.com/RandomCodeSpace/nodaic/cli/internal/markdown"
)

//go:embed frame.gohtml
var frameSource string

var frame = template.Must(template.New("frame").Parse(frameSource))

type step struct{ URL, Title string }

type view struct {
	Language, Look, Scheme, Root, Index string
	HeadTitle, Description, Canonical   string
	Missing                             bool
	Pictures                            string
	Icon                                string
	Styles                              []string
	Site                                string
	Mark                                template.HTML
	Nav                                 []Line
	Contents                            []markdown.Heading
	Title, TitleID, Group, Summary      string
	Body                                template.HTML
	Previous, Next                      *step
	Source, Markdown, Copyright         string
}

// Render gives the HTML of a page, or of the page for a wrong address if it is nil.
func (s *Site) Render(page *Page) ([]byte, error) {
	c := s.Config
	v := view{
		Language: c.Language, Look: c.Nodaic.Look, Scheme: c.Nodaic.Scheme, Site: c.Name, Copyright: c.Copyright,
		Nav: s.lines(page), Pictures: c.Pictures(),
	}
	if !c.Folders {
		v.Index = "index.html"
	}
	if page == nil {
		// A server shows this page at each address, so its own links need the complete path.
		v.Root = c.Base() + "/"
		v.absolute()
		v.HeadTitle, v.Missing = "Page not found · "+c.Name, true
		v.Title, v.Summary = "Page not found", "Check the address, or select a page in the navigation."
		return v.run()
	}
	v.Root = strings.TrimSuffix(relative(page.Path, "x"), "x")
	if v.Root == "" {
		v.Root = "./"
	}
	if c.Favicon != "" {
		v.Icon = v.Root + escape(c.Favicon)
	}
	if c.Logo != "" {
		v.Mark = template.HTML(`<img src="` + template.HTMLEscapeString(v.Root+escape(c.Logo)) + `" alt="" width="24" height="24">`)
	}
	home := page.Path == "" || page.Path == "index.html"
	v.HeadTitle, v.Description = page.Title+" · "+c.Name, page.Description
	if home {
		v.HeadTitle = c.Name
		if v.Description == "" {
			v.Description = c.Description
		}
	}
	if c.URL.Host != "" {
		v.Canonical = s.complete(page)
	}
	if !page.read.HasTitle {
		v.Title, v.Summary, v.Group = page.Title, page.Description, page.groupTitle()
	}
	for _, heading := range page.read.Headings {
		if heading.Level > 1 && heading.Level < 4 {
			v.Contents = append(v.Contents, heading)
		}
	}
	for _, name := range page.styles {
		v.Styles = append(v.Styles, v.Root+name)
	}
	v.Body = template.HTML(page.read.HTML)
	if page.previous != nil {
		v.Previous = &step{relative(page.Path, page.previous.Path), page.previous.Title}
	}
	if page.next != nil {
		v.Next = &step{relative(page.Path, page.next.Path), page.next.Title}
	}
	if c.Edit != "" {
		v.Source = c.Edit + "/" + escape(page.File)
	}
	v.Markdown = relative(page.Path, markdownFile(page))
	return v.run()
}

// absolute changes the addresses of the navigation, which start at the top of the site.
func (v *view) absolute() {
	var change func(lines []Line)
	change = func(lines []Line) {
		for i := range lines {
			if lines[i].URL != "" && !strings.Contains(lines[i].URL, "://") {
				lines[i].URL = v.Root + strings.TrimPrefix(lines[i].URL, "./")
			}
			change(lines[i].Items)
		}
	}
	change(v.Nav)
}

func (v view) run() ([]byte, error) {
	var out bytes.Buffer
	out.Grow(len(v.Body) + 16<<10)
	err := frame.Execute(&out, v)
	return out.Bytes(), err
}

// markdownFile is the address of the text of a page: `guide/first.md`.
func markdownFile(page *Page) string {
	if page.Path == "" {
		return "index.md"
	}
	return strings.TrimSuffix(strings.TrimSuffix(page.Path, "/"), ".html") + ".md"
}

// Write puts the complete site into the folder. It writes only what changed, and removes what is not a part of the
// site any more, but only files that it wrote itself.
func (s *Site) Write(assets map[string][]byte) error {
	w := &writer{root: s.Config.Out, made: map[string]bool{}}
	if err := w.start(); err != nil {
		return err
	}
	folders := map[string]bool{}
	names := make([]string, 0, len(s.Pages)*2+len(s.Files)+len(assets))
	for _, page := range s.Pages {
		names = append(names, output(page.Path), markdownFile(page))
	}
	names = append(names, s.Files...)
	for name := range assets {
		names = append(names, name)
	}
	parts := s.searchParts()
	for name := range parts {
		names = append(names, name)
	}
	names = append(names, "404.html")
	sitemap := s.sitemap()
	if sitemap != nil {
		names = append(names, "sitemap.xml")
	}
	for _, name := range names {
		folders[path.Dir(name)] = true
	}
	// A folder for each page: one after the other, this is a seventh of the time of a large site.
	all := slices.Collect(maps.Keys(folders))
	each(len(all), func(i int) {
		if err := os.MkdirAll(filepath.Join(w.root, filepath.FromSlash(all[i])), 0o755); err != nil {
			w.fail(err)
		}
	})
	if len(w.errs) > 0 {
		return errors.Join(w.errs...)
	}
	each(len(s.Pages), func(i int) {
		page := s.Pages[i]
		html, err := s.Render(page)
		if err != nil {
			w.fail(fmt.Errorf("%s: %w", page.File, err))
			return
		}
		w.write(output(page.Path), html)
		w.write(markdownFile(page), page.source)
	})
	each(len(s.Files), func(i int) {
		w.copy(filepath.Join(s.Config.Docs, filepath.FromSlash(s.Files[i])), s.Files[i])
	})
	for name, content := range assets {
		w.write(name, content)
	}
	for name, content := range parts {
		w.write(name, content)
	}
	if sitemap != nil {
		w.write("sitemap.xml", sitemap)
	}
	missing, err := s.Render(nil)
	if err != nil {
		return err
	}
	w.write("404.html", missing)
	return w.end(names)
}

func (s *Site) sitemap() []byte {
	if s.Config.URL.Host == "" {
		return nil
	}
	type entry struct {
		Loc string `xml:"loc"`
	}
	type set struct {
		XMLName xml.Name `xml:"http://www.sitemaps.org/schemas/sitemap/0.9 urlset"`
		URL     []entry  `xml:"url"`
	}
	all := set{URL: make([]entry, len(s.Pages))}
	for i, page := range s.Pages {
		all.URL[i].Loc = s.complete(page)
	}
	out, err := xml.Marshal(all)
	if err != nil {
		return nil
	}
	return append([]byte(xml.Header), out...)
}

// The search has parts, because one file for 15,000 pages would be too large for a phone. `search/pages.json` has the
// address and the title of each page. `search/ab.json` has the words that start with `ab`, each with its pages and how
// important it is there. The browser loads only the parts for the words that the reader types.
func (s *Site) searchParts() map[string][]byte {
	if _, on := s.Config.Plugins["search"]; !on {
		return nil
	}
	found := make([]map[string]int, len(s.Pages))
	each(len(s.Pages), func(i int) {
		page, words := s.Pages[i], map[string]int{}
		count := func(text string, weight int) {
			for _, word := range Words(text) {
				words[word] = min(words[word]+weight, 99)
			}
		}
		count(page.Title, 20)
		count(page.Description, 6)
		for _, heading := range page.read.Headings {
			count(heading.Title, 5)
		}
		count(page.read.Text, 1)
		found[i] = words
	})
	type hit = [2]int
	parts := map[string]map[string][]hit{}
	for i, words := range found {
		for word, weight := range words {
			key := partOf(word)
			if parts[key] == nil {
				parts[key] = map[string][]hit{}
			}
			parts[key][word] = append(parts[key][word], hit{i, weight})
		}
	}
	names := make([]string, 0, len(parts))
	for name := range parts {
		names = append(names, name)
	}
	sort.Strings(names)
	contents := make([][]byte, len(names))
	each(len(names), func(i int) { contents[i], _ = json.Marshal(parts[names[i]]) })
	result := make(map[string][]byte, len(names)+1)
	for i, name := range names {
		result["search/"+name+".json"] = contents[i]
	}
	pages := make([][3]string, len(s.Pages))
	for i, page := range s.Pages {
		pages[i] = [3]string{escape(page.Path), page.Title, page.groupTitle()}
	}
	result["search/pages.json"], _ = json.Marshal(pages)
	return result
}

// Words gives the words of a text, for a search. A sign of Chinese or Japanese is a word of its own, because these languages have
// no spaces.
func Words(text string) []string {
	var words []string
	start := -1
	end := func(i int) {
		if start >= 0 && i-start > 1 && i-start <= 64 {
			words = append(words, strings.ToLower(text[start:i]))
		}
		start = -1
	}
	for i, letter := range text {
		switch {
		case unicode.In(letter, unicode.Han, unicode.Hiragana, unicode.Katakana):
			end(i)
			words = append(words, string(letter))
		case unicode.IsLetter(letter) || unicode.IsDigit(letter) || letter == '_':
			if start < 0 {
				start = i
			}
		default:
			end(i)
		}
	}
	end(len(text))
	return words
}

// partOf is the name of the file for a word. It is a number for letters that cannot be in the name of a file.
func partOf(word string) string {
	letters := []rune(word)
	key := ""
	for _, letter := range letters[:min(2, len(letters))] {
		if letter < 128 {
			key += string(letter)
		} else {
			key += fmt.Sprintf("-%x", letter>>4)
		}
	}
	return key
}
