package site

import (
	"bytes"
	"errors"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"sync"
)

// List is the file with the names of all files that this program wrote. It never removes a different file.
const List = ".nodaic"

type writer struct {
	root  string
	old   map[string]bool
	made  map[string]bool
	mutex sync.Mutex
	errs  []error
}

func (w *writer) fail(err error) {
	w.mutex.Lock()
	defer w.mutex.Unlock()
	w.errs = append(w.errs, err)
}

func (w *writer) start() error {
	w.old = map[string]bool{}
	entries, err := os.ReadDir(w.root)
	if errors.Is(err, fs.ErrNotExist) {
		return os.MkdirAll(w.root, 0o755)
	}
	if err != nil {
		return err
	}
	names, err := os.ReadFile(filepath.Join(w.root, List))
	if errors.Is(err, fs.ErrNotExist) && len(entries) > 0 && !madeByMkDocs(w.root) {
		return errors.New("the folder " + w.root + " has files that this program did not write. Empty it, or change site_dir")
	}
	for name := range strings.SplitSeq(string(names), "\n") {
		if name != "" {
			w.old[name] = true
		}
	}
	return nil
}

// madeByMkDocs is for a site that changes from MkDocs to this program: its old files can stay beside the new ones.
func madeByMkDocs(root string) bool {
	for _, name := range []string{"search/search_index.json", "sitemap.xml.gz"} {
		if _, err := os.Stat(filepath.Join(root, filepath.FromSlash(name))); err == nil {
			return true
		}
	}
	return false
}

func (w *writer) write(name string, content []byte) {
	file := filepath.Join(w.root, filepath.FromSlash(name))
	if w.old[name] {
		if before, err := os.ReadFile(file); err == nil && bytes.Equal(before, content) {
			return
		}
	}
	if err := os.WriteFile(file, content, 0o644); err != nil {
		w.fail(err)
	}
}

func (w *writer) copy(from, name string) {
	content, err := os.ReadFile(from)
	if err != nil {
		w.fail(err)
		return
	}
	w.write(name, content)
}

func (w *writer) end(names []string) error {
	if len(w.errs) > 0 {
		return errors.Join(w.errs...)
	}
	for _, name := range names {
		w.made[name] = true
	}
	folders := map[string]bool{}
	for name := range w.old {
		if w.made[name] || !filepath.IsLocal(filepath.FromSlash(name)) {
			continue
		}
		if err := os.Remove(filepath.Join(w.root, filepath.FromSlash(name))); err != nil && !errors.Is(err, fs.ErrNotExist) {
			return err
		}
		for folder := path.Dir(name); folder != "."; folder = path.Dir(folder) {
			folders[folder] = true
		}
	}
	// `Remove` leaves a folder that still has files.
	empty := make([]string, 0, len(folders))
	for folder := range folders {
		empty = append(empty, folder)
	}
	sort.Slice(empty, func(i, j int) bool { return len(empty[i]) > len(empty[j]) })
	for _, folder := range empty {
		_ = os.Remove(filepath.Join(w.root, filepath.FromSlash(folder)))
	}
	sort.Strings(names)
	return os.WriteFile(filepath.Join(w.root, List), []byte(strings.Join(names, "\n")+"\n"), 0o644)
}
