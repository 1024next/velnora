package httpapi

import (
	"net/http"
	"strconv"
)

func (s *Server) supportSession(r *http.Request, fallbackID string) (string, string) {
	if user, ok := s.customerFromRequest(r); ok {
		return "u:" + strconv.FormatInt(user.ID, 10), user.Nickname
	}
	return fallbackID, "访客"
}

func (s *Server) supportMessages(w http.ResponseWriter, r *http.Request) {
	sid, _ := s.supportSession(r, r.URL.Query().Get("sessionId"))
	list, err := s.store.SupportMessages(sid)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) postSupportMessage(w http.ResponseWriter, r *http.Request) {
	var body SupportMessageRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请求内容格式不对")
		return
	}
	sid, name := s.supportSession(r, body.SessionID)
	msg, err := s.store.AddSupportMessage(sid, name, "user", body.Content)
	if err != nil {
		writeError(w, r, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, msg)
}

func (s *Server) adminSupportThreads(w http.ResponseWriter, r *http.Request) {
	threads, err := s.store.SupportThreads()
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, threads)
}

func (s *Server) adminSupportMessages(w http.ResponseWriter, r *http.Request) {
	list, err := s.store.SupportMessages(r.PathValue("sessionId"))
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) adminReplySupport(w http.ResponseWriter, r *http.Request) {
	var body SupportReplyRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请求内容格式不对")
		return
	}
	msg, err := s.store.AddSupportMessage(r.PathValue("sessionId"), "Velnora 客服", "agent", body.Content)
	if err != nil {
		writeError(w, r, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, msg)
}
