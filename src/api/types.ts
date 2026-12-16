export type {
  Customer, LedgerEntry, LedgerPage, EntryType, MovementTypeInput, Me, Reconciliation, Health,
  Suggestion, DashboardSummary, AuditRow, Receipt, ImportRowView, ImportJob,
} from "../generated/app-hub";
import type { CustomerPage, SettingsApi } from "../generated/app-hub";

export type Page<T> = Omit<CustomerPage, "items"> & { items: T[] };
export type Settings = Awaited<ReturnType<SettingsApi["getSettings"]>>;
