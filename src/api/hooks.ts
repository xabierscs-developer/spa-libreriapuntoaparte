import { useQuery } from "@tanstack/react-query";
import { libreriaApi } from "./client";
import type { ListLedgerRequest } from "../generated/app-hub";

export function useCustomer(id: number | undefined) {
  return useQuery({
    queryKey: ["customer", id],
    queryFn: ({ signal }) => libreriaApi.customers.getCustomer({ id: id! }, { signal }),
    enabled: id !== undefined && Number.isFinite(id),
  });
}

export function useLedger(params: ListLedgerRequest, enabled = true) {
  return useQuery({
    queryKey: ["ledger", params],
    queryFn: ({ signal }) => libreriaApi.ledger.listLedger(params, { signal }),
    enabled,
    placeholderData: (previous) => previous,
  });
}
