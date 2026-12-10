package httpapi

import "velnora/backend/internal/store"

type CustomerLoginRequest struct {
	Phone    string `json:"phone"`
	Password string `json:"password"`
}

type CustomerRegisterRequest struct {
	Phone    string `json:"phone"`
	Password string `json:"password"`
	Nickname string `json:"nickname"`
}

type AdminLoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type AdminRegisterRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type CreateOrderRequest struct {
	Items   []store.ItemIn `json:"items"`
	Contact store.Contact  `json:"contact"`
}

type CreateReviewRequest struct {
	Rating  int    `json:"rating"`
	Content string `json:"content"`
}

type UpdateOrderStatusRequest struct {
	Status string `json:"status"`
}

type UpdateCustomerRequest struct {
	Phone    string `json:"phone"`
	Nickname string `json:"nickname"`
	Password string `json:"password"`
}

type SupportMessageRequest struct {
	SessionID string `json:"sessionId"`
	Content   string `json:"content"`
}

type SupportReplyRequest struct {
	Content string `json:"content"`
}

type TokenResponse[T any] struct {
	Token string `json:"token"`
	User  T      `json:"user"`
}

type HealthResponse struct {
	OK bool `json:"ok"`
}

type OkResponse struct {
	OK bool `json:"ok"`
}

type ReviewEligibilityResponse struct {
	CanReview bool   `json:"canReview"`
	Reason    string `json:"reason"`
}

type CatalogResponse struct {
	Shop     store.Shop      `json:"shop"`
	Week     store.Week      `json:"week"`
	Products []store.Product `json:"products"`
	Total    int             `json:"total"`
	Page     int             `json:"page"`
	PageSize int             `json:"pageSize"`
	HasMore  bool            `json:"hasMore"`
}
