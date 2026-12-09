package main

import (
	"log"
	"net/http"
	"os"
	"strconv"
	"time"

	"velnora/backend/internal/httpapi"
	"velnora/backend/internal/store"
)

func main() {
	dsn := envOr("MYSQL_DSN", "velnora:velnora@tcp(127.0.0.1:3306)/velnora?parseTime=true&charset=utf8mb4")
	redisAddr := envOr("REDIS_ADDR", "127.0.0.1:6379")
	redisPassword := os.Getenv("REDIS_PASSWORD")
	redisDB, _ := strconv.Atoi(envOr("REDIS_DB", "0"))
	adminUser := envOr("ADMIN_USERNAME", "admin")
	adminPass := envOr("ADMIN_PASSWORD", "123456")

	data, err := store.Open(store.Config{
		MySQLDSN:      dsn,
		RedisAddr:     redisAddr,
		RedisPassword: redisPassword,
		RedisDB:       redisDB,
		AdminUsername: adminUser,
		AdminPassword: adminPass,
	})
	if err != nil {
		log.Fatal(err)
	}
	defer func() { _ = data.Close() }()

	port := envOr("PORT", "8080")
	server := &http.Server{
		Addr:              ":" + port,
		Handler:           httpapi.New(data).Handler(),
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Printf("velnora api listening on http://127.0.0.1:%s", port)
	log.Fatal(server.ListenAndServe())
}

func envOr(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
