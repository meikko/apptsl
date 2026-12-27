package personal

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestScope(t *testing.T) {
	const vehicle = "11111111-1111-1111-1111-111111111111"
	const other = "22222222-2222-2222-2222-222222222222"
	pin := Pin{vehicle, other}
	active := true
	fail := false
	resolve := func(ctx context.Context, p Pin) (Access, error) {
		if fail {
			return Access{}, errors.New("offline")
		}
		return Access{pin, vehicle, active}, nil
	}
	h := handler(pin, resolve, func(w http.ResponseWriter, r *http.Request, a Access) {
		if a.Pin != pin || r.Header.Get("Cookie") != "" || r.Header.Get("Authorization") != "" {
			t.Fatal("unexpected principal or credential")
		}
		w.WriteHeader(200)
	})
	check := func(method, path string, status int) {
		r := httptest.NewRequest(method, path, nil)
		r.Header.Set("X-Request-ID", other)
		r.Header.Set("Cookie", "sample")
		r.Header.Set("Authorization", "sample")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != status {
			t.Fatalf("%s %s got %d", method, path, w.Code)
		}
	}
	root := "/api/v1/vehicles"
	check("GET", root, 200)
	check("GET", root+"/"+vehicle+"/drives/abc/track", 200)
	check("GET", root+"/"+other+"/snapshot", 403)
	check("GET", root+"?uid=123456", 400)
	check("GET", "/api/v1/tesla/callback", 404)
	check("DELETE", "/api/v1/bindings/"+vehicle, 405)
	active = false
	check("GET", root, 403)
	active = true
	fail = true
	check("GET", root, 403)
}
