/* eslint-disable react/prop-types */
import { useState } from "react";
// Newer Shopify app templates use "react-router"; older ones use "@remix-run/react".
import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";

const HANDLE = "pincode-check"; // must match handle in the extension's toml
const NAMESPACE = "$app:pincode-check";
const DEFAULT_MESSAGE =
  "{products} is not deliverable to pincode {pincode}. Please remove it from your cart to continue.";

async function findValidation(admin) {
  const res = await admin.graphql(`#graphql
    query {
      validations(first: 50) {
        nodes {
          id
          enabled
          shopifyFunction { handle }
          metafield(namespace: "$app:pincode-check", key: "config") { value }
        }
      }
    }`);
  const json = await res.json();
  const nodes = json.data.validations.nodes;
  return nodes.find((v) => v.shopifyFunction?.handle === HANDLE) ?? null;
}

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const existing = await findValidation(admin);

  let message = DEFAULT_MESSAGE;
  if (existing?.metafield?.value) {
    try {
      message = JSON.parse(existing.metafield.value).message || DEFAULT_MESSAGE;
    } catch {
      /* keep default */
    }
  }
  return {
    message,
    enabled: existing?.enabled ?? true,
    exists: Boolean(existing),
  };
};

export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const form = await request.formData();
  const message = String(form.get("message") || "").trim() || DEFAULT_MESSAGE;
  const enable = form.get("enable") === "true";

  const metafields = [
    {
      namespace: NAMESPACE,
      key: "config",
      type: "json",
      value: JSON.stringify({ message }),
    },
  ];

  const existing = await findValidation(admin);
  const res = existing
    ? await admin.graphql(
        `#graphql
        mutation($id: ID!, $validation: ValidationUpdateInput!) {
          validationUpdate(id: $id, validation: $validation) {
            userErrors { message }
          }
        }`,
        {
          variables: {
            id: existing.id,
            validation: { enable, blockOnFailure: true, metafields },
          },
        },
      )
    : await admin.graphql(
        `#graphql
        mutation($validation: ValidationCreateInput!) {
          validationCreate(validation: $validation) {
            userErrors { message }
          }
        }`,
        {
          variables: {
            validation: {
              functionHandle: HANDLE,
              enable,
              blockOnFailure: true,
              metafields,
            },
          },
        },
      );

  const json = await res.json();
  const result = json.data.validationUpdate ?? json.data.validationCreate;
  return { errors: result?.userErrors ?? [] };
};

export default function PincodeMessage() {
  const data = useLoaderData();
  const fetcher = useFetcher();
  const [message, setMessage] = useState(data.message);
  const [enabled, setEnabled] = useState(data.enabled);

  const saving = fetcher.state !== "idle";
  const preview = message
    .replace(/\{products\}/g, "The Collection Snowboard: Liquid")
    .replace(/\{pincode\}/g, "500085");

  const save = () =>
    fetcher.submit({ message, enable: String(enabled) }, { method: "POST" });

  return (
    <s-page heading="Pincode delivery message">
      <s-section heading="Checkout error message">
        <s-stack gap="base">
          <s-paragraph>
            This message is shown in checkout when a product in the cart cannot
            be delivered to the entered pincode. Use {"{products}"} for the
            product name(s) and {"{pincode}"} for the pincode.
          </s-paragraph>

          <s-text-area
            label="Message"
            rows={3}
            value={message}
            onInput={(e) => setMessage(e.currentTarget.value)}
          ></s-text-area>

          <s-banner tone="info">Preview: {preview}</s-banner>

          <s-checkbox
            label="Block checkout for blocked pincodes"
            checked={enabled}
            onChange={(e) => setEnabled(e.currentTarget.checked)}
          ></s-checkbox>

          <s-stack direction="inline" gap="base">
            <s-button
              variant="primary"
              onClick={save}
              {...(saving ? { loading: true } : {})}
            >
              Save
            </s-button>
            <s-button onClick={() => setMessage(DEFAULT_MESSAGE)}>
              Reset to default
            </s-button>
          </s-stack>

          {fetcher.data &&
            (fetcher.data.errors.length ? (
              <s-banner tone="critical">
                {fetcher.data.errors[0].message}
              </s-banner>
            ) : (
              <s-banner tone="success">
                Saved. The new message is live in checkout.
              </s-banner>
            ))}
        </s-stack>
      </s-section>
    </s-page>
  );
}
