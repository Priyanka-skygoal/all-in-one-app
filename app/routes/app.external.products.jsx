import {
  Page,
  Layout,
  Card,
  Text,
  Thumbnail,
  Button,
  DataTable,
} from "@shopify/polaris";

import { useLoaderData } from "react-router";

// External API URL
const EXTERNAL_API_URL = "https://fakestoreapi.com/products";

// Loader: Fetch external products
export const loader = async () => {
  const response = await fetch(EXTERNAL_API_URL);

  if (!response.ok) {
    throw new Response("Failed to fetch products", {
      status: response.status,
    });
  }

  const products = await response.json();

  return products;
};

// External Products Component
export default function ExternalProducts() {
  const products = useLoaderData();

  // Convert products into table rows
  const rows = products.map((product) => [
    <Thumbnail
      source={product.image || ""}
      alt={product.title || "Product Image"}
      size="small"
    />,

    product.title,

    "Available",

    `$${product.price}`,

    <Button onClick={() => alert(`Edit: ${product.title}`)}>Edit</Button>,

    <Button tone="critical" onClick={() => alert(`Delete: ${product.title}`)}>
      Delete
    </Button>,
  ]);

  return (
    <Page fullWidth title="External Products">
      <Layout>
        <Layout.Section>
          <Card>
            <div style={{ padding: "16px" }}>
              <Text as="h2" variant="headingMd">
                External Products List
              </Text>
            </div>

            <DataTable
              columnContentTypes={[
                "text",
                "text",
                "text",
                "text",
                "text",
                "text",
              ]}
              headings={["Image", "Title", "Status", "Price", "Edit", "Delete"]}
              rows={rows}
            />
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
