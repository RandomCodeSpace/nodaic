package props

import (
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"testing"

	"github.com/RandomCodeSpace/nodaic/cli/internal/input"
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
				b, err := input.Read(path)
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

// tables gives the file and the type of each property table in the documentation of Nodaic.
func tables(tb testing.TB) [][2]string {
	links := regexp.MustCompile(`(?m)^\[[^]\n]+\]\(([^()\n]+\.tsx?)#(\w+)\)$`)
	var result [][2]string
	err := filepath.WalkDir("../../../site/docs", func(path string, e os.DirEntry, err error) error {
		if err != nil || e.IsDir() || !strings.HasSuffix(path, ".md") {
			return err
		}
		b, err := input.Read(path)
		if err != nil {
			return err
		}
		for i, part := range strings.Split(string(b), "```") {
			if i%2 != 0 {
				continue
			}
			for _, link := range links.FindAllStringSubmatch(part, -1) {
				file, err := filepath.Rel(root, filepath.Join(filepath.Dir(path), link[1]))
				if err != nil {
					return err
				}
				result = append(result, [2]string{file, link[2]})
			}
		}
		return nil
	})
	if err != nil {
		tb.Fatal(err)
	}
	return result
}

// Each table of the site must have rows, and each row a type.
func TestSite(t *testing.T) {
	all := tables(t)
	if len(all) < 140 {
		t.Fatalf("only %d tables", len(all))
	}
	for _, table := range all {
		rows, err := Read(root, table[0], table[1])
		if err != nil {
			t.Error(err)
		}
		for _, row := range rows {
			if row.Name == "" || row.Type == "" {
				t.Errorf("%s#%s: %+v", table[0], table[1], row)
			}
		}
	}
}

func BenchmarkAllTables(b *testing.B) {
	render := Tables(root)
	names := tables(b)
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
