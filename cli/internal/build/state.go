package build

import (
	"io/fs"
	"path/filepath"

	"github.com/RandomCodeSpace/nodaic/cli/internal/config"
)

// Mark changes if a file changes.
type Mark struct {
	files int
	size  int64
	// sum changes if the time of a file changes, also if it becomes older.
	sum uint64
}

// Places are the files and folders that a site is made of.
func Places(c *config.Config) []string {
	return []string{c.Docs, c.File, c.Nodaic.Components, c.Nodaic.Examples}
}

// State reads the times of all files. This needs no library, and works on each system and in each container.
func State(places []string) Mark {
	var m Mark
	for _, place := range places {
		if place == "" {
			continue
		}
		_ = filepath.WalkDir(place, func(_ string, entry fs.DirEntry, err error) error {
			if err != nil {
				return nil
			}
			if entry.IsDir() {
				if entry.Name() == "node_modules" || entry.Name() == ".git" {
					return filepath.SkipDir
				}
				return nil
			}
			if info, err := entry.Info(); err == nil {
				m.files++
				m.size += info.Size()
				m.sum = m.sum*1099511628211 + uint64(info.ModTime().UnixNano())
			}
			return nil
		})
	}
	return m
}
