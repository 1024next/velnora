package httpapi

import "net/http"

const (
	apiCodeBadRequest         = -1000
	apiCodeTokenMissing       = -1001
	apiCodeTokenInvalid       = -1002
	apiCodeInvalidCredentials = -1003
	apiCodeUnauthorized       = -1100
	apiCodeForbidden          = -2000
	apiCodeNotFound           = -3000
	apiCodeConflict           = -4000
	apiCodePayloadTooLarge    = -5000
	apiCodeUnsupportedMedia   = -5001
	apiCodeRateLimited        = -5002
	apiCodeInternal           = -9000
	apiCodeOtherHTTP          = -9999
)

type localizedMessage struct {
	en string
	vi string
}

var apiErrorMessages = map[string]localizedMessage{
	"request body must contain one JSON value": {"The request body must contain exactly one JSON value.", "Nội dung yêu cầu phải chứa chính xác một giá trị JSON."},
	"failed to build sitemap":                  {"Failed to build the sitemap.", "Không thể tạo sơ đồ trang web."},
	"仅支持 jpg / png / webp / gif 图片":            {"Only JPG, PNG, WebP, and GIF images are supported.", "Chỉ hỗ trợ ảnh JPG, PNG, WebP và GIF."},
	"保存图片失败":                                   {"Could not save the image.", "Không thể lưu ảnh."},
	"写入图片失败":                                   {"Could not write the image.", "Không thể ghi ảnh."},
	"加载客户失败":                                   {"Could not load customers.", "Không thể tải danh sách khách hàng."},
	"图片大小不能超过 10MB":                            {"Image size must not exceed 10 MB.", "Kích thước ảnh không được vượt quá 10 MB."},
	"收藏没能保存":                                   {"Could not save favorites.", "Không thể lưu danh sách yêu thích."},
	"无效的评价 ID":                                 {"Invalid review ID.", "Mã đánh giá không hợp lệ."},
	"无法创建上传目录":                                 {"Could not create the upload directory.", "Không thể tạo thư mục tải lên."},
	"服务暂时不可用":                                  {"The service is temporarily unavailable.", "Dịch vụ tạm thời không khả dụng."},
	"未登录":                                      {"You are not signed in.", "Bạn chưa đăng nhập."},
	"没有找到":                                     {"The requested item was not found.", "Không tìm thấy nội dung yêu cầu."},
	"没有这单":                                     {"Order not found.", "Không tìm thấy đơn hàng."},
	"没能标成已读":                                   {"Could not mark notifications as read.", "Không thể đánh dấu thông báo đã đọc."},
	"确认收货后才能评价":                                {"You can review this item after confirming receipt.", "Bạn có thể đánh giá sau khi xác nhận đã nhận hàng."},
	"请先登录":                                     {"Please sign in first.", "Vui lòng đăng nhập trước."},
	"请先登录再下单":                                  {"Please sign in before placing an order.", "Vui lòng đăng nhập trước khi đặt hàng."},
	"请先登录再评价":                                  {"Please sign in before submitting a review.", "Vui lòng đăng nhập trước khi gửi đánh giá."},
	"请填写手机号和密码":                                {"Enter your phone number and password.", "Vui lòng nhập số điện thoại và mật khẩu."},
	"请填写注册信息":                                  {"Complete the registration details.", "Vui lòng điền đầy đủ thông tin đăng ký."},
	"请填写状态":                                    {"Select an order status.", "Vui lòng chọn trạng thái đơn hàng."},
	"请填写评价内容":                                  {"Enter your review.", "Vui lòng nhập nội dung đánh giá."},
	"请填写账号和密码":                                 {"Enter your username and password.", "Vui lòng nhập tên đăng nhập và mật khẩu."},
	"请把商品填完整":                                  {"Complete the product details.", "Vui lòng điền đầy đủ thông tin sản phẩm."},
	"商品名称不能为空":                                 {"Product name is required.", "Tên sản phẩm là bắt buộc."},
	"请选择有效的商品分类":                               {"Select a valid product category.", "Vui lòng chọn danh mục sản phẩm hợp lệ."},
	"商品价格不能小于 0":                               {"Product price cannot be less than zero.", "Giá sản phẩm không thể nhỏ hơn 0."},
	"库存不能小于 0":                                 {"Stock cannot be less than zero.", "Tồn kho không thể nhỏ hơn 0."},
	"请把客户信息填完整":                                {"Complete the customer details.", "Vui lòng điền đầy đủ thông tin khách hàng."},
	"请把店铺信息填完整":                                {"Complete the store details.", "Vui lòng điền đầy đủ thông tin cửa hàng."},
	"请把收货信息填完整":                                {"Complete the delivery details.", "Vui lòng điền đầy đủ thông tin giao hàng."},
	"请把订单填完整":                                  {"Complete the order details.", "Vui lòng điền đầy đủ thông tin đơn hàng."},
	"请把资料填完整":                                  {"Complete the profile details.", "Vui lòng điền đầy đủ thông tin hồ sơ."},
	"请求内容格式不对":                                 {"The request body is invalid.", "Dữ liệu yêu cầu không hợp lệ."},
	"请选择地址":                                    {"Select a delivery address.", "Vui lòng chọn địa chỉ giao hàng."},
	"请选择要上传的图片":                                {"Choose an image to upload.", "Vui lòng chọn ảnh cần tải lên."},
	"购物车没能保存":                                  {"Could not save your cart.", "Không thể lưu giỏ hàng."},
	"消息内容不能为空":                                 {"Message cannot be empty.", "Nội dung tin nhắn không được để trống."},
	"账号或密码不对":                                  {"The username or password is incorrect.", "Tên đăng nhập hoặc mật khẩu không chính xác."},
	"账号已存在":                                    {"This username is already in use.", "Tên đăng nhập này đã được sử dụng."},
	"账号至少 3 位，密码至少 6 位":                        {"Username must be at least 3 characters and password at least 6 characters.", "Tên đăng nhập cần ít nhất 3 ký tự, mật khẩu cần ít nhất 6 ký tự."},
	"库存不够":                                     {"There is not enough stock.", "Số lượng hàng trong kho không đủ."},
	"请把内容填完整":                                  {"Complete all required fields.", "Vui lòng điền đầy đủ các trường bắt buộc."},
	"口袋是空的":                                    {"Your cart is empty.", "Giỏ hàng đang trống."},
	"优惠券不可用或已失效":                               {"This coupon is unavailable or has expired.", "Mã giảm giá không khả dụng hoặc đã hết hạn."},
	"订单金额未达到优惠券使用门槛":                           {"The order does not meet this coupon's minimum spend.", "Đơn hàng chưa đạt mức chi tối thiểu của mã giảm giá."},
	"有一件已经下架":                                  {"One of the products is no longer available.", "Một sản phẩm không còn được bán."},
	"编号不可用":                                    {"This product ID is unavailable.", "Mã sản phẩm này không khả dụng."},
	"首页主推最多选择 5 件商品":                           {"You can feature up to 5 products on the home page.", "Bạn có thể chọn tối đa 5 sản phẩm nổi bật trên trang chủ."},
	"订单还没发出，暂时不能确认收货":                          {"This order has not shipped yet, so receipt cannot be confirmed.", "Đơn hàng chưa được gửi đi nên chưa thể xác nhận đã nhận."},
	"订单状态不允许这样变更":                              {"This order cannot make that status change.", "Đơn hàng không thể chuyển sang trạng thái này."},
	"管理员只能登记发货":                                {"Admins can only record shipment here.", "Quản trị viên chỉ có thể ghi nhận gửi hàng tại đây."},
	"请填写正确的手机号":                                {"Enter a valid phone number.", "Vui lòng nhập số điện thoại hợp lệ."},
	"密码至少 6 位":                                 {"Password must be at least 6 characters.", "Mật khẩu cần ít nhất 6 ký tự."},
	"昵称过长":                                     {"Nickname is too long.", "Biệt danh quá dài."},
	"该手机号已注册":                                  {"This phone number is already registered.", "Số điện thoại này đã được đăng ký."},
	"手机号或密码不对":                                 {"The phone number or password is incorrect.", "Số điện thoại hoặc mật khẩu không chính xác."},
	"请填写昵称":                                    {"Enter a nickname.", "Vui lòng nhập biệt danh."},
}

