import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  StaffAccessError,
  requirePermission,
} from "@/lib/staff/server";
import { parseInviteEditorPayload } from "@/lib/staff/validation";

const statusForStaffAccessError = (error: unknown) => {
  if (error instanceof StaffAccessError) {
    return error.code === "not_authenticated" ? 401 : 403;
  }

  return null;
};

const errorCode = (error: unknown) =>
  error && typeof error === "object" && "code" in error
    ? String(error.code)
    : null;

export async function POST(request: Request) {
  try {
    const payload = parseInviteEditorPayload(await request.json());
    const client = await createServerSupabaseClient();
    const staff = await requirePermission(client, "staf.kelola");
    // Checked before the email goes out; provision_invited_editor enforces it again. Only Superadmin holds
    // hak_akses.kelola (save_role_permissions refuses to grant it), so it marks a Superadmin caller.
    if (payload.roleCode === "admin" && !staff.permissions.includes("hak_akses.kelola")) {
      return Response.json({ error: "forbidden" }, { status: 403 });
    }

    const adminClient = createSupabaseAdminClient();
    // Default (locked) invite template returns the session in the URL fragment; /auth/confirm reads it
    // and sends the editor on to /staff/update-password to create a password.
    const callbackUrl = new URL("/auth/confirm", request.url);
    const { data: inviteData, error: inviteError } =
      await adminClient.auth.admin.inviteUserByEmail(payload.email, {
        redirectTo: callbackUrl.toString(),
      });

    if (inviteError?.code === "email_exists" || /already been registered/i.test(inviteError?.message ?? "")) {
      return Response.json({ error: "email_registered" }, { status: 409 });
    }
    if (inviteError?.status === 429) {
      return Response.json({ error: "rate_limited" }, { status: 429 });
    }
    if (inviteError || !inviteData.user) {
      console.error("invite-editor failed:", inviteError);
      return Response.json({ error: "invite_failed" }, { status: 502 });
    }

    const { data: provisionedUserId, error: provisionError } = await client.rpc(
      "provision_invited_editor",
      {
        p_target_user_id: inviteData.user.id,
        p_display_name: payload.displayName,
        p_role_code: payload.roleCode,
      },
    );

    if (provisionError || !provisionedUserId) {
      await adminClient.auth.admin.deleteUser(inviteData.user.id);

      if (provisionError?.message === "target_already_staff") {
        return Response.json({ error: "staff_conflict" }, { status: 409 });
      }
      if (provisionError?.message === "superadmin_only") {
        return Response.json({ error: "forbidden" }, { status: 403 });
      }
      if (provisionError?.message === "role_unknown") {
        return Response.json({ error: "validation_error" }, { status: 400 });
      }

      return Response.json({ error: "provision_failed" }, { status: 502 });
    }

    return Response.json(
      { userId: provisionedUserId },
      { status: 201 },
    );
  } catch (error) {
    const accessStatus = statusForStaffAccessError(error);
    if (accessStatus) {
      return Response.json(
        { error: accessStatus === 401 ? "unauthenticated" : "forbidden" },
        { status: accessStatus },
      );
    }

    if (errorCode(error) === "validation_error" || error instanceof SyntaxError) {
      return Response.json({ error: "validation_error" }, { status: 400 });
    }

    return Response.json({ error: "invite_failed" }, { status: 502 });
  }
}
