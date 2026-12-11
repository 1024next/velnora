export type LocalizedCopy = (zh: string, en: string, vi: string) => string;

export interface PolicySection {
  title: string;
  paragraphs: string[];
}

export function buildServicePolicySections(L: LocalizedCopy, shipNote: string): PolicySection[] {
  return [
    {
      title: L("配送与发货", "Shipping", "Vận chuyển"),
      paragraphs: [
        shipNote,
        L(
          "当前结算页显示免运费；如订单存在特殊配送费用，以提交订单前显示的金额为准。",
          "Checkout currently shows free shipping. Any special delivery charge will be shown before you place the order.",
          "Trang thanh toán hiện hiển thị miễn phí vận chuyển. Nếu có phụ phí đặc biệt, khoản phí sẽ được hiển thị trước khi đặt hàng.",
        ),
        L(
          "实际送达时间会因收货地区、承运商及跨境清关情况而异。发货后如需查询物流，请通过在线客服提供订单号。",
          "Delivery time varies by destination, carrier, and customs clearance. Contact support with your order number for tracking help after dispatch.",
          "Thời gian giao hàng tùy thuộc vào địa chỉ, đơn vị vận chuyển và thủ tục hải quan. Sau khi gửi hàng, hãy liên hệ hỗ trợ kèm mã đơn để tra cứu.",
        ),
      ],
    },
    {
      title: L("退换与售后", "Returns & after-sales", "Đổi trả & hậu mãi"),
      paragraphs: [
        L(
          "如需取消、退换商品，请先联系在线客服并提供订单号，客服会根据订单状态和商品情况说明可办理的方式。请勿在确认前自行寄回。",
          "To cancel or request a return or exchange, contact support with your order number first. We will explain the available options based on the order and item condition. Please do not mail an item back before receiving instructions.",
          "Nếu muốn hủy, đổi hoặc trả hàng, trước tiên hãy liên hệ hỗ trợ và cung cấp mã đơn. Chúng tôi sẽ hướng dẫn phương án phù hợp với trạng thái đơn và tình trạng sản phẩm. Vui lòng không tự gửi hàng về trước khi được hướng dẫn.",
        ),
        L(
          "商品破损、错发或漏发时，请尽快联系客服，并附上订单号、商品及外包装照片，方便核实和处理。",
          "If an item arrives damaged, incorrect, or missing, contact support as soon as possible with your order number and photos of the item and packaging so we can review it.",
          "Nếu hàng bị hỏng, giao nhầm hoặc thiếu, vui lòng sớm liên hệ hỗ trợ, gửi mã đơn cùng ảnh sản phẩm và bao bì để chúng tôi kiểm tra.",
        ),
        L(
          "退款会按客服确认的处理方案及原支付渠道办理；到账时间由支付机构处理进度决定。",
          "Approved refunds are handled through the original payment channel. Posting time depends on the payment provider.",
          "Khoản hoàn tiền đã được xác nhận sẽ được xử lý qua phương thức thanh toán ban đầu. Thời gian nhận tiền phụ thuộc vào đơn vị thanh toán.",
        ),
      ],
    },
    {
      title: L("联系 Velnora", "Contact Velnora", "Liên hệ Velnora"),
      paragraphs: [
        L(
          "在线客服时间：09:00–22:00。咨询配送或售后时，请准备订单号；如涉及商品问题，请一并提供清晰照片。",
          "Online support hours: 09:00–22:00. Have your order number ready; for item issues, include clear photos.",
          "Giờ hỗ trợ trực tuyến: 09:00–22:00. Vui lòng chuẩn bị mã đơn; nếu có vấn đề về sản phẩm, hãy gửi kèm ảnh rõ nét.",
        ),
      ],
    },
  ];
}
