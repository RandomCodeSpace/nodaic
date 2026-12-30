package site

import (
	"fmt"
	"path"
	"sort"
	"strings"

	"github.com/RandomCodeSpace/nodaic/cli/internal/config"
)

// Group is a part of the navigation: a group of pages, one page, or a link to a different site.
type Group struct {
	Title string
	Page  *Page
	URL   string
	Items []*Group
	up    *Group
}

// first is the page that a closed group opens.
func (g *Group) first() *Page {
	if g.Page != nil {
		return g.Page
	}
	for _, item := range g.Items {
		if page := item.first(); page != nil {
			return page
		}
	}
	return nil
}

func (s *Site) navigation() {
	if s.Config.Nav != nil {
		s.Nav = s.fromConfig(s.Config.Nav, nil)
	} else {
		s.Nav = s.fromFolders()
	}
	var last *Page
	var walk func(items []*Group)
	walk = func(items []*Group) {
		for _, item := range items {
			if item.Page != nil && item.Page.group == nil {
				item.Page.group = item
				if last != nil {
					last.next, item.Page.previous = item.Page, last
				}
				last = item.Page
			}
			walk(item.Items)
		}
	}
	walk(s.Nav)
	if s.Config.Nav != nil {
		for _, page := range s.Pages {
			if page.group == nil {
				s.Notes = append(s.Notes, page.File+": the page is not in nav, so a reader finds it only with the search.")
			}
		}
	}
}

func (s *Site) fromConfig(entries []config.Entry, up *Group) []*Group {
	var result []*Group
	for _, entry := range entries {
		group := &Group{Title: entry.Title, up: up}
		switch {
		case entry.Items != nil:
			group.Items = s.fromConfig(entry.Items, group)
		case strings.Contains(entry.Path, "://") || strings.HasPrefix(entry.Path, "mailto:"):
			group.URL = entry.Path
		default:
			name := strings.TrimPrefix(path.Clean(entry.Path), "/")
			if folder := s.folder(name); folder != nil && strings.HasSuffix(entry.Path, "/") {
				// A folder, as with the plugin literate-nav
				group.Items = folder.Items
				if group.Title == "" {
					group.Title = folder.Title
				}
				for _, item := range group.Items {
					item.up = group
				}
				break
			}
			group.Page = s.pages[name]
			if group.Page == nil {
				s.fault("mkdocs.yml", 0, fmt.Sprintf("nav has %s, but this file does not exist.", entry.Path))
				continue
			}
			if group.Title == "" {
				group.Title = group.Page.Title
			}
		}
		if group.Title == "" {
			group.Title = group.URL
			// With navigation.indexes of Material, a group has the name of its first page.
			if first := group.first(); first != nil {
				group.Title = first.Title
			}
		}
		result = append(result, group)
	}
	return result
}

// fromFolders makes the navigation as MkDocs does: the index first, then the files, then the folders. `order` in the
// front matter changes the order.
func (s *Site) fromFolders() []*Group { return s.groups()["."].Items }

// folder gives the group of one folder, or nil.
func (s *Site) folder(name string) *Group { return s.groups()[name] }

func (s *Site) groups() map[string]*Group {
	top := &Group{}
	folders := map[string]*Group{".": top}
	var folder func(name string) *Group
	folder = func(name string) *Group {
		if group := folders[name]; group != nil {
			return group
		}
		up := folder(path.Dir(name))
		group := &Group{Title: titleOf(name + ".md"), up: up}
		if up == top {
			group.up = nil
		}
		up.Items = append(up.Items, group)
		folders[name] = group
		return group
	}
	for _, page := range s.Pages {
		group := folder(path.Dir(page.File))
		item := &Group{Title: page.Title, Page: page, up: group}
		if group == top {
			item.up = nil
		}
		group.Items = append(group.Items, item)
	}
	for _, group := range folders {
		// The place of each item, one time, because a comparison runs often.
		keys := make(map[*Group]string, len(group.Items))
		for _, item := range group.Items {
			page, kind := item.Page, 1
			switch {
			case page == nil:
				page, kind = item.first(), 2
			case page.isIndex():
				kind = 0
			}
			order := 1 << 30
			if page != nil {
				order = page.order
			}
			if item.Page == nil {
				order = 1 << 30
			}
			keys[item] = fmt.Sprintf("%d %010d %s", kind, order, strings.ToLower(name(item)))
		}
		sort.SliceStable(group.Items, func(i, j int) bool { return keys[group.Items[i]] < keys[group.Items[j]] })
	}
	return folders
}

func name(group *Group) string {
	if group.Page != nil {
		return path.Base(group.Page.File)
	}
	return group.Title
}

// Line is one line of the navigation in a page.
type Line struct {
	ID    int
	Title string
	URL   string
	// Here is the page itself. Open is a group with the page in it.
	Here, Open bool
	// Group is a closed group: a link to its first page.
	Group bool
	Items []Line
}

// Up to this number of pages, each page has the complete navigation. In a larger site, a page has only the groups on
// its way, because the size of the site would grow with the square of its pages.
const complete = 300

func (s *Site) lines(page *Page) []Line {
	way := map[*Group]bool{}
	if page != nil && page.group != nil {
		for group := page.group; group != nil; group = group.up {
			way[group] = true
		}
	}
	from := ""
	if page != nil {
		from = page.Path
	}
	all := len(s.Pages) <= complete
	var lines func(title string, items []*Group) []Line
	lines = func(title string, items []*Group) []Line {
		result := make([]Line, 0, len(items))
		for _, item := range items {
			line := Line{Title: item.Title, URL: item.URL}
			switch {
			case item.Page != nil:
				// "Chat" below "Chat" says nothing.
				if item.Title == title {
					line.Title = "Overview"
				}
				line.URL, line.Here = relative(from, item.Page.Path), item.Page == page
			case item.Items != nil && (all || way[item]):
				line.Open, line.Items = way[item], lines(item.Title, item.Items)
			case item.Items != nil:
				first := item.first()
				if first == nil {
					continue
				}
				line.URL, line.Group = relative(from, first.Path), true
			}
			result = append(result, line)
		}
		return result
	}
	// The pages at the top have no group of their own.
	guide := Line{Title: "Guide"}
	var result []Line
	for _, line := range lines("", s.Nav) {
		if line.Items == nil {
			guide.Items = append(guide.Items, line)
			continue
		}
		result = append(result, line)
	}
	if guide.Items != nil {
		result = append([]Line{guide}, result...)
	}
	for i := range result {
		result[i].ID = i
	}
	return result
}

// groupTitle is the small text above the title of a page.
func (p *Page) groupTitle() string {
	if p.group == nil || p.group.up == nil {
		return ""
	}
	return p.group.up.Title
}
