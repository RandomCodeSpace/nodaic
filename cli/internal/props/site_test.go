package props

import (
	"encoding/json"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strings"
	"sync"
	"testing"
)

const root = "../../../packages"

func TestSources(t *testing.T) {
	dirs, err := filepath.Glob(root + "/*/src")
	if err != nil || len(dirs) == 0 {
		t.Fatalf("package sources: %v", err)
	}
	for _, dir := range dirs {
		err := filepath.WalkDir(dir, func(path string, e os.DirEntry, err error) error {
			if err != nil {
				return err
			}
			if !e.IsDir() && (strings.HasSuffix(path, ".ts") || strings.HasSuffix(path, ".tsx")) {
				b, err := os.ReadFile(path)
				if err != nil {
					return err
				}
				if _, err := parse(path, string(b)); err != nil {
					t.Error(err)
				}
			}
			return nil
		})
		if err != nil {
			t.Fatal(err)
		}
	}
}

// Check that the fixture covers every table linked by the site.
func TestCoverage(t *testing.T) {
	tables := site(t)
	links := regexp.MustCompile(`(?m)^\[[^]\n]+\]\(([^()\n]+\.tsx?#\w+)\)$`)
	err := filepath.WalkDir("../../../site/docs", func(path string, e os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if e.IsDir() || !strings.HasSuffix(path, ".md") {
			return nil
		}
		b, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		for i, part := range strings.Split(string(b), "```") {
			if i%2 != 0 {
				continue
			}
			for _, link := range links.FindAllStringSubmatch(part, -1) {
				rel, err := filepath.Rel(root, filepath.Join(filepath.Dir(path), link[1]))
				if err != nil {
					return err
				}
				key := filepath.ToSlash(rel)
				if _, ok := tables[key]; !ok {
					t.Errorf("missing fixture for %s", key)
				}
				tables[key] = nil
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	for key, rows := range tables {
		if rows != nil {
			t.Errorf("unused fixture for %s", key)
		}
	}
}

// Generated once with properties(file, name, packages) in packages/docs/src/props.ts.
// The old " (required)" suffix is a boolean here.
func site(tb testing.TB) map[string][]Property {
	b, err := os.ReadFile("testdata/site.json")
	if err != nil {
		tb.Fatal(err)
	}
	var tables map[string][]Property
	if err = json.Unmarshal(b, &tables); err != nil {
		tb.Fatal(err)
	}
	return tables
}

func TestSite(t *testing.T) {
	for key, want := range site(t) {
		path, name, _ := strings.Cut(key, "#")
		got, err := Read(root, path, name)
		if err != nil {
			t.Error(key, err)
			continue
		}
		if !slices.Equal(got, want) {
			t.Errorf("%s: %d rows, want %d", key, len(got), len(want))
			for i, p := range got {
				if i >= len(want) {
					break
				}
				if p != want[i] {
					t.Logf("%+v, want %+v", p, want[i])
					break
				}
			}
		}
	}
}

func BenchmarkAllTables(b *testing.B) {
	render := Tables(root)
	var names [][2]string
	for key := range site(b) {
		file, name, _ := strings.Cut(key, "#")
		names = append(names, [2]string{file, name})
	}
	workers := runtime.GOMAXPROCS(0)
	for b.Loop() {
		var wg sync.WaitGroup
		for i := range workers {
			wg.Go(func() {
				for j := i; j < len(names); j += workers {
					if _, err := render(names[j][0], names[j][1]); err != nil {
						b.Error(err)
					}
				}
			})
		}
		wg.Wait()
	}
}
