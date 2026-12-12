package httpapi

import "net/http"

func (s *Server) registerAdminRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/admin/login", s.adminLogin)
	mux.HandleFunc("POST /api/admin/register", s.admin(s.adminRegister))
	mux.HandleFunc("POST /api/admin/logout", s.adminLogout)
	mux.HandleFunc("GET /api/admin/me", s.adminMe)
	mux.HandleFunc("GET /api/admin/catalog", s.admin(s.adminCatalog))
	mux.HandleFunc("GET /api/admin/products", s.admin(s.adminProducts))
	mux.HandleFunc("POST /api/admin/products", s.admin(s.adminCreateProduct))
	mux.HandleFunc("PUT /api/admin/products/{id}", s.admin(s.adminUpdateProduct))
	mux.HandleFunc("DELETE /api/admin/products/{id}", s.admin(s.adminDeleteProduct))
	mux.HandleFunc("PUT /api/admin/shop", s.admin(s.adminUpdateShop))
	mux.HandleFunc("GET /api/admin/users", s.admin(s.adminUsers))
	mux.HandleFunc("PUT /api/admin/admins/{id}/role", s.admin(s.adminUpdateRole))
	mux.HandleFunc("GET /api/admin/audit-logs", s.admin(s.adminAuditLogs))
	mux.HandleFunc("GET /api/admin/reports/operations", s.admin(s.adminOperationsReport))
	mux.HandleFunc("GET /api/admin/customers", s.admin(s.adminCustomers))
	mux.HandleFunc("PUT /api/admin/customers/{id}", s.admin(s.adminUpdateCustomer))
	mux.HandleFunc("GET /api/admin/customers/{id}/activity", s.admin(s.adminCustomerActivity))
	mux.HandleFunc("POST /api/admin/notifications", s.admin(s.adminSendNotification))
	mux.HandleFunc("GET /api/admin/notifications", s.admin(s.adminNotificationHistory))
	mux.HandleFunc("GET /api/admin/notifications/{id}/recipients", s.admin(s.adminNotificationRecipients))
	mux.HandleFunc("GET /api/admin/inventory/movements", s.admin(s.adminInventoryMovements))
	mux.HandleFunc("POST /api/admin/upload", s.admin(s.adminUpload))
}
