package httpapi

import "velnora/backend/internal/store"

const apiSuccessCode = 1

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
	Role     string `json:"role"`
}

type CreateOrderRequest struct {
	Items    []store.ItemIn `json:"items"`
	Contact  store.Contact  `json:"contact"`
	CouponID int64          `json:"couponId"`
}

type CreateReviewRequest struct {
	Rating  int    `json:"rating"`
	Content string `json:"content"`
}

type UpdateOrderStatusRequest struct {
	Status         string `json:"status"`
	Carrier        string `json:"carrier"`
	TrackingNumber string `json:"trackingNumber"`
}

type OrderReasonRequest struct {
	Reason string `json:"reason"`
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

type APIResponse struct {
	Code int    `json:"code"`
	Data any    `json:"data"`
	Msg  string `json:"msg"`
}
