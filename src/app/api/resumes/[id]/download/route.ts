import { recordAudit } from "@/modules/audit/audit.service";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { openResumeDownload } from "@/modules/resumes/download.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const download = await openResumeDownload(id);
    if (!download) {
      return jsonError(404, "Resume was not found.");
    }
    await recordAudit({
      actorId: user.id,
      action: "resume.downloaded",
      candidateId: download.candidateId,
      resumeId: download.resumeId,
      summary: `Downloaded ${download.fileName}.`,
    });

    const fileName = download.fileName.replace(/["\r\n]/g, "");
    return new Response(download.response.body, {
      headers: {
        "Content-Type": download.mimeType,
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "The resume could not be downloaded.");
  }
}
