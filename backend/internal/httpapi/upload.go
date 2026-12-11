package httpapi

import (
	"crypto/rand"
	"encoding/hex"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const uploadDir = "uploads"

var allowedImageExt = map[string]bool{
	".jpg":  true,
	".jpeg": true,
	".png":  true,
	".webp": true,
	".gif":  true,
}

func (s *Server) adminUpload(w http.ResponseWriter, r *http.Request) {
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		writeError(w, r, http.StatusBadRequest, "图片大小不能超过 10MB")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		writeError(w, r, http.StatusBadRequest, "请选择要上传的图片")
		return
	}
	defer file.Close()

	ext := strings.ToLower(filepath.Ext(header.Filename))
	if !allowedImageExt[ext] {
		writeError(w, r, http.StatusBadRequest, "仅支持 jpg / png / webp / gif 图片")
		return
	}

	if err := os.MkdirAll(uploadDir, 0o755); err != nil {
		writeError(w, r, http.StatusInternalServerError, "无法创建上传目录")
		return
	}

	buf := make([]byte, 6)
	_, _ = rand.Read(buf)
	name := time.Now().Format("20060102150405") + "-" + hex.EncodeToString(buf) + ext
	dstPath := filepath.Join(uploadDir, name)

	dst, err := os.Create(dstPath)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "保存图片失败")
		return
	}
	defer dst.Close()

	if _, err := io.Copy(dst, file); err != nil {
		writeError(w, r, http.StatusInternalServerError, "写入图片失败")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]string{
		"url": "/uploads/" + name,
	})
}
