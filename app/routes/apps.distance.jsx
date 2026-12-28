import { authenticate } from "../shopify.server";

const DISPATCH_PINCODE = "500032";
const RATE_PER_KM = 5;
const MAX_DISTANCE_KM = 100;

// Add only verified distances. These are examples, not verified values.
const PINCODE_DISTANCES = {
  500032: 0,
  500001: 12,
  500003: 15,
  500034: 8,
};

export async function loader({ request }) {
  try {
    await authenticate.public.appProxy(request);

    const url = new URL(request.url);
    const pincode = url.searchParams.get("postalCode")?.trim();

    if (!pincode || !/^\d{6}$/.test(pincode)) {
      return Response.json(
        { error: "Please enter a valid 6-digit pincode." },
        { status: 400 },
      );
    }

    const distanceKm = PINCODE_DISTANCES[pincode];

    if (distanceKm === undefined) {
      return Response.json(
        { error: "Delivery is not available for this pincode yet." },
        { status: 404 },
      );
    }

    if (distanceKm > MAX_DISTANCE_KM) {
      return Response.json(
        { error: "Delivery is available only within 100 km." },
        { status: 400 },
      );
    }

    const chargeableKm = Math.ceil(distanceKm);
    const deliveryCharge = chargeableKm * RATE_PER_KM;

    return Response.json({
      success: true,
      dispatchPincode: DISPATCH_PINCODE,
      deliveryPincode: pincode,
      distanceKm,
      chargeableKm,
      ratePerKm: RATE_PER_KM,
      deliveryCharge,
      currency: "INR",
    });
  } catch (error) {
    console.error("Delivery calculation error:", error);

    return Response.json(
      { error: "Unable to calculate delivery charge." },
      { status: 500 },
    );
  }
}