func localizeErrorMessage(locale string, status int, message string) string {
	if locale == "zh" {
		return message
	}
	if localized, ok := apiErrorMessages[message]; ok {
		if locale == "vi" {
			return localized.vi
		}
		return localized.en
	}
	if locale == "vi" {
		return statusErrorMessage(status).vi
	}
	return statusErrorMessage(status).en
}

func errorCode(status int, semantic string) int {
	switch semantic {
	case "TOKEN_MISSING":
		return apiCodeTokenMissing
	case "TOKEN_INVALID":
		return apiCodeTokenInvalid
	case "INVALID_CREDENTIALS":
		return apiCodeInvalidCredentials
	}
	switch status {
	case http.StatusBadRequest:
		return apiCodeBadRequest
	case http.StatusUnauthorized:
		return apiCodeUnauthorized
	case http.StatusForbidden:
		return apiCodeForbidden
	case http.StatusNotFound:
		return apiCodeNotFound
	case http.StatusConflict:
		return apiCodeConflict
	case http.StatusRequestEntityTooLarge:
		return apiCodePayloadTooLarge
	case http.StatusUnsupportedMediaType:
		return apiCodeUnsupportedMedia
	case http.StatusTooManyRequests:
		return apiCodeRateLimited
	default:
		if status >= http.StatusInternalServerError {
			return apiCodeInternal
		}
		return apiCodeOtherHTTP
	}
}

