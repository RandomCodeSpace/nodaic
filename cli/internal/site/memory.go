package site

import (
	"math"
	"os"
	"runtime/debug"
)

// many is the number of pages of a site that needs the memory for itself.
const many = 20_000

// UseMemory lets Go clean its memory less often: a build makes much that lives for a moment, and with the normal setting,
// a fifth of the time goes into the cleaning. The program stays at about 1.3 GB. The function that comes back ends this,
// for a program that goes on, for example the preview. A person who sets GOGC decides.
func UseMemory() (end func()) {
	if os.Getenv("GOGC") != "" {
		return func() {}
	}
	percent, limit := debug.SetGCPercent(400), debug.SetMemoryLimit(1200<<20)
	return func() {
		debug.SetGCPercent(percent)
		debug.SetMemoryLimit(limit)
	}
}

// saveMemory goes back to the normal setting for a very large site. Near the limit, Go would clean all the time.
func saveMemory(pages int) {
	if pages > many && os.Getenv("GOGC") == "" {
		debug.SetGCPercent(100)
		debug.SetMemoryLimit(math.MaxInt64)
	}
}
