document.addEventListener("DOMContentLoaded", () => {
  const calculator = document.querySelector("#delivery-calculator");
  if (!calculator) return;

  const input = calculator.querySelector("#delivery-pincode");
  const button = calculator.querySelector("#check-delivery");
  const result = calculator.querySelector("#delivery-result");

  button.addEventListener("click", async () => {
    const pincode = input.value.trim();

    if (!/^\d{6}$/.test(pincode)) {
      result.textContent = "Enter a valid 6-digit pincode.";
      return;
    }

    button.disabled = true;
    result.textContent = "Calculating...";

    try {
      const response = await fetch(
        `/apps/distance-rate?postalCode=${encodeURIComponent(pincode)}`,
      );

      const responseText = await response.text();

      if (!responseText) {
        throw new Error(
          `API returned an empty response (HTTP ${response.status}). Check your App Proxy and route.`,
        );
      }

      let data;

      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error(
          "API did not return JSON. Check your Shopify App Proxy route.",
        );
      }

      if (!response.ok) {
        throw new Error(data.error || "Delivery unavailable.");
      }

      result.textContent = `Distance: ${data.distanceKm} km | Delivery Charge: ₹${data.deliveryCharge}`;
    } catch (error) {
      console.error("Delivery calculator:", error);
      result.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
});
