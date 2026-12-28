// Used when no custom message has been saved yet.
// {products} = blocked product names, {pincode} = the entered pincode
const DEFAULT_MESSAGE =
  "{products} is not deliverable to pincode {pincode}. Please remove it from your cart to continue.";

export function cartValidationsGenerateRun(input) {
  const errors = [];

  const zip = input.cart.deliveryGroups[0]?.deliveryAddress?.zip;
  if (!zip) return { operations: [{ validationAdd: { errors } }] }; // address not entered yet

  const pincode = zip.replace(/\s/g, "");
  const blockedTitles = new Set();

  for (const line of input.cart.lines) {
    const product = line.merchandise.product;
    const raw = product?.blockedPincodes?.value;
    if (!raw) continue;

    let list;
    try {
      list = JSON.parse(raw);
    } catch {
      list = raw.split(",");
    }
    if (!Array.isArray(list)) list = String(list).split(",");

    if (list.map((p) => String(p).trim()).includes(pincode)) {
      blockedTitles.add(product.title);
    }
  }

  if (blockedTitles.size > 0) {
    // Message text saved from the admin page
    let config = {};
    try {
      config = JSON.parse(input.validation?.metafield?.value ?? "{}");
    } catch {
      config = {};
    }
    const template = config.message || DEFAULT_MESSAGE;
    const names = [...blockedTitles].join(", ");

    errors.push({
      message: template
        .replace(/\{products\}/g, () => names)
        .replace(/\{pincode\}/g, () => pincode),
      target: "$.cart.deliveryGroups[0].deliveryAddress.zip",
    });
  }

  return { operations: [{ validationAdd: { errors } }] };
}
