package httpapi

import (
	"errors"
	"net/http"
	"strconv"

	"velnora/backend/internal/store"
)

func (s *Server) userLogin(w http.ResponseWriter, r *http.Request) {
	var body CustomerLoginRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请填写手机号和密码")
		return
	}
	token, user, err := s.store.LoginCustomer(body.Phone, body.Password, clientAccess(r))
	if err != nil {
		if errors.Is(err, store.ErrInvalidCredentials) {
			writeErrorWithCode(w, r, http.StatusUnauthorized, "INVALID_CREDENTIALS", err.Error())
		} else {
			writeStoreError(w, r, err)
		}
		return
	}
	writeJSON(w, http.StatusOK, TokenResponse[store.CustomerUser]{Token: token, User: user})
}

func (s *Server) userRegister(w http.ResponseWriter, r *http.Request) {
	var body CustomerRegisterRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请填写注册信息")
		return
	}
	token, user, err := s.store.RegisterCustomer(body.Phone, body.Password, body.Nickname, clientAccess(r))
	if err != nil {
		writeError(w, r, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, TokenResponse[store.CustomerUser]{Token: token, User: user})
}

func (s *Server) userLogout(w http.ResponseWriter, r *http.Request) {
	s.store.LogoutCustomer(extractToken(r))
	writeJSON(w, http.StatusOK, OkResponse{OK: true})
}

func (s *Server) userMe(w http.ResponseWriter, r *http.Request) {
	user, err := s.store.VerifyCustomerToken(extractToken(r))
	if err != nil {
		writeTokenError(w, r)
		return
	}
	writeJSON(w, http.StatusOK, user)
}

func (s *Server) adminLogin(w http.ResponseWriter, r *http.Request) {
	var body AdminLoginRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请填写账号和密码")
		return
	}
	token, user, err := s.store.LoginAdmin(body.Username, body.Password)
	if err != nil {
		if errors.Is(err, store.ErrUnauthorized) {
			writeErrorWithCode(w, r, http.StatusUnauthorized, "INVALID_CREDENTIALS", err.Error())
			return
		}
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, TokenResponse[store.AdminUser]{Token: token, User: user})
}

func (s *Server) adminRegister(w http.ResponseWriter, r *http.Request) {
	var body AdminRegisterRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请填写账号和密码")
		return
	}
	actor, err := s.store.VerifyAdminToken(extractToken(r))
	if err != nil {
		writeTokenError(w, r)
		return
	}
	if actor.Role != store.RoleSuperAdmin {
		writeError(w, r, http.StatusForbidden, "仅超级管理员可以创建管理员账号")
		return
	}
	user, err := s.store.RegisterAdmin(body.Username, body.Password, body.Role)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	if err := s.store.LogAdminAction(actor, "admin.create", "admin", strconv.FormatInt(user.ID, 10), body.Role, clientIP(r)); err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, user)
}

func (s *Server) adminLogout(w http.ResponseWriter, r *http.Request) {
	s.store.LogoutAdmin(extractToken(r))
	writeJSON(w, http.StatusOK, OkResponse{OK: true})
}

func (s *Server) adminMe(w http.ResponseWriter, r *http.Request) {
	user, err := s.store.VerifyAdminToken(extractToken(r))
	if err != nil {
		writeTokenError(w, r)
		return
	}
	writeJSON(w, http.StatusOK, user)
}
