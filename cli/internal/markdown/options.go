package markdown

import (
	"fmt"
	"slices"
	"strconv"
	"strings"
)

// delimiter is how a mark such as `**` works.
type delimiter struct {
	// one and two are the elements for one and for two characters. An empty one does not exist.
	one, two string
	// smart is for whole words only.
	smart bool
	// punctuation is the rule of CommonMark for a mark next to punctuation.
	punctuation bool
	noSpace     bool
}

type config struct {
	unknown []string

	annotate, callouts, keepPeriod bool
	smarty                         *smarty
	progress                       bool

	attrs, defs, abbr, footnotes, mdInHTML, sane, breaks, saneHeadings  bool
	admonition, details, superfences, tabbed, tasks, keys, camelKeys    bool
	critic, emoji, magiclink, hideProtocol, inlineCode, math, smartMath bool
	snippets, dedentSnippets, numberLines                               bool

	plainLanguage string
	criticMode    string
	appendFiles   []string
	keyNames      map[string]string
	keySeparator  string
	glossary      map[string]string
	symbols       map[string]bool
	forms         map[string]form
	htmlModes     map[string]string
	figures       figures
	delimiters    [128]*delimiterRule
	escapes       [128]bool

	tocMarker, tocTitle, separator string
	unicodeIDs, keepCase           bool
	permalink, permalinkTitle      string
	baseLevel, tocTop, tocBottom   int
}

type settings map[string]any

func (s settings) flag(name string, standard bool) bool {
	switch v := s[name].(type) {
	case bool:
		return v
	case string:
		b, err := strconv.ParseBool(strings.ToLower(v))
		return err == nil && b || err != nil && v != ""
	}
	return standard
}

func (s settings) text(name, standard string) string {
	if v, ok := s[name].(string); ok {
		return v
	}
	return standard
}

func (s settings) number(name string, standard int) int {
	// Each reader of YAML has its own type for a number.
	if n, err := strconv.Atoi(fmt.Sprint(s[name])); err == nil {
		return n
	}
	return standard
}

func (s settings) pairs(name string) map[string]string {
	result := map[string]string{}
	if m, ok := s[name].(map[string]any); ok {
		for key, value := range m {
			result[key] = fmt.Sprint(value)
		}
	}
	return result
}

// names of extensions that need no work: always on, or without an effect here.
var quiet = []string{"toc", "tables", "fenced_code", "meta", "codehilite", "pymdownx.highlight", "github-callouts"}

