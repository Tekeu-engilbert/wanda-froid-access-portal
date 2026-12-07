export type ClientListFilters = {
  type: string;
  status: string;
  query: string;
};

type FilterableClient = {
  client_type: string;
  status: string;
  display_name: string;
  legal_name: string | null;
  contact_name: string | null;
  phone: string;
  email: string | null;
  billing_city: string | null;
};

export function filterClientRows<T extends FilterableClient>(
  clients: T[],
  filters: ClientListFilters,
): T[] {
  const normalizedQuery = filters.query.trim().toLocaleLowerCase("fr-FR");

  return clients.filter((client) => {
    const matchesType = filters.type === "tous" || client.client_type === filters.type;
    const matchesStatus = filters.status === "tous" || client.status === filters.status;
    const searchableText = [
      client.display_name,
      client.legal_name,
      client.contact_name,
      client.phone,
      client.email,
      client.billing_city,
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("fr-FR");

    return matchesType && matchesStatus && (!normalizedQuery || searchableText.includes(normalizedQuery));
  });
}
