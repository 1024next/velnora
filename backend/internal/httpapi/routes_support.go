package httpapi

import "net/http"

func (s *Server) registerSupportRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/support/messages", s.supportMessages)
	mux.HandleFunc("POST /api/support/messages", s.postSupportMessage)
	mux.HandleFunc("GET /api/admin/support/threads", s.admin(s.adminSupportThreads))
	mux.HandleFunc("GET /api/admin/support/messages/{sessionId}", s.admin(s.adminSupportMessages))
	mux.HandleFunc("POST /api/admin/support/messages/{sessionId}", s.admin(s.adminReplySupport))
}
