import { useCan } from "./OperatorProvider";
import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { Permission, ApiResponse } from "../generated/app-hub";
import { download, friendly } from "../api/client";
import { useToast } from "./Toast";

export function DownloadLink({ request, filename, className, children, permission = "EXPORT" }: {
  permission?: Permission;
  request: () => Promise<ApiResponse<Blob>>;
  filename: string;
  className?: string;
  children: ReactNode;
}) {
  const canExport = useCan(permission);
  const { notify } = useToast();
  const transfer = useMutation({
    mutationFn: () => download(request(), filename),
    onError: (error) => notify(friendly(error), "error"),
  });
  if (!canExport) return null;
  return <a href="#download" className={className} aria-disabled={transfer.isPending}
    onClick={(event) => {
      event.preventDefault();
      if (!transfer.isPending) transfer.mutate();
    }}>{children}</a>;
}
