package markdown

import (
	"bytes"
	"html"
	"regexp"
	"strings"
)

var (
	// allowedTags are the elements of raw HTML that stay. The site has no script, style or frame from a page.
	allowedTags = set(`a abbr address article aside audio b bdi bdo big blockquote br caption center cite code col
		colgroup data dd del details dfn div dl dt em fieldset figcaption figure footer h1 h2 h3 h4 h5 h6 header hgroup
		hr i img input ins kbd label legend li main mark menu meter nav ol p picture pre progress q rp rt ruby s samp
		section small source span strike strong sub summary sup table tbody td tfoot th thead time tr track tt u ul var
		video wbr`)
	// droppedTags go away with all that is in them.
	droppedTags = set("applet canvas embed frameset iframe math noscript object script select style svg template textarea title")
	// commonAttributes can be on each element. `data-` and `aria-` are possible too.
	commonAttributes = set("id class title lang dir role hidden tabindex align width height translate itemprop itemscope itemtype")
	tagAttributes    = map[string]map[string]bool{
		"a":          set("href target rel name download hreflang type"),
		"audio":      set("src controls loop muted preload autoplay"),
		"blockquote": set("cite"),
		"br":         set("clear"),
		"col":        set("span"),
		"colgroup":   set("span"),
		"data":       set("value"),
		"del":        set("cite datetime"),
		"details":    set("open name"),
		"img":        set("src alt loading decoding"),
		"input":      set("type checked disabled"),
		"ins":        set("cite datetime"),
		"label":      set("for"),
		"li":         set("value"),
		"meter":      set("value min max low high optimum"),
		"ol":         set("start type reversed"),
		"progress":   set("value max"),
		"q":          set("cite"),
		"source":     set("src srcset type media sizes"),
		"table":      set("border cellpadding cellspacing summary"),
		"td":         set("colspan rowspan headers valign scope abbr nowrap"),
		"th":         set("colspan rowspan headers valign scope abbr nowrap"),
		"time":       set("datetime"),
		"tr":         set("valign"),
		"track":      set("src kind srclang label default"),
		"ul":         set("type"),
		"video":      set("src controls loop muted preload autoplay playsinline poster"),
	}
	addressAttributes = set("href src poster cite")
	safeName          = regexp.MustCompile(`^(?:data|aria)-[a-z0-9_.-]+$`)
)

// safeAddress is true if the address cannot run code. A browser ignores spaces and control characters in the
// protocol, so `java\tscript:` runs.
func safeAddress(address string, image bool) bool {
	bare := strings.Map(func(r rune) rune {
		if r <= ' ' || r >= 0x7f && r <= 0x9f {
			return -1
		}
		return r
	}, address)
	scheme, _, ok := strings.Cut(bare, ":")
	if !ok || !isScheme(scheme) {
		return true
	}
	switch strings.ToLower(scheme) {
	case "data":
		// A browser does not run a script in a picture.
		return image && len(bare) > 11 && strings.EqualFold(bare[:11], "data:image/")
	case "http", "https":
		return true
	case "mailto", "tel", "ftp":
		return !image
	}
	return false
}

func decode(text string) string {
	if strings.IndexByte(text, '&') < 0 {
		return text
	}
	return html.UnescapeString(text)
}

type openTag struct {
	name  string
	block bool
	// framed is true for a table in the frame of Nodaic.
	framed bool
}

const (
	tableStart = `<div class="nd-table nd">`
	noCaption  = `<caption class="nd-hidden nd">Data</caption>`
)

// head looks into a raw table. It is true if the table has a head, and `caption` if it has a caption.
func head(rest []byte) (found, caption bool) {
	rest = rest[:min(len(rest), 1<<14)]
	for {
		i := bytes.IndexByte(rest, '<')
		if i < 0 {
			return found, caption
		}
		rest = rest[i+1:]
		word := strings.ToLower(string(rest[:min(len(rest), 7)]))
		switch {
		case strings.HasPrefix(word, "th"):
			found = true
		case word == "caption":
			caption = true
		case strings.HasPrefix(word, "/table"), strings.HasPrefix(word, "table"):
			return found, caption
		}
	}
}

const maxOpenTags = 256

// tag writes a tag of raw HTML if it is allowed. An end tag needs its start tag in the same part of the page, so raw
// HTML cannot close an element of the frame.
func (w *writer) tag(source []byte, t tag, line func() int) {
	if w.dropped != "" {
		if t.name == w.dropped {
			if t.close {
				w.undrop()
			}
		}
		return
	}
	if t.close {
		if t.name == "br" || t.name == "p" && !w.isOpen("p") {
			return
		}
		if w.isOpen(t.name) {
			for {
				last := w.open[len(w.open)-1]
				w.closeLast()
				if last.name == t.name {
					break
				}
			}
		}
		return
	}
	if droppedTags[t.name] {
		w.issue(line(), "The element %s is not possible in a page. It is removed.", t.name)
		if !t.single && !voidTags[t.name] {
			w.drop(t.name)
		}
		return
	}
	if !allowedTags[t.name] {
		w.issue(line(), "The element %s is not possible in a page. Only its text stays.", t.name)
		return
	}
	attributes := readAttributes(source[t.attrs:t.end])
	if t.name == "input" {
		// Only a check mark is possible, and it cannot change.
		if kind, _ := attributes.get("type"); !strings.EqualFold(kind, "checkbox") {
			w.issue(line(), "Only an input of type checkbox is possible in a page. This one is removed.")
			return
		}
		if _, ok := attributes.get("disabled"); !ok {
			attributes.set("disabled", "")
		}
	}
	if voidTags[t.name] {
		w.start(t.name, attributes, line)
		w.html("/>")
		if t.name == "br" || t.name == "hr" {
			w.space()
		}
		return
	}
	if len(w.open) >= maxOpenTags {
		w.issue(line(), "Close the raw HTML elements. Too many are open.")
		return
	}
	block := blockTags[t.name]
	if block {
		w.space()
	}
	framed, caption := false, false
	if t.name == "table" && !t.single {
		if framed, caption = head(source[t.end:]); framed {
			w.html(tableStart)
		}
	}
	w.start(t.name, attributes, line)
	w.html(">")
	if framed && !caption {
		w.html(noCaption)
	}
	w.HasTitle = w.HasTitle || t.name == "h1"
	if t.single {
		// A browser does not know `<div/>`, but Python-Markdown writes it as it is, so it opens the element.
		if block {
			w.html("</" + t.name + ">")
			return
		}
	}
	w.open = append(w.open, openTag{t.name, block, framed})
}

