// Allowed pincodes, each with its own message
const ALLOWED_MESSAGES = {
  500032: "Delivery in 1-2 days",
  500001: "Delivery in 2-3 days",
  500003: "Delivery in 2-3 days",
  500034: "Delivery in 1-2 days",
};

// Message for every pincode not in the list above
const NOT_ALLOWED_MESSAGE = "Delivery not available for your pincode";

export function cartDeliveryOptionsTransformRun(input) {
  const operations = [];

  for (const group of input.cart.deliveryGroups) {
    const zip = group.deliveryAddress?.zip;
    if (!zip) continue; // address not entered yet

    const pincode = zip.replace(/\s/g, "");
    const message = ALLOWED_MESSAGES[pincode] ?? NOT_ALLOWED_MESSAGE;

    for (const opt of group.deliveryOptions) {
      operations.push({
        deliveryOptionRename: {
          deliveryOptionHandle: opt.handle,
          title: `${opt.title} - ${message}`,
        },
      });
    }
  }

  return { operations };
}
