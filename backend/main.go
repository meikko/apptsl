package main

import (
	"context"
	"encoding/json"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"time"
)

// 只通过本机 Unix 套接字向开发站点提供健康检查。
func main() {
	sock := os.Getenv("APP") + "/state/api.sock"
	listener, err := net.Listen("unix", sock)
	if err != nil {
		log.Fatal(err)
	}
	defer listener.Close()
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		// 实际执行只读 SQL，确认应用库可用。
		err := exec.CommandContext(ctx, "psql", "-XAtq", "-c", "select 1").Run()
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if err != nil {
			w.WriteHeader(503)
		}
		json.NewEncoder(w).Encode(map[string]any{"api": true, "database": err == nil, "mode": "development", "tesla_registered": false})
	})
	srv := http.Server{Handler: mux, ReadHeaderTimeout: 4 * time.Second, WriteTimeout: 5 * time.Second}
	log.Fatal(srv.Serve(listener))
}
