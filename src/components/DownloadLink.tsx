import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { ApiResponse } from "../generated/app-hub";
import { download, friendly } from "../api/client";
import { useToast } from "./Toast";

export function DownloadLink({ request, filename, className, children }: {
  request: () => Promise<ApiResponse<Blob>>;
  filename: string;
  className?: string;
  children: ReactNode;
}) {
  const { notify } = useToast();
  const transfer = useMutation({
    mutationFn: () => download(request(), filename),
    onError: (error) => notify(friendly(error), "error"),
  });
  return <a href="#download" className={className} aria-disabled={transfer.isPending}
    onClick={(event) => {
      event.preventDefault();
      if (!transfer.isPending) transfer.mutate();
    }}>{children}</a>;
}
