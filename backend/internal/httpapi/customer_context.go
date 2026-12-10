package httpapi

import (
	"net/http"

	"velnora/backend/internal/store"
)

// customerFromRequest resolves the logged-in customer from the Bearer token.
func (s *Server) customerFromRequest(r *http.Request) (store.CustomerUser, bool) {
	user, err := s.store.VerifyCustomerToken(extractToken(r))
	if err != nil {
		return store.CustomerUser{}, false
	}
	return user, true
}
