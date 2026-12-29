package config

import (
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func write(t *testing.T, folder, name, text string) string {
	t.Helper()
	file := filepath.Join(folder, name)
	if err := os.WriteFile(file, []byte(text), 0o600); err != nil {
		t.Fatal(err)
	}
	return file
}

func TestMaterialSite(t *testing.T) {
	folder := t.TempDir()
	t.Setenv("SITE", "https://example.org/guide")
	file := write(t, folder, "mkdocs.yml", `
site_name: Acme
site_url: !ENV [SITE, "https://example.net/"]
repo_url: https://github.com/acme/app
edit_uri: edit/main/docs/
theme:
  name: material
  language: de
  logo: images/logo.svg
  custom_dir: overrides
  palette:
    - scheme: default
      toggle: { icon: material/weather-sunny, name: Dark }
    - scheme: slate
markdown_extensions:
  - admonition
  - toc:
      permalink: true
  - pymdownx.tabbed: { alternate_style: true }
  - pymdownx.superfences:
      custom_fences:
        - name: mermaid
          class: mermaid
          format: !!python/name:pymdownx.superfences.fence_code_format
  - pymdownx.emoji:
      emoji_index: !!python/name:material.extensions.emoji.twemoji
      options:
        custom_icons: [overrides/icons]
  - abbr:
  - pymdownx.keys:
      key_map: { any: Any key }
  - pymdownx.blocks.tab:
      slugify: !!python/object/apply:pymdownx.slugs.slugify
        kwds:
          case: lower
plugins:
  - search
  - git-revision-date
nav:
  - index.md
  - Guide:
      - First steps: guide/first.md
      - Deep:
          - guide/deep/one.md
  - Source: https://github.com/acme/app
extra:
  nodaic: { look: transit }
`)
	c, err := Load(file)
	if err != nil {
		t.Fatal(err)
	}
	if c.Base() != "/guide" || c.URL.Host != "example.org" {
		t.Errorf("address %v", c.URL)
	}
	if c.Edit != "https://github.com/acme/app/edit/main/docs" || c.Language != "de" || c.Logo != "images/logo.svg" {
		t.Errorf("%q %q %q", c.Edit, c.Language, c.Logo)
	}
	if c.Nodaic.Look != "transit" || c.Nodaic.Scheme != "system" {
		t.Errorf("%+v", c.Nodaic)
	}
	want := []Entry{
		{Path: "index.md"},
		{Title: "Guide", Items: []Entry{
			{Title: "First steps", Path: "guide/first.md"},
			{Title: "Deep", Items: []Entry{{Path: "guide/deep/one.md"}}},
		}},
		{Title: "Source", Path: "https://github.com/acme/app"},
	}
	if !reflect.DeepEqual(c.Nav, want) {
		t.Errorf("nav %+v", c.Nav)
	}
	if c.Extensions["toc"]["permalink"] != true || c.Extensions["admonition"] == nil {
		t.Errorf("extensions %+v", c.Extensions)
	}
	if c.Extensions["pymdownx.emoji"]["options"] == nil {
		t.Errorf("a line after a Python name is lost: %+v", c.Extensions["pymdownx.emoji"])
	}
	if c.Extensions["pymdownx.keys"]["key_map"].(map[string]any)["any"] != "Any key" || c.Extensions["abbr"] == nil {
		t.Errorf("a map with one line is not a map: %+v", c.Extensions["pymdownx.keys"])
	}
	notes := strings.Join(c.Notes, "\n")
	for _, part := range []string{"custom_dir", "git-revision-date"} {
		if !strings.Contains(notes, part) {
			t.Errorf("no note about %s in %s", part, notes)
		}
	}
}

func TestInherit(t *testing.T) {
	folder := t.TempDir()
	write(t, folder, "base.yml", "site_name: Base\ntheme:\n  name: material\n  language: fr\nplugins: [search]\n")
	c, err := Load(write(t, folder, "mkdocs.yml", "INHERIT: base.yml\nsite_name: Own\ntheme:\n  logo: a.svg\n"))
	if err != nil {
		t.Fatal(err)
	}
	if c.Name != "Own" || c.Language != "fr" || c.Logo != "a.svg" {
		t.Errorf("%q %q %q", c.Name, c.Language, c.Logo)
	}
}

func TestFaults(t *testing.T) {
	for text, want := range map[string]string{
		"site_url: https://example.org":                                      "add site_name",
		"site_name: A\nnav:\n  - A:":                                         `"A" has no page`,
		"site_name: A\nstrict: maybe":                                        "strict must be true or false",
		"site_name: A\nsite_dir: .":                                          "site_dir must not",
		"site_name: A\nsite_dir: docs/out":                                   "site_dir must not",
		"site_name: [":                                                       "mkdocs.yml",
		"site_name: A\nextra: {nodaic: {look: purple}}":                      "must be paper or transit",
		"site_name: A\nextra: {nodaic: {images: ['*.example.org']}}":         "must be the name of a server",
		"site_name: A\nextra: {nodaic: {images: [\"a.org; script-src *\"]}}": "must be the name of a server",
		"INHERIT: mkdocs.yml\nsite_name: A":                                  "too many files",
	} {
		_, err := Load(write(t, t.TempDir(), "mkdocs.yml", text))
		if err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("%q: got %v, want %q", text, err, want)
		}
	}
}
