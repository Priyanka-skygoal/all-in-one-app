// @ts-nocheck
import "@shopify/ui-extensions/preact";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";

const NAMESPACE = "custom";
const KEY = "blocked_pincodes";

export default async () => {
  render(<Extension />, document.body);
};

function parsePincodes(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {
    /* not JSON, fall through to comma separated */
  }
  return String(value)
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}

const GET_QUERY = `
  query ($id: ID!) {
    product(id: $id) {
      metafield(namespace: "custom", key: "blocked_pincodes") { value }
    }
    shop {
      master: metafield(namespace: "$app:delivery", key: "pincode_list") { value }
    }
    metafieldDefinitions(first: 1, ownerType: PRODUCT, namespace: "custom", key: "blocked_pincodes") {
      nodes { type { name } }
    }
  }`;

const SET_MUTATION = `
  mutation ($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) { userErrors { message } }
  }`;

const DELETE_MUTATION = `
  mutation ($metafields: [MetafieldIdentifierInput!]!) {
    metafieldsDelete(metafields: $metafields) { userErrors { message } }
  }`;

const CHECK_QUERY = `
  query ($id: ID!) {
    product(id: $id) {
      metafield(namespace: "custom", key: "blocked_pincodes") { value }
    }
  }`;

function Extension() {
  const productId = shopify.data.selected?.[0]?.id;

  const [masterList, setMasterList] = useState([]);
  const [selected, setSelected] = useState([]);
  const [extra, setExtra] = useState([]);
  const [newPin, setNewPin] = useState("");
  const [type, setType] = useState("list.single_line_text_field");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    (async () => {
      const res = await shopify.query(GET_QUERY, {
        variables: { id: productId },
      });
      const data = res?.data;
      setSelected(parsePincodes(data?.product?.metafield?.value));
      setMasterList(parsePincodes(data?.shop?.master?.value));
      const defType = data?.metafieldDefinitions?.nodes?.[0]?.type?.name;
      if (defType) setType(defType);
      setLoading(false);
    })();
  }, [productId]);

  const options = [...new Set([...masterList, ...selected, ...extra])].sort();

  function toggle(pincode, checked) {
    setMessage(null);
    setSelected(
      checked
        ? [...new Set([...selected, pincode])]
        : selected.filter((p) => p !== pincode),
    );
  }

  function addPincode() {
    const v = newPin.trim();
    if (!/^\d{6}$/.test(v)) {
      setMessage({ tone: "critical", text: "A pincode must be 6 digits." });
      return;
    }
    setMessage(null);
    setExtra([...new Set([...extra, v])]);
    setSelected([...new Set([...selected, v])]);
    setNewPin("");
  }

  async function save() {
    setMessage(null);
    setSaving(true);

    const pincodes = [...new Set(selected)].sort();
    let res;
    try {
      if (pincodes.length === 0) {
        res = await shopify.query(DELETE_MUTATION, {
          variables: {
            metafields: [
              { ownerId: productId, namespace: NAMESPACE, key: KEY },
            ],
          },
        });
      } else {
        res = await shopify.query(SET_MUTATION, {
          variables: {
            metafields: [
              {
                ownerId: productId,
                namespace: NAMESPACE,
                key: KEY,
                type,
                value: type.startsWith("list.")
                  ? JSON.stringify(pincodes)
                  : pincodes.join(","),
              },
            ],
          },
        });
      }
    } catch (err) {
      setSaving(false);
      setMessage({ tone: "critical", text: "Error: " + String(err) });
      return;
    }

    const errors =
      res?.data?.metafieldsSet?.userErrors ??
      res?.data?.metafieldsDelete?.userErrors;
    if (res?.errors || !res?.data || (errors && errors.length)) {
      setSaving(false);
      setMessage({
        tone: "critical",
        text: "Save failed: " + JSON.stringify(res?.errors ?? errors ?? res),
      });
      return;
    }

    const check = await shopify.query(CHECK_QUERY, {
      variables: { id: productId },
    });
    const stored = parsePincodes(check?.data?.product?.metafield?.value);
    setSaving(false);

    const ok =
      pincodes.length === stored.length &&
      pincodes.every((p) => stored.includes(p));
    setMessage(
      ok
        ? { tone: "success", text: "Saved: " + (stored.join(", ") || "none") }
        : {
            tone: "critical",
            text:
              "Not stored. Response: " + JSON.stringify(check?.data ?? check),
          },
    );
  }

  return (
    <s-admin-block heading="Blocked pincodes">
      <s-stack gap="small">
        <s-text color="subdued">
          Tick the pincodes this product cannot be delivered to.
        </s-text>

        {options.length === 0 && !loading && (
          <s-text>No pincodes yet. Add one below.</s-text>
        )}

        <s-grid gridTemplateColumns="1fr 1fr 1fr" gap="small-200">
          {options.map((p) => (
            <s-checkbox
              key={p}
              label={p}
              checked={selected.includes(p)}
              onChange={(e) => toggle(p, e.currentTarget.checked)}
            ></s-checkbox>
          ))}
        </s-grid>

        <s-grid
          gridTemplateColumns="1fr auto auto"
          gap="small"
          alignItems="end"
        >
          <s-text-field
            label="Add a pincode"
            placeholder="500085"
            value={newPin}
            onInput={(e) => setNewPin(e.currentTarget.value)}
          ></s-text-field>
          <s-button onClick={addPincode}>Add</s-button>
          <s-button
            variant="primary"
            onClick={save}
            loading={saving}
            disabled={loading}
          >
            Save
          </s-button>
        </s-grid>

        {message && <s-banner tone={message.tone}>{message.text}</s-banner>}
      </s-stack>
    </s-admin-block>
  );
}
