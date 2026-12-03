import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { openPendingPreview } from "@/modules/resumes/upload.service";

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const preview = await openPendingPreview(user, id);
    const fileName = preview.fileName.replace(/["\r\n]/g, "");

    if (preview.mimeType === DOCX_MIME) {
      const mammoth = await import("mammoth");
      const converted = await mammoth.convertToHtml({
        buffer: Buffer.from(await preview.response.arrayBuffer()),
      });
      const html = converted.value.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "");
      return new Response(documentHtml(html), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    return new Response(preview.response.body, {
      headers: {
        "Content-Type": preview.mimeType,
        "Content-Disposition": `inline; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "The resume could not be shown.");
  }
}

function documentHtml(body: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Georgia,serif;line-height:1.5;padding:32px;color:#1c1917}p{margin:0 0 12px}</style></head><body>${body}</body></html>`;
}
