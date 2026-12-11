export function ProductLoadingSkeleton({
  layout = "grid",
  count = 4,
  label = "Loading products",
}: {
  layout?: "grid" | "list";
  count?: number;
  label?: string;
}) {
  return (
    <div className={layout === "grid" ? "product-grid product-loading-grid" : "product-list product-loading-list"} role="status" aria-label={label}>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className={layout === "grid" ? "glass product-card product-loading-card" : "glass product-list-card product-loading-row"}
          aria-hidden="true"
        >
          <div className={layout === "grid" ? "product-card-img product-loading-image" : "product-list-img product-loading-image"} />
          <div className={layout === "grid" ? "product-card-body product-loading-body" : "product-list-body product-loading-body"}>
            <span className="product-loading-line product-loading-title" />
            <span className="product-loading-line product-loading-copy" />
            <span className="product-loading-line product-loading-price" />
          </div>
        </div>
      ))}
    </div>
  );
}
