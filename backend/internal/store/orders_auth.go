package store

import (
	"context"
	"errors"
	"time"
)

// Review eligibility reasons returned to the storefront.
const (
	ReviewOK           = "ok"
	ReviewLogin        = "login"
	ReviewNotPurchased = "not_purchased"
	ReviewNotReceived  = "not_received"
)

func nullableUserID(id int64) any {
	if id <= 0 {
		return nil
	}
	return id
}

// OrdersOfUser returns the orders placed by a logged-in customer, newest first.
func (s *Store) OrdersOfUser(userID int64) []Order {
	out := []Order{}
	if userID <= 0 {
		return out
	}
	if s.db != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		return s.ordersFromDB(ctx, "WHERE user_id = ?", userID)
	}
	for _, o := range s.Orders() {
		if o.UserID == userID {
			out = append(out, o)
		}
	}
	return out
}

// ReviewEligibility tells whether a customer may review a product.
// Only customers who received (status "done") an order containing the product can review it.
func (s *Store) ReviewEligibility(userID int64, productID string) string {
	if userID <= 0 {
		return ReviewLogin
	}
	purchasedNotReceived := false
	for _, o := range s.OrdersOfUser(userID) {
		for _, item := range o.Items {
			if item.ProductID != productID {
				continue
			}
			if o.Status == "done" {
				return ReviewOK
			}
			purchasedNotReceived = true
		}
	}
	if purchasedNotReceived {
		return ReviewNotReceived
	}
	return ReviewNotPurchased
}

// ConfirmReceipt lets the owner of an order mark a shipped order as received.
func (s *Store) ConfirmReceipt(orderID string, userID int64) (Order, error) {
	order, err := s.Order(orderID)
	if err != nil {
		return Order{}, err
	}
	if userID <= 0 || order.UserID != userID {
		return Order{}, ErrNotFound
	}
	if order.Status == "done" {
		return order, nil
	}
	if order.Status != "shipped" {
		return Order{}, errors.New("订单还没发出，暂时不能确认收货")
	}
	return s.UpdateStatus(orderID, "done")
}
