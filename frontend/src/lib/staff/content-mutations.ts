export * from "./content-mutations.mjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContentStatus } from "@/types/content";
import {
  SUPPORTED_ENTITIES,
  validateStatusTransition,
  assertCanMutateStatus,
  prepareSavePayload,
  insertWithUniqueSlug,
} from "./content-mutations.mjs";
import { UserFacingError } from "@/lib/api/errors";

export type ContentEntityType =
  | "announcements"
  | "events"
  | "schedules"
  | "media_assets"
  | "worship_services"
  | "church_people"
  | "church_assignments";

export interface StatusMutationParams {
  permissions: string[];
  entityType: ContentEntityType;
  id: string;
  newStatus: ContentStatus;
}

export interface DeleteMutationParams {
  role: string;
  entityType: ContentEntityType;
  id: string;
  reason: string;
}

export interface SaveMutationParams {
  permissions: string[];
  entityType: ContentEntityType;
  id?: string | null;
  data: Record<string, unknown>;
}

export async function executeStatusChange(
  client: SupabaseClient,
  params: StatusMutationParams
) {
  if (!SUPPORTED_ENTITIES.includes(params.entityType)) {
    throw new UserFacingError(`Entitas tidak valid: ${params.entityType}`);
  }
  assertCanMutateStatus(params.permissions, params.entityType);

  if (!validateStatusTransition(null, params.newStatus)) {
    throw new UserFacingError(`Status tidak valid: ${params.newStatus}`);
  }

  const { data, error } = await client
    .from(params.entityType)
    .update({ status: params.newStatus })
    .eq("id", params.id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export { executePermanentDelete } from "./content-deletion.mjs";

export async function executeSaveContent(
  client: SupabaseClient,
  params: SaveMutationParams
) {
  if (!SUPPORTED_ENTITIES.includes(params.entityType)) {
    throw new UserFacingError(`Entitas tidak valid: ${params.entityType}`);
  }
  assertCanMutateStatus(params.permissions, params.entityType);

  const payload = prepareSavePayload(params.entityType, params.data, Boolean(params.id));

  if (params.id) {
    const { data, error } = await client
      .from(params.entityType)
      .update(payload)
      .eq("id", params.id)
      .select()
      .single();

    if (error) {
      throw error;
    }
    return data;
  } else {
    if (!("slug" in payload)) {
      const { data, error } = await client.from(params.entityType).insert(payload).select().single();
      if (error) throw error;
      return data;
    }
    return insertWithUniqueSlug(
      (row) => client.from(params.entityType).insert(row).select().single(),
      payload
    );
  }
}

