// Package personal provides the private, SSH-only entry point for H5 diagnosis.
// Never register this listener's handler on the public mux.
package personal

import (
	"context"
	"errors"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// Pin is loaded from server-side configuration only. UID is not an authenticator.
type Pin struct{ AccountID, OwnerID string }
type Access struct {
	Pin
	BindingID string
	Active    bool
}

// Resolve must recheck ownership, account status and the current live binding.
// Read receives only the selected identity. Reuse the normal scoped GET services.
type Resolve func(context.Context, Pin) (Access, error)
type Read func(http.ResponseWriter, *http.Request, Access)

var uuid = regexp.MustCompile("^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$")
var detail = regexp.MustCompile("^/api/v1/vehicles/([a-f0-9-]+)/(snapshot|overview|analysis|drives(/stats|/report|/[a-zA-Z0-9_-]+(/track)?)?|charges(/stats|/[a-zA-Z0-9_-]+(/curve)?)?)$")
var requestID = regexp.MustCompile("^[a-f0-9-]{36}$")

func handler(pin Pin, resolve Resolve, read Read) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "private, no-store")
		id := r.Header.Get("X-Request-ID")
		if !requestID.MatchString(id) {
			http.Error(w, "request id required", 400)
			return
		}
		start := time.Now()
		defer func() { log.Printf("personal-read rid=%s elapsed=%s", id, time.Since(start)) }()
		w.Header().Set("X-Request-ID", id)
		if r.Method != http.MethodGet {
			w.WriteHeader(405)
			return
		}
		path := r.URL.Path
		m := detail.FindStringSubmatch(path)
		if path != "/api/v1/me" && path != "/api/v1/vehicles" && m == nil {
			w.WriteHeader(404)
			return
		}
		for key := range r.URL.Query() {
			switch key {
			case "days", "period", "anchor", "section", "start", "endExclusive", "cursor", "limit", "months":
			default:
				w.WriteHeader(400)
				return
			}
		}
		if !uuid.MatchString(pin.AccountID) || !uuid.MatchString(pin.OwnerID) || resolve == nil || read == nil {
			w.WriteHeader(503)
			return
		}
		a, err := resolve(r.Context(), pin)
		if err != nil || a.Pin != pin || !a.Active || !uuid.MatchString(a.BindingID) || (m != nil && m[1] != a.BindingID) {
			w.WriteHeader(403)
			return
		}
		// No browser cookies, bearer credentials, identity overrides or request bodies.
		safe := r.Clone(r.Context())
		safe.Header = http.Header{"X-Request-Id": []string{id}}
		safe.Body = http.NoBody
		safe.ContentLength = 0
		safe.Host = "localhost"
		read(w, safe, a)
	})
}

// Serve is opt-in. Only a private directory owned by the service may be used.
func Serve(ctx context.Context, dir string, pin Pin, resolve Resolve, read Read) error {
	if !uuid.MatchString(pin.AccountID) || !uuid.MatchString(pin.OwnerID) || resolve == nil || read == nil {
		return errors.New("missing personal read configuration")
	}
	info, err := os.Lstat(dir)
	if err != nil || !info.IsDir() || info.Mode().Perm()&0077 != 0 || !filepath.IsAbs(dir) || strings.Contains(dir, "..") {
		return errors.New("private state directory required")
	}
	path := filepath.Join(dir, "personal-read.sock")
	ln, err := net.Listen("unix", path)
	if err != nil {
		return err
	}
	defer ln.Close()
	if err = os.Chmod(path, 0600); err != nil {
		return err
	}
	srv := &http.Server{Handler: handler(pin, resolve, read), ReadHeaderTimeout: 3 * time.Second, WriteTimeout: 8 * time.Second, IdleTimeout: 15 * time.Second}
	stop := context.AfterFunc(ctx, func() { srv.Close() })
	defer stop()
	return srv.Serve(ln)
}
