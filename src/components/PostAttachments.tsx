import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ATTACHMENT_BUCKET, formatBytes, type Attachment } from "@/lib/feedback";

export function PostAttachments({ attachments }: { attachments: Attachment[] }) {
  const paths = attachments.map((a) => a.path);
  const { data: urls } = useQuery({
    queryKey: ["attachment-urls", paths],
    enabled: paths.length > 0,
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(ATTACHMENT_BUCKET).createSignedUrls(paths, 60 * 60);
      if (error) throw error;
      return Object.fromEntries(data.map((d) => [d.path, d.signedUrl]));
    },
  });
  if (attachments.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-2" aria-label="Attachments">
      {attachments.map((a) => {
        const url = urls?.[a.path];
        const isImage = a.mime_type.startsWith("image/");
        return (
          <li key={a.id}>
            <a href={url} target="_blank" rel="noreferrer" title={a.name}
              className="flex h-20 w-28 flex-col overflow-hidden rounded-lg border bg-muted/40 text-xs hover:border-primary/50">
              {isImage && url ? (
                <img src={url} alt={a.name} className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <span className="flex h-full flex-col items-center justify-center gap-1 px-2 text-muted-foreground">
                  <FileText className="size-5" />
                  <span className="w-full truncate text-center">{a.name}</span>
                  <span>{formatBytes(a.size)}</span>
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
