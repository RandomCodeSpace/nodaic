package site

import (
	"encoding/json"
	"fmt"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/RandomCodeSpace/nodaic/cli/internal/config"
)

// make writes the files into a new folder and loads the site.
func load(t *testing.T, files map[string]string) (*Site, string) {
	t.Helper()
	folder := t.TempDir()
	if files["mkdocs.yml"] == "" {
		files["mkdocs.yml"] = "site_name: Test\nsite_url: https://example.org/guide/\n"
	}
	for name, text := range files {
		file := filepath.Join(folder, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(file), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return again(t, folder), folder
}

func again(t *testing.T, folder string) *Site {
	t.Helper()
	c, err := config.Load(filepath.Join(folder, "mkdocs.yml"))
	if err != nil {
		t.Fatal(err)
	}
	s, err := Load(c, Parts{})
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func messages(s *Site) string {
	lines := make([]string, len(s.Faults))
	for i, fault := range s.Faults {
		lines[i] = fault.Error()
	}
	return strings.Join(lines, "\n")
}

func TestRelative(t *testing.T) {
	for _, test := range [][3]string{
		{"", "", "./"}, {"", "a/", "a/"}, {"a/", "", "../"}, {"a/", "a/", "./"}, {"a/", "b/", "../b/"},
		{"a/b/", "a/c/", "../c/"}, {"a/b/c/", "a/x.png", "../../x.png"}, {"a/b.html", "a/c.html", "c.html"},
		{"a/b.html", "index.html", "../index.html"}, {"a/", "a/b c/", "b%20c/"}, {"a/b/", "a/", "../"},
	} {
		if got := relative(test[0], test[1]); got != test[2] {
			t.Errorf("from %q to %q: %q, want %q", test[0], test[1], got, test[2])
		}
	}
}

// An editor or Git on Windows can write these.
func TestWindowsFiles(t *testing.T) {
	files := map[string]string{
		"mkdocs.yml":    "site_name: Test\nmarkdown_extensions:\n  - admonition\n  - pymdownx.snippets\nnav:\n  - Start: index.md\n",
		"docs/index.md": "---\ntitle: Start\ndescription: A page\n---\n\n# Start\n\n!!! note\n    Text\n\n```ts\nconst a = 1;\n\nconst b = 2;\n```\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n--8<-- \"part.md\"\n",
		"docs/part.md":  "A part\n\n- one\n- two\n",
	}
	unix, _ := load(t, maps.Clone(files))
	for name, text := range files {
		files[name] = "\xef\xbb\xbf" + strings.ReplaceAll(text, "\n", "\r\n")
	}
	windows, _ := load(t, files)
	if len(unix.Faults)+len(windows.Faults) > 0 {
		t.Fatal(messages(unix), messages(windows))
	}
	for i, page := range unix.Pages {
		other := windows.Pages[i]
		if page.Title != other.Title || page.Description != other.Description || page.read.HTML != other.read.HTML {
			t.Errorf("%s:\n%s\n\n%s", page.File, page.read.HTML, other.read.HTML)
		}
	}
}

func TestManyFaults(t *testing.T) {
	files := map[string]string{
		"docs/api.md":   "# API\n\n::: package.module\n",
		"docs/index.md": "# Home\n\n[class](api.md#package.Class)\n\n[heading](#other)\n",
	}
	for i := range 6 {
		files[fmt.Sprintf("docs/a/%d.md", i)] = "# Page\n\n[settings](../settings.md) ![a](https://example.net/a.png)\n"
	}
	s, _ := load(t, files)
	text := messages(s)
	for _, want := range []string{
		"a/0.md:3: put the picture into the docs folder, or add example.net to extra.nodaic.images. The content policy permits no other server (and in 5 more places)",
		"a/0.md:3: correct the link, or add the file settings.md (and in 5 more places)",
		"index.md:5: Link to a heading that exists in index.md. Check #other.",
	} {
		if !strings.Contains(text, want) {
			t.Errorf("%s\n  want %s", text, want)
		}
	}
	if len(s.Faults) != 3 {
		t.Error(text)
	}
}

func TestLinks(t *testing.T) {
	s, _ := load(t, map[string]string{
		"docs/index.md":       "# Home\n\n[one](guide/one.md) [two](guide/one.md#part) [folder](guide/) [site](https://example.net)\n",
		"docs/guide/index.md": "# Guide\n\n[up](../index.md) [file](a.pdf)\n",
		"docs/guide/one.md":   "# One\n\n## Part\n\n[self](#part) [picture](../img/a.png)\n",
		"docs/guide/a.pdf":    "pdf", "docs/img/a.png": "png",
	})
	if len(s.Faults) > 0 {
		t.Fatal(messages(s))
	}
	for file, want := range map[string][]string{
		"index.md":       {`href="guide/one/"`, `href="guide/one/#part"`, `href="guide/"`, `href="https://example.net"`},
		"guide/index.md": {`href="../"`, `href="a.pdf"`},
		"guide/one.md":   {`href="#part"`, `href="../../img/a.png"`},
	} {
		for _, part := range want {
			if !strings.Contains(s.pages[file].read.HTML, part) {
				t.Errorf("%s has no %s: %s", file, part, s.pages[file].read.HTML)
			}
		}
	}
}

func TestFaults(t *testing.T) {
	s, _ := load(t, map[string]string{
		"docs/index.md": "# Home\n\n[a](missing.md) [b](javascript:alert(1)) [c](two.md#nothing) [d](../secret.md)\n",
		"docs/two.md":   "# Two\n", "docs/two/index.md": "# Also two\n", "secret.md": "secret",
		"mkdocs.yml": "site_name: Test\nnav: [index.md, gone.md]\n",
	})
	text := messages(s)
	for _, want := range []string{"missing.md", "use an HTTP", "two.md#nothing", "../secret.md", "same address", "nav has gone.md"} {
		if !strings.Contains(text, want) {
			t.Errorf("no fault about %q in\n%s", want, text)
		}
	}
}

func TestLinkOutside(t *testing.T) {
	secret := filepath.Join(t.TempDir(), "secret.txt")
	if err := os.WriteFile(secret, []byte("secret"), 0o600); err != nil {
		t.Fatal(err)
	}
	_, folder := load(t, map[string]string{"docs/index.md": "# Home\n"})
	if err := os.Symlink(secret, filepath.Join(folder, "docs/link.txt")); err != nil {
		t.Skip(err)
	}
	s := again(t, folder)
	if len(s.Files) != 0 || !strings.Contains(messages(s), "outside") {
		t.Errorf("files %v, faults %s", s.Files, messages(s))
	}
}

func titles(items []*Group) []string {
	var result []string
	for _, item := range items {
		name := item.Title
		if item.Items != nil {
			name += "(" + strings.Join(titles(item.Items), " ") + ")"
		}
		result = append(result, name)
	}
	return result
}

func TestNavigation(t *testing.T) {
	files := map[string]string{
		"docs/index.md": "# Home\n", "docs/zoo.md": "# Zoo\n", "docs/apple.md": "# Apple\n",
		"docs/deep-dive/one.md": "# One\n", "docs/deep-dive/index.md": "# Dive\n", "docs/deep-dive/more/x.md": "# X\n",
	}
	s, _ := load(t, files)
	if got := strings.Join(titles(s.Nav), " "); got != "Home Apple Zoo Deep dive(Dive One More(X))" {
		t.Error(got)
	}
	order := []string{}
	for page := s.pages["index.md"]; page != nil; page = page.next {
		order = append(order, page.Title)
	}
	if strings.Join(order, " ") != "Home Apple Zoo Dive One X" {
		t.Error(order)
	}
	files["mkdocs.yml"] = "site_name: T\nnav:\n  - Start: index.md\n  - Fruit:\n      - apple.md\n      - Code: https://example.org\n"
	s, _ = load(t, files)
	if got := strings.Join(titles(s.Nav), " "); got != "Start Fruit(Apple Code)" {
		t.Error(got)
	}
	if notes := strings.Join(s.Notes, "\n"); !strings.Contains(notes, "zoo.md: the page is not in nav") {
		t.Error(notes)
	}
}

func TestFolderInNavigation(t *testing.T) {
	s, _ := load(t, map[string]string{
		"docs/index.md": "# Home\n", "docs/guide/index.md": "# Guide\n", "docs/guide/one.md": "# One\n", "docs/guide/deep/x.md": "# X\n",
		"mkdocs.yml": "site_name: T\nnav:\n  - index.md\n  - User guide: guide/\n  - \"\":\n      - guide/one.md\n      - guide/deep/x.md\n",
	})
	if got := strings.Join(titles(s.Nav), " "); got != "Home User guide(Guide One Deep(X)) One(One X)" || len(s.Faults) > 0 {
		t.Error(got, messages(s))
	}
	if page := s.pages["guide/one.md"]; page.groupTitle() != "User guide" || page.previous.Title != "Guide" {
		t.Error(page.groupTitle())
	}
}

func TestRawLinks(t *testing.T) {
	s, _ := load(t, map[string]string{
		"docs/index.md":     "# Home\n\n<a href=\"guide/one\">a</a> <a href=\"guide/one/\">b</a> <a href=\"guide/none/\">c</a>\n",
		"docs/guide/one.md": "# One\n\n<img src=\"../../a.png\" alt=\"A\"> <img src=\"../a.png\" alt=\"A\">\n", "docs/a.png": "png",
	})
	// The second picture has the address of the file, and becomes the address of the page.
	if html := s.pages["guide/one.md"].read.HTML; strings.Count(html, `src="../../a.png"`) != 2 {
		t.Error(html)
	}
	if text := messages(s); strings.Count(text, "\n") != 0 || !strings.Contains(text, "guide/none/") {
		t.Error(text)
	}
}

func TestPictures(t *testing.T) {
	s, _ := load(t, map[string]string{
		"docs/index.md": "# Home\n\n![a](https://img.example.org/a.svg) ![b](http://img.example.org/b.svg) ![c](https://other.example/c.svg)\n",
		"mkdocs.yml":    "site_name: T\nextra: {nodaic: {images: [img.example.org]}}\n",
	})
	if text := messages(s); strings.Count(text, "put the picture") != 2 || !strings.Contains(text, "add other.example") {
		t.Error(text)
	}
	html, err := s.Render(s.Pages[0])
	if err != nil || !strings.Contains(string(html), "img-src &#39;self&#39; https://img.example.org;") {
		t.Error(err, string(html)[:900])
	}
}

func TestExclude(t *testing.T) {
	s, _ := load(t, map[string]string{
		"docs/index.md": "# Home\n", "docs/drafts/a.md": "# A\n", "docs/b.draft.md": "# B\n", "docs/.hidden/c.md": "# C\n",
		"docs/keep/drafts/d.md": "# D\n",
		"mkdocs.yml":            "site_name: T\nexclude_docs: |\n  # a note\n  /drafts/\n  *.draft.md\n",
	})
	var names []string
	for _, page := range s.Pages {
		names = append(names, page.File)
	}
	if !slices.Equal(names, []string{"index.md", "keep/drafts/d.md"}) {
		t.Error(names)
	}
}

func TestWrite(t *testing.T) {
	s, folder := load(t, map[string]string{
		"docs/index.md": "# Home <x>\n", "docs/old/page.md": "# Old\n", "docs/a.txt": "text",
	})
	if err := s.Write(map[string][]byte{"assets/style.css": []byte("a{}")}); err != nil {
		t.Fatal(err)
	}
	out := filepath.Join(folder, "site")
	read := func(name string) string {
		content, err := os.ReadFile(filepath.Join(out, filepath.FromSlash(name)))
		if err != nil {
			return ""
		}
		return string(content)
	}
	home := read("index.html")
	for _, want := range []string{`<html lang="en" data-nd-look="paper"`, `<link rel="canonical" href="https://example.org/guide/"`, `src="./assets/client.js"`, `href="old/page/"`} {
		if !strings.Contains(home, want) {
			t.Errorf("no %s", want)
		}
	}
	if !strings.Contains(read("404.html"), `href="/guide/old/page/"`) {
		t.Error("the page for a wrong address needs complete addresses")
	}
	if !strings.Contains(read("sitemap.xml"), "<loc>https://example.org/guide/old/page/</loc>") || read("a.txt") != "text" || read("old/page.md") != "# Old\n" {
		t.Error("a file is missing")
	}

	// A file of a person in the folder stays, and an old page goes away.
	if err := os.WriteFile(filepath.Join(out, "own.txt"), []byte("own"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.Remove(filepath.Join(folder, "docs/old/page.md")); err != nil {
		t.Fatal(err)
	}
	if err := again(t, folder).Write(nil); err != nil {
		t.Fatal(err)
	}
	if read("own.txt") != "own" || read("old/page/index.html") != "" || read("index.html") == "" {
		t.Error("the wrong files are gone")
	}
	if _, err := os.Stat(filepath.Join(out, "old")); err == nil {
		t.Error("the empty folder is still there")
	}
}

func TestWriteKeepsAForeignFolder(t *testing.T) {
	s, folder := load(t, map[string]string{"docs/index.md": "# Home\n", "site/photo.jpg": "mine"})
	if err := s.Write(nil); err == nil || !strings.Contains(err.Error(), "did not write") {
		t.Error(err)
	}
	if _, err := os.Stat(filepath.Join(folder, "site/index.html")); err == nil {
		t.Error("it wrote into the folder")
	}
}

func TestSearch(t *testing.T) {
	s, _ := load(t, map[string]string{"docs/index.md": "# Home page\n\nÜbung and 日本 and `my_name`\n", "docs/two.md": "# Two\n\nhome\n"})
	parts := s.searchParts()
	var part map[string][][2]int
	if err := json.Unmarshal(parts["search/ho.json"], &part); err != nil {
		t.Fatal(err)
	}
	if hits := part["home"]; len(hits) != 2 || hits[0][0] != 0 || hits[0][1] <= hits[1][1] {
		t.Errorf("a title is more important than a text: %v", part)
	}
	for _, name := range []string{"search/pages.json", "search/my.json", "search/-fb.json"} {
		if parts[name] == nil {
			var names []string
			for name := range parts {
				names = append(names, name)
			}
			slices.Sort(names)
			t.Errorf("no %s in %v", name, names)
		}
	}
}

func TestLargeSite(t *testing.T) {
	files := map[string]string{"docs/index.md": "# Home\n"}
	for _, letter := range "abcdefghijklmnopqrstuvwxyz" {
		for _, second := range "abcdefghijklmnop" {
			files["docs/"+string(letter)+"/"+string(second)+".md"] = "# Page " + string(letter) + string(second) + "\n"
		}
	}
	s, _ := load(t, files)
	html, err := s.Render(s.pages["c/d.md"])
	if err != nil {
		t.Fatal(err)
	}
	// The pages of its own folder, and one link for each other folder.
	if links := strings.Count(string(html), "nd-nav-item"); links != 1+16+25 {
		t.Errorf("%d links", links)
	}
	if !strings.Contains(string(html), `aria-current="page" class="nd-nav-item nd"><span class="nd-nav-text nd">Page cd<`) {
		t.Error("the page itself is not marked")
	}
}
