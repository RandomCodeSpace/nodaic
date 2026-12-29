package main

import (
	"fmt"
	"io"

	"github.com/RandomCodeSpace/nodaic/cli/internal/site"
)

// Up to this number of lines, a person reads them.
const most = 50

func report(s *site.Site, out io.Writer) {
	for i, note := range s.Notes {
		if i == most {
			fmt.Fprintf(out, "note: %d more\n", len(s.Notes)-most)
			break
		}
		fmt.Fprintln(out, "note:", note)
	}
	for i, fault := range s.Faults {
		if i == most {
			fmt.Fprintf(out, "%d more faults\n", len(s.Faults)-most)
			break
		}
		fmt.Fprintln(out, fault)
	}
}