func configure(extensions map[string]map[string]any) config {
	on := map[string]settings{"toc": {}}
	for name, options := range extensions {
		name = strings.TrimPrefix(name, "markdown.extensions.")
		on[name] = options
		var bundle []string
		switch name {
		case "extra":
			bundle = []string{"abbr", "attr_list", "def_list", "footnotes", "md_in_html"}
		case "pymdownx.extra":
			bundle = []string{"pymdownx.betterem", "pymdownx.superfences", "abbr", "attr_list", "def_list", "footnotes", "md_in_html"}
		}
		for _, part := range bundle {
			if _, ok := on[part]; ok {
				continue
			}
			on[part] = settings{}
			// The options of a bundle have the names of its parts.
			for _, key := range []string{part, "markdown.extensions." + part} {
				if inner, ok := options[key].(map[string]any); ok {
					on[part] = inner
				}
			}
		}
	}

	c := config{symbols: map[string]bool{}}
	for _, char := range "\\`*_{}[]()>#+-.!|" {
		c.escapes[char] = true
	}
	c.delimiters['*'] = &delimiterRule{delimiter: delimiter{one: "em", two: "strong"}, char: '*'}
	c.delimiters['_'] = &delimiterRule{delimiter: delimiter{one: "em", two: "strong", smart: true}, char: '_'}

	toggles := map[string]*bool{
		"attr_list": &c.attrs, "def_list": &c.defs, "abbr": &c.abbr, "footnotes": &c.footnotes,
		"md_in_html": &c.mdInHTML, "sane_lists": &c.sane, "nl2br": &c.breaks, "admonition": &c.admonition,
		"pymdownx.saneheaders": &c.saneHeadings, "pymdownx.details": &c.details,
		"pymdownx.superfences": &c.superfences, "pymdownx.tabbed": &c.tabbed, "pymdownx.tasklist": &c.tasks,
		"pymdownx.keys": &c.keys, "pymdownx.critic": &c.critic, "pymdownx.emoji": &c.emoji,
		"pymdownx.magiclink": &c.magiclink, "pymdownx.inlinehilite": &c.inlineCode,
		"pymdownx.arithmatex": &c.math, "pymdownx.snippets": &c.snippets,
		"callouts": &c.callouts, "pymdownx.progressbar": &c.progress,
	}
	for name, s := range on {
		if toggle, ok := toggles[name]; ok {
			*toggle = true
		}
		switch name {
		case "abbr":
			c.glossary = s.pairs("glossary")
		case "codehilite", "pymdownx.highlight":
			c.numberLines = c.numberLines || s.flag("linenums", false)
		case "toc":
			c.toc(s)
		case "pymdownx.betterem":
			smart := s.text("smart_enable", "underscore")
			punctuation := s.flag("punctuation", true)
			for char, name := range map[byte]string{'*': "asterisk", '_': "underscore"} {
				c.delimiters[char] = &delimiterRule{char: char, delimiter: delimiter{
					one: "em", two: "strong", smart: smart == "all" || smart == name, punctuation: punctuation}}
			}
		case "pymdownx.mark":
			c.delimiter('=', delimiter{two: "mark", smart: s.flag("smart_mark", false), punctuation: s.flag("punctuation", true)})
		case "pymdownx.caret":
			c.pair('^', s, "insert", "ins", "superscript", "sup")
		case "pymdownx.tilde":
			c.pair('~', s, "delete", "del", "subscript", "sub")
		case "pymdownx.critic":
			c.criticMode = s.text("mode", "view")
		case "pymdownx.magiclink":
			c.hideProtocol = s.flag("hide_protocol", false)
		case "pymdownx.inlinehilite":
			c.plainLanguage = s.text("style_plain_text", "")
		case "pymdownx.arithmatex":
			c.smartMath = s.flag("smart_dollar", true)
			c.escapes['$'] = true
		case "pymdownx.keys":
			c.escapes['+'] = true
			c.camelKeys = s.flag("camel_case", false)
			c.keySeparator = s.text("separator", "+")
			c.keyNames = s.pairs("key_map")
		case "pymdownx.smartsymbols":
			for _, symbol := range []string{"trademark", "copyright", "registered", "plusminus", "arrows", "notequal",
				"fractions", "ordinal_numbers", "care_of"} {
				c.symbols[symbol] = s.flag(symbol, true)
			}
		case "pymdownx.snippets":
			c.dedentSnippets = s.flag("dedent_subsections", false)
			if files, ok := s["auto_append"].([]any); ok {
				for _, file := range files {
					c.appendFiles = append(c.appendFiles, fmt.Sprint(file))
				}
			}
		case "pymdownx.blocks.admonition", "pymdownx.blocks.details", "pymdownx.blocks.tab", "pymdownx.blocks.definition",
			"pymdownx.blocks.html", "pymdownx.blocks.caption":
			c.slashForms(strings.TrimPrefix(name, "pymdownx.blocks."), s)
		case "callouts", "markdown_callouts":
			c.callouts, c.keepPeriod = true, !s.flag("strip_period", true)
		case "smarty":
			c.smarty = newSmarty(s)
			c.escapes['"'], c.escapes['\''] = true, true
		case "extra", "pymdownx.extra":
		default:
			if _, ok := toggles[name]; !ok && !slices.Contains(quiet, name) {
				c.unknown = append(c.unknown, name)
			}
		}
	}
	slices.Sort(c.unknown)
	return c
}

func (c *config) delimiter(char byte, d delimiter) {
	c.escapes[char] = true
	c.delimiters[char] = &delimiterRule{delimiter: d, char: char}
}

func (c *config) pair(char byte, s settings, twoName, two, oneName, one string) {
	d := delimiter{smart: s.flag("smart_"+twoName, false), noSpace: s.flag("no_space", true)}
	if s.flag(twoName, true) {
		d.two = two
	}
	if s.flag(oneName, true) {
		d.one = one
		c.escapes[' '] = c.escapes[' '] || d.noSpace
	}
	d.punctuation = s.flag("punctuation", d.one == "")
	if d.one+d.two != "" {
		c.delimiter(char, d)
	}
}

func (c *config) toc(s settings) {
	c.tocMarker = s.text("marker", "[TOC]")
	c.tocTitle = s.text("title", "")
	c.separator = s.text("separator", "-")
	c.baseLevel = max(s.number("baselevel", 1), 1)
	c.tocTop, c.tocBottom = 1, 6
	if top, bottom, ok := strings.Cut(s.text("toc_depth", ""), "-"); ok {
		c.tocTop, _ = strconv.Atoi(top)
		c.tocBottom, _ = strconv.Atoi(bottom)
	} else {
		c.tocBottom = s.number("toc_depth", 6)
	}
	c.permalinkTitle = s.text("permalink_title", "Permanent link")
	if link, ok := s["permalink"].(string); ok && link != "" && link != "true" && link != "false" {
		c.permalink = link
	} else if s.flag("permalink", false) {
		c.permalink = "¶"
	}
	// The value is a function of Python, and only a part of its name can be here. Each function that people use, other
	// than the standard one, keeps the letters of all languages.
	if slug := s["slugify"]; slug != nil {
		name := fmt.Sprint(slug)
		c.unicodeIDs = !strings.HasSuffix(name, "toc.slugify")
		_, plain := slug.(string)
		c.keepCase = (!plain || strings.Contains(name, "cased")) && !strings.Contains(name, "lower") && !strings.Contains(name, "fold")
	}
}
