// Package serve shows a site on this computer.
package serve

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/RandomCodeSpace/nodaic/cli/internal/build"
	"github.com/RandomCodeSpace/nodaic/cli/internal/site"
)

// Options are the settings of the commands dev and preview.
type Options struct {
	Build build.Options
	Port  int
	// Dev builds the site again when a file changes.
	Dev bool
}

// The header can also say that no other page may show this site in a frame. The `meta` element of a page cannot.
const policy = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; %s; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'"

// Run shows the site until a signal comes.
func Run(options Options, stop <-chan os.Signal) error {
	c, err := build.Config(options.Build)
	if err != nil {
		return err
	}
	s := &server{root: c.Out, base: c.Base() + "/", policy: fmt.Sprintf(policy, c.Pictures()), dev: options.Dev, waiting: map[chan struct{}]bool{}}
	if options.Dev {
		options.Build.Write = true
		if err := s.build(options.Build); err != nil {
			return err
		}
	} else if _, err := os.Stat(filepath.Join(c.Out, "index.html")); err != nil {
		return errors.New("write the site first: nodaic build")
	}
	// Only this computer can see the site.
	listener, err := net.Listen("tcp", net.JoinHostPort("127.0.0.1", strconv.Itoa(options.Port)))
	if err != nil {
		return fmt.Errorf("port %d is in use. Select a different one with -port: %w", options.Port, err)
	}
	web := &http.Server{Handler: s, ReadHeaderTimeout: 5 * time.Second}
	fmt.Printf("http://localhost:%d%s\n", options.Port, s.base)
	done := make(chan error, 1)
	go func() { done <- web.Serve(listener) }()
	end := make(chan struct{})
	defer close(end)
	if options.Dev {
		go s.watch(options.Build, build.Places(c), end)
	}
	select {
	case err := <-done:
		return err
	case <-stop:
		context, cancel := context.WithTimeout(context.Background(), time.Second)
		defer cancel()
		_ = web.Shutdown(context)
		return nil
	}
}

type server struct {
	root, base string
	policy     string
	dev        bool
	mutex      sync.Mutex
	waiting    map[chan struct{}]bool
}

func (s *server) build(options build.Options) error {
	start := time.Now()
	result, err := build.Run(options)
	if result != nil {
		for _, fault := range result.Faults {
			fmt.Fprintln(os.Stderr, fault)
		}
	}
	if err != nil {
		return err
	}
	fmt.Printf("%d pages in %.2f s\n", len(result.Pages), time.Since(start).Seconds())
	return nil
}

func (s *server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	header := w.Header()
	header.Set("Content-Security-Policy", s.policy)
	header.Set("X-Content-Type-Options", "nosniff")
	header.Set("Cache-Control", "no-cache")
	// A different site must not read this one through a name that points to this computer.
	if host, _, err := net.SplitHostPort(r.Host); err != nil || host != "localhost" && host != "127.0.0.1" {
		http.Error(w, "Use localhost.", http.StatusForbidden)
		return
	}
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "Only GET.", http.StatusMethodNotAllowed)
		return
	}
	name, ok := strings.CutPrefix(r.URL.Path, s.base)
	if !ok {
		http.Redirect(w, r, s.base, http.StatusFound)
		return
	}
	if name == "_reload" && s.dev {
		s.events(w, r)
		return
	}
	name = path.Clean("/" + name)[1:]
	// Windows takes `\` for a new folder. No file of a site has it in its name, or starts with a dot.
	if name == site.List || strings.Contains("/"+name, "/.") || strings.Contains(name, `\`) {
		s.missing(w)
		return
	}
	content, folder, err := s.open(name)
	if err == nil && folder {
		_ = content.Close()
		if !strings.HasSuffix(r.URL.Path, "/") {
			http.Redirect(w, r, s.base+(&url.URL{Path: name}).EscapedPath()+"/", http.StatusFound)
			return
		}
		name = path.Join(name, "index.html")
		content, folder, err = s.open(name)
	}
	if err != nil || folder {
		s.missing(w)
		return
	}
	defer content.Close()
	if s.dev && strings.HasSuffix(name, ".html") {
		// Only here, the page waits for news. The written file does not have this.
		html, err := io.ReadAll(content)
		if err != nil {
			s.missing(w)
			return
		}
		http.ServeContent(w, r, name, time.Time{}, bytes.NewReader(bytes.Replace(html, []byte("<html "), []byte("<html data-dev "), 1)))
		return
	}
	http.ServeContent(w, r, name, time.Time{}, content)
}

// open opens a file of the site. No name and no link can leave the folder of the site, also not with the `\` of Windows.
func (s *server) open(name string) (*os.File, bool, error) {
	if name == "" {
		name = "."
	}
	file, err := os.OpenInRoot(s.root, filepath.FromSlash(name))
	if err != nil {
		return nil, false, err
	}
	info, err := file.Stat()
	if err != nil {
		_ = file.Close()
		return nil, false, err
	}
	return file, info.IsDir(), nil
}

func (s *server) missing(w http.ResponseWriter) {
	page, err := os.ReadFile(filepath.Join(s.root, "404.html"))
	if err != nil {
		page = []byte("Not found")
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusNotFound)
	_, _ = w.Write(page)
}

// events tells an open page that the site is new.
func (s *server) events(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/event-stream")
	fmt.Fprint(w, ": waiting\n\n")
	flush := http.NewResponseController(w)
	_ = flush.Flush()
	news := make(chan struct{}, 1)
	s.mutex.Lock()
	s.waiting[news] = true
	s.mutex.Unlock()
	defer func() {
		s.mutex.Lock()
		delete(s.waiting, news)
		s.mutex.Unlock()
	}()
	select {
	case <-news:
		fmt.Fprint(w, "data: update\n\n")
		_ = flush.Flush()
	case <-r.Context().Done():
	}
}

// watch compares the times of all files. This needs no library, and works on each system and in each container.
func (s *server) watch(options build.Options, places []string, end <-chan struct{}) {
	last := build.State(places)
	wait := 250 * time.Millisecond
	for {
		select {
		case <-end:
			return
		case <-time.After(wait):
		}
		start := time.Now()
		now := build.State(places)
		// A large folder needs more time, and the check must not use the computer all the time.
		wait = max(250*time.Millisecond, 10*time.Since(start))
		if now == last {
			continue
		}
		last = now
		if err := s.build(options); err != nil {
			fmt.Fprintln(os.Stderr, err)
			continue
		}
		s.mutex.Lock()
		for news := range s.waiting {
			select {
			case news <- struct{}{}:
			default:
			}
		}
		s.mutex.Unlock()
	}
}