func writeErrorWithCode(w http.ResponseWriter, r *http.Request, status int, code, message string) {
	locale := requestLocale(r)
	localized := localizeErrorMessage(locale, status, message)
	w.Header().Set("Content-Language", locale)
	writeAPIResponse(w, status, errorCode(status, code), nil, localizeCodeMessage(locale, status, code, localized))
}

func localizeCodeMessage(locale string, status int, code, fallback string) string {
	messages := map[string]localizedMessage{
		"TOKEN_MISSING":       {"Authentication token is required.", "Thiếu thông tin xác thực."},
		"TOKEN_INVALID":       {"The authentication token is invalid or expired.", "Thông tin xác thực không hợp lệ hoặc đã hết hạn."},
		"INVALID_CREDENTIALS": {"The sign-in details are incorrect.", "Thông tin đăng nhập không chính xác."},
	}
	if localized, ok := messages[code]; ok {
		if locale == "vi" {
			return localized.vi
		}
		if locale == "en" {
			return localized.en
		}
	}
	return fallback
}

func statusErrorMessage(status int) localizedMessage {
	switch status {
	case http.StatusBadRequest:
		return localizedMessage{"The request is invalid.", "Yêu cầu không hợp lệ."}
	case http.StatusUnauthorized:
		return localizedMessage{"Please sign in to continue.", "Vui lòng đăng nhập để tiếp tục."}
	case http.StatusForbidden:
		return localizedMessage{"You do not have permission to do that.", "Bạn không có quyền thực hiện thao tác này."}
	case http.StatusNotFound:
		return localizedMessage{"The requested item was not found.", "Không tìm thấy nội dung yêu cầu."}
	case http.StatusConflict:
		return localizedMessage{"This request conflicts with the current data.", "Yêu cầu này bị xung đột với dữ liệu hiện tại."}
	case http.StatusRequestEntityTooLarge:
		return localizedMessage{"The uploaded file is too large.", "Tệp tải lên quá lớn."}
	case http.StatusUnsupportedMediaType:
		return localizedMessage{"This file type is not supported.", "Loại tệp này không được hỗ trợ."}
	case http.StatusTooManyRequests:
		return localizedMessage{"Too many requests. Please try again later.", "Quá nhiều yêu cầu. Vui lòng thử lại sau."}
	default:
		if status >= http.StatusInternalServerError {
			return localizedMessage{"The service is temporarily unavailable.", "Dịch vụ tạm thời không khả dụng."}
		}
		return localizedMessage{"The request could not be completed.", "Không thể hoàn tất yêu cầu."}
	}
}