func (w *writer) isOpen(name string) bool {
	for i := len(w.open) - 1; i >= w.floor; i-- {
		if w.open[i].name == name {
			return true
		}
	}
	return false
}

func (w *writer) closeLast() {
	last := w.open[len(w.open)-1]
	w.open = w.open[:len(w.open)-1]
	w.html("</" + last.name + ">")
	if last.framed {
		w.html("</div>")
	}
	if last.block || last.name == "td" {
		w.space()
	}
}

// start writes `<name` and the attributes that are allowed.
func (w *writer) start(name string, a *attributes, line func() int) {
	w.html("<" + name)
	w.attributes(name, a, line)
}

func (w *writer) attributes(name string, a *attributes, line func() int) {
	if a == nil {
		return
	}
	if a.id != "" {
		w.attribute("id", a.id)
		w.IDs = append(w.IDs, a.id)
	}
	w.classes("", a.classes)
	var seen [16]string
	count := 0
next:
	for _, p := range a.pairs {
		key, value := strings.ToLower(p.name), p.value
		if key == "markdown" || key == "data-toc-label" {
			continue
		}
		for _, old := range seen[:min(count, len(seen))] {
			if old == key {
				continue next
			}
		}
		if !commonAttributes[key] && !tagAttributes[name][key] && !safeName.MatchString(key) {
			if key == "style" || strings.HasPrefix(key, "on") || a.raw {
				w.issue(line(), "The attribute %s of %s is not possible in a page. It is removed.", key, name)
			}
			continue
		}
		if key == "srcset" {
			for _, part := range strings.Split(value, ",") {
				if !safeAddress(strings.TrimSpace(part), true) {
					w.issue(line(), "Use an HTTP or a local address in srcset.")
					continue next
				}
			}
		}
		if addressAttributes[key] {
			address, ok := w.address(value, name != "a", a.raw, line)
			if !ok {
				continue
			}
			value = address
		}
		if count < len(seen) {
			seen[count] = key
		}
		count++
		w.attribute(key, value)
		if name == "img" && key == "src" {
			w.scheme(p.value)
		}
		if key == "id" || key == "name" && name == "a" {
			w.IDs = append(w.IDs, value)
		}
	}
	if name == "a" {
		if target, _ := a.get("target"); target != "" {
			if _, ok := a.get("rel"); !ok {
				w.attribute("rel", "noopener noreferrer")
			}
		}
	}
}

// classes writes the classes. A button of Material becomes a button of Nodaic.
func (w *writer) classes(own string, classes []string) {
	button, variant := false, "secondary"
	var kept []string
	if own != "" {
		kept = append(kept, own)
	}
	for _, class := range classes {
		switch class {
		case "md-button":
			button = true
			kept = append(kept, "nd-button")
		case "md-button--primary":
			variant = "primary"
		case "":
		default:
			kept = append(kept, class)
		}
	}
	if len(kept) > 0 {
		w.attribute("class", strings.Join(kept, " "))
	}
	if button {
		w.attribute("data-variant", variant)
		w.attribute("data-size", "medium")
	}
}

// scheme marks a picture that is only for one color scheme. Material reads this from the end of the address.
func (w *writer) scheme(address string) {
	switch {
	case strings.HasSuffix(address, "#only-light"), strings.HasSuffix(address, "#gh-light-mode-only"):
		w.attribute("data-scheme", "light")
	case strings.HasSuffix(address, "#only-dark"), strings.HasSuffix(address, "#gh-dark-mode-only"):
		w.attribute("data-scheme", "dark")
	}
}

// address gives the address for the page, or false if there is none.
func (w *writer) address(address string, image, raw bool, line func() int) (string, bool) {
	address = strings.TrimSpace(address)
	if strings.Contains(address, "{{") || strings.Contains(address, "{%") {
		// The address is not known, so no advice about it is correct.
		if !w.template {
			w.template = true
			w.issue(line(), "Write the text in place of %s. Only a Python extension or plugin can fill it in.", address)
		}
		return address, safeAddress(address, image)
	}
	if !safeAddress(address, image) {
		w.issue(line(), "This address is removed: use an HTTP, HTTPS, email or local address.")
		return "", false
	}
	hook := w.hooks.Link
	if raw && w.hooks.RawLink != nil {
		hook = w.hooks.RawLink
	}
	if hook != nil && !(image && strings.HasPrefix(strings.ToLower(address), "data:")) {
		result, err := hook(address, image)
		if err != nil {
			w.issue(line(), "%s", err)
			return address, true
		}
		return result, safeAddress(result, image)
	}
	return address, true
}
