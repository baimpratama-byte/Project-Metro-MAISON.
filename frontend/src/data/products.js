export const sizePrice = (product, sizeLabel) =>
  product.sizes.find((size) => size.label === sizeLabel)?.price ?? product.price;
