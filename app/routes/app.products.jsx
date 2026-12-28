import { useFetcher, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";

/* =========================================================
   BACKEND (runs on the server)
   ========================================================= */

// SHOW products
export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(`#graphql
    query {
      products(first: 20, reverse: true) {
        nodes {
          id
          title
          handle
          status
          featuredMedia {
            preview {
              image { url altText }
            }
          }
          variants(first: 1) {
            nodes { id price }
          }
        }
      }
    }
  `);

  const json = await response.json();

  const products = json.data.products.nodes.map((p) => ({
    id: p.id,
    title: p.title,
    status: p.status,
    price: p.variants.nodes[0]?.price ?? "-",
    imageUrl: p.featuredMedia?.preview?.image?.url ?? null,
    imageAlt: p.featuredMedia?.preview?.image?.altText ?? p.title,
  }));

  return { products };
};

// ADD and DELETE products (one action, chosen by the "intent" field)
export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = form.get("intent");

  /* ---------- DELETE ---------- */
  if (intent === "delete") {
    const productId = String(form.get("productId") || "");
    if (!productId) return { error: "Missing product id." };

    const res = await admin.graphql(
      `#graphql
      mutation productDelete($input: ProductDeleteInput!) {
        productDelete(input: $input) {
          deletedProductId
          userErrors { field message }
        }
      }`,
      { variables: { input: { id: productId } } },
    );
    const result = (await res.json()).data.productDelete;

    if (result.userErrors.length) {
      return { error: result.userErrors[0].message };
    }
    return { success: true, message: "Product deleted." };
  }

  /* ---------- ADD ---------- */
  const title = String(form.get("title") || "").trim();
  const price = String(form.get("price") || "0");

  if (!title) return { error: "Enter a product title." };

  const createRes = await admin.graphql(
    `#graphql
    mutation productCreate($product: ProductCreateInput!) {
      productCreate(product: $product) {
        product {
          id
          title
          variants(first: 1) { nodes { id } }
        }
        userErrors { field message }
      }
    }`,
    { variables: { product: { title, status: "ACTIVE" } } },
  );
  const created = (await createRes.json()).data.productCreate;

  if (created.userErrors.length) {
    return { error: created.userErrors[0].message };
  }

  const product = created.product;

  const priceRes = await admin.graphql(
    `#graphql
    mutation variantUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
      productVariantsBulkUpdate(productId: $productId, variants: $variants) {
        userErrors { field message }
      }
    }`,
    {
      variables: {
        productId: product.id,
        variants: [{ id: product.variants.nodes[0].id, price }],
      },
    },
  );
  const priceErrors = (await priceRes.json()).data.productVariantsBulkUpdate
    .userErrors;

  if (priceErrors.length) return { error: priceErrors[0].message };

  return { success: true, message: `Added "${product.title}".` };
};

/* =========================================================
   FRONTEND (renders in the browser)
   ========================================================= */

export default function Products() {
  const { products } = useLoaderData();
  const addFetcher = useFetcher();
  const deleteFetcher = useFetcher();

  const adding = addFetcher.state !== "idle";
  const deleting = deleteFetcher.state !== "idle";

  const handleDelete = (product) => {
    if (!window.confirm(`Delete "${product.title}"?`)) return;
    deleteFetcher.submit(
      { intent: "delete", productId: product.id },
      { method: "post" },
    );
  };

  // Opens the product's edit page in Shopify admin
  const handleEdit = (product) => {
    const numericId = product.id.split("/").pop();
    window.open(`shopify:admin/products/${numericId}`, "_top");
  };

  const message = addFetcher.data || deleteFetcher.data;

  const cell = { padding: 8, verticalAlign: "middle" };

  return (
    <s-page heading="Products">
      {/* ---------- Add product form ---------- */}
      <s-section heading="Add a product">
        <addFetcher.Form method="post">
          <input type="hidden" name="intent" value="add" />
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <input
              name="title"
              placeholder="Product title"
              required
              style={{ padding: 8, minWidth: 240 }}
            />
            <input
              name="price"
              type="number"
              step="0.01"
              min="0"
              placeholder="Price"
              defaultValue="10.00"
              style={{ padding: 8, width: 120 }}
            />
            <button
              type="submit"
              disabled={adding}
              style={{ padding: "8px 16px" }}
            >
              {adding ? "Adding..." : "Add product"}
            </button>
          </div>
        </addFetcher.Form>

        {message?.error && <p style={{ color: "red" }}>{message.error}</p>}
        {message?.success && (
          <p style={{ color: "green" }}>{message.message}</p>
        )}
      </s-section>

      {/* ---------- Products list ---------- */}
      <s-section heading={`Products list (${products.length})`}>
        {products.length === 0 ? (
          <p>No products yet. Add one above.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                textAlign: "left",
                borderCollapse: "collapse",
              }}
            >
              <thead>
                <tr>
                  <th style={cell}>Image</th>
                  <th style={cell}>Title</th>
                  <th style={cell}>Status</th>
                  <th style={cell}>Price</th>
                  <th style={cell}>Edit</th>
                  <th style={cell}>Delete</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr
                    key={product.id}
                    style={{ borderTop: "1px solid #e1e3e5" }}
                  >
                    <td style={cell}>
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.imageAlt}
                          width={48}
                          height={48}
                          style={{ objectFit: "cover", borderRadius: 6 }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 48,
                            height: 48,
                            borderRadius: 6,
                            background: "#f1f2f3",
                          }}
                        />
                      )}
                    </td>
                    <td style={cell}>{product.title}</td>
                    <td style={cell}>{product.status}</td>
                    <td style={cell}>{product.price}</td>
                    <td style={cell}>
                      <button
                        type="button"
                        onClick={() => handleEdit(product)}
                        style={{ padding: "6px 12px" }}
                      >
                        Edit
                      </button>
                    </td>
                    <td style={cell}>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => handleDelete(product)}
                        style={{
                          padding: "6px 12px",
                          background: "#d72c0d",
                          color: "#fff",
                          border: "none",
                          borderRadius: 4,
                          cursor: "pointer",
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </s-section>
    </s-page>
  );
}
