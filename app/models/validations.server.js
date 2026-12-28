export const NAMESPACES = {
  "order-limit": "$app:order-limit",
  "address-validation": "$app:address-validation",
};

// Returns existing validations (if any) so the UI can show saved settings.
export async function getValidations(admin) {
  const res = await admin.graphql(`#graphql
    query {
      validations(first: 50) {
        nodes {
          id
          enabled
          blockOnFailure
          orderLimit: metafield(namespace: "$app:order-limit", key: "config") { value }
          address: metafield(namespace: "$app:address-validation", key: "config") { value }
        }
      }
    }`);
  const { data } = await res.json();
  const out = { "order-limit": null, "address-validation": null };

  for (const v of data.validations.nodes) {
    if (v.orderLimit) {
      out["order-limit"] = {
        id: v.id,
        enabled: v.enabled,
        blockOnFailure: v.blockOnFailure,
        config: JSON.parse(v.orderLimit.value),
      };
    }
    if (v.address) {
      out["address-validation"] = {
        id: v.id,
        enabled: v.enabled,
        blockOnFailure: v.blockOnFailure,
        config: JSON.parse(v.address.value),
      };
    }
  }
  return out;
}

// Creates the validation the first time, updates it afterwards.
export async function saveValidation(
  admin,
  { handle, existingId, config, enable, blockOnFailure },
) {
  const metafields = [
    {
      namespace: NAMESPACES[handle],
      key: "config",
      type: "json",
      value: JSON.stringify(config),
    },
  ];

  const res = existingId
    ? await admin.graphql(
        `#graphql
        mutation($id: ID!, $validation: ValidationUpdateInput!) {
          validationUpdate(id: $id, validation: $validation) {
            userErrors { field message }
          }
        }`,
        {
          variables: {
            id: existingId,
            validation: { enable, blockOnFailure, metafields },
          },
        },
      )
    : await admin.graphql(
        `#graphql
        mutation($validation: ValidationCreateInput!) {
          validationCreate(validation: $validation) {
            userErrors { field message }
          }
        }`,
        {
          variables: {
            validation: {
              functionHandle: handle,
              enable,
              blockOnFailure,
              metafields,
            },
          },
        },
      );

  const json = await res.json();
  const result = json.data.validationUpdate ?? json.data.validationCreate;
  return result.userErrors;
}
