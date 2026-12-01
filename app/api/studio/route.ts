import { createHmac, timingSafeEqual } from "node:crypto"
import { hasUploadAgreement } from "@/lib/backend/auth"
import { authenticated, field, InputError, jsonBody } from "@/lib/backend/http"
import {
  asGarment,
  catalogGarment,
  livePost,
  workspaceProfile,
} from "@/lib/backend/studio"
import { studioWardrobe } from "@/lib/studio-wardrobe"
import { checked, database, uuid } from "@/lib/backend/store"
import type { Candidate, PieceDetails, MoodFields } from "@/lib/backend/types"

function id(value: unknown): string {
  if (!uuid(value)) throw new InputError("Select an available item")
  return value
}
function details(body: Record<string, unknown>): PieceDetails {
  const { slot, style } = body
  if (
    (slot !== "top" && slot !== "pants") ||
    (style !== "Formal" && style !== "Streetwear")
  )
    throw new InputError("Choose a category and style")
  return { name: field(body.name, 60), slot, style }
}
function signature(
  owner: string,
  outfit: string,
  cover: string,
  thumb: string
): string {
  return createHmac("sha256", process.env.SUPABASE_SECRET_KEY!)
    .update([owner, outfit, cover, thumb].join("/"))
    .digest("hex")
}
function moodFields(value: unknown): MoodFields | null {
  if (!value) return null
  if (typeof value !== "object") throw new InputError("Enter the Mood details")
  const m = value as Record<string, unknown>
  return {
    title: field(m.title, 70),
    palette: field(m.palette, 120),
    silhouette: field(m.silhouette, 120),
    stylingNotes: field(m.stylingNotes, 400),
  }
}
export async function POST(request: Request): Promise<Response> {
  return authenticated(request, async (user) => {
    const body = await jsonBody(request)
    const db = database()
    const owner = user.id
    switch (body.action) {
      case "wardrobeStart": {
        const { choice } = body
        if (choice !== "upload" && choice !== "samples" && choice !== "skip")
          throw new InputError("Choose how to start your wardrobe.")
        const samples = choice === "samples" ? studioWardrobe : []
        const { error } = await db.rpc("start_wardrobe", {
          p_owner: owner,
          p_samples: samples.map(({ id, name, slot, style }) => ({
            catalog_key: id,
            name,
            slot,
            style,
          })),
        })
        if (error) throw error
        break
      }
      case "acceptUploadTerms": {
        if (body.agree !== true)
          throw new InputError("Confirm the upload terms to continue.")
        if (!hasUploadAgreement(user)) {
          const { error } = await db.auth.admin.updateUserById(owner, {
            app_metadata: {
              upload_terms_accepted_at: new Date().toISOString(),
            },
          })
          if (error) throw error
        }
        return Response.json({ accepted: true })
      }
      case "catalog":
        return Response.json(await catalogGarment(owner, field(body.key, 80)))
      case "garment":
        throw new InputError(
          "Scan and review this photo before adding it to your wardrobe."
        )
      case "save": {
        const saved = checked(
          await db.rpc("save_pair", {
            p_owner: owner,
            p_top: id(body.top),
            p_pants: id(body.pants),
            p_parent: body.parent ? id(body.parent) : null,
          })
        )
        return Response.json({ id: saved })
      }
      case "rename":
      case "favorite":
      case "archive": {
        const outfit = body.kind === "outfit"
        if (!outfit && body.kind !== "garment")
          throw new InputError("Choose a wardrobe item")
        let change: Record<string, string | boolean>
        if (body.action === "rename") {
          change = {
            [outfit ? "title" : "name"]: field(body.name, outfit ? 125 : 60),
          }
        } else if (body.action === "favorite") {
          if (typeof body.favorite !== "boolean")
            throw new InputError("Choose a favorite state")
          change = { favorite: body.favorite }
        } else {
          change = { archived: true, favorite: false }
        }
        const updated = checked(
          await db
            .from(outfit ? "outfits" : "garments")
            .update(change)
            .eq("owner_id", owner)
            .eq("id", id(body.id))
            .eq("archived", false)
            .select("id")
        )
        if (!updated.length)
          throw new InputError("This item is no longer available.", 404)
        break
      }
      case "remove": {
        const { error } = await db
          .from("outfits")
          .update({ archived: true, favorite: false })
          .eq("id", id(body.outfit))
          .eq("owner_id", owner)
        if (error) throw error
        break
      }
      case "review": {
        if (!Array.isArray(body.pieces) || body.pieces.length > 2)
          throw new InputError("Invalid selection")
        const pieces: Candidate[] = body.pieces.map((p) => ({
          ...details(p),
          assetId: id(p.assetId),
        }))
        const job = checked(
          await db
            .from("ai_jobs")
            .select("results")
            .eq("owner_id", owner)
            .eq("id", id(body.job))
            .eq("kind", "extract")
            .eq("status", "ready")
            .single()
        )
        for (const piece of pieces) {
          if (
            !Array.isArray(job.results) ||
            !job.results.some(
              (r: Candidate & { scanVersion?: number }) =>
                r.scanVersion === 1 &&
                r.assetId === piece.assetId &&
                r.slot === piece.slot
            )
          )
            throw new InputError("Scan this photo again before saving.")
        }
        const { error } = await db.rpc("accept_extraction", {
          p_owner: owner,
          p_job: id(body.job),
          p_pieces: pieces,
        })
        if (error?.message.startsWith("Wardrobe limit reached"))
          throw new InputError(error.message, 409)
        if (error) throw error
        if (!pieces.length) return Response.json([])
        const rows = checked(
          await db
            .from("garments")
            .select("*")
            .eq("owner_id", owner)
            .eq("archived", false)
            .in(
              "asset_id",
              pieces.map((piece) => piece.assetId)
            )
        )
        return Response.json(rows.map(asGarment))
      }
      case "preview": {
        const outfit = id(body.outfit)
        const { assetBytes, composeCover, storeImage } = await import("@/lib/backend/images")
        let image: Buffer
        if (body.generated) {
          const assetId = id(body.generated)
          checked(
            await db
              .from("ai_jobs")
              .select("id")
              .eq("owner_id", owner)
              .eq("outfit_id", outfit)
              .eq("kind", "outfit_image")
              .eq("status", "ready")
              .contains("results", [{ assetId }])
              .limit(1)
              .single()
          )
          image = await assetBytes(owner, assetId)
        } else image = await composeCover(owner, outfit)
        const cover = await storeImage(owner, "cover", image)
        const thumb = await storeImage(owner, "thumbnail", image)
        return Response.json({
          cover,
          thumb,
          signature: signature(owner, outfit, cover, thumb),
        })
      }
      case "publish": {
        const outfit = id(body.outfit),
          cover = id(body.cover),
          thumb = id(body.thumb)
        const token = field(body.signature, 64)
        if (
          !/^[0-9a-f]{64}$/.test(token) ||
          !timingSafeEqual(
            Buffer.from(token),
            Buffer.from(signature(owner, outfit, cover, thumb))
          )
        )
          throw new InputError("Preview the cover before publishing")
        const post = checked(
          await db.rpc("publish_studio_post", {
            p_owner: owner,
            p_key: id(body.requestKey),
            p_outfit: outfit,
            p_cover: cover,
            p_thumb: thumb,
            p_caption: field(body.caption, 600, false),
            p_mood: moodFields(body.mood),
          })
        )
        return Response.json({ id: post })
      }
      case "withdraw": {
        const { error } = await db
          .from("posts")
          .update({ withdrawn_at: new Date().toISOString() })
          .eq("id", id(body.post))
          .eq("author_id", owner)
          .is("withdrawn_at", null)
        if (error) throw error
        break
      }
      case "bookmark": {
        await workspaceProfile(user)
        const post = id(body.post)
        if (!(await livePost(post)))
          throw new InputError("Post is unavailable", 404)
        const query =
          body.saved === true
            ? db
                .from("bookmarks")
                .upsert(
                  { owner_id: owner, post_id: post },
                  { onConflict: "owner_id,post_id" }
                )
            : db
                .from("bookmarks")
                .delete()
                .eq("owner_id", owner)
                .eq("post_id", post)
        const { error } = await query
        if (error) throw error
        break
      }
      case "profile": {
        const handle = field(body.handle, 32).toLowerCase()
        if (!/^[a-z0-9_]{3,32}$/.test(handle))
          throw new InputError(
            "Use 3–32 letters, numbers or underscores for your handle"
          )
        const avatar = body.avatar ? id(body.avatar) : undefined
        if (avatar)
          checked(
            await db
              .from("assets")
              .select("id")
              .eq("kind", "avatar")
              .eq("owner_id", owner)
              .eq("id", avatar)
              .single()
          )
        const { error } = await db
          .from("profiles")
          .update({
            handle,
            display_name: field(body.name, 60),
            bio: field(body.bio, 240, false),
            avatar_id: avatar,
            setup_complete: true,
          })
          .eq("id", owner)
          .select("id")
          .single()
        if (error?.code === "23505")
          throw new InputError("That handle is taken", 409)
        if (error) throw error
        break
      }
      default:
        throw new InputError("Unknown Studio action")
    }
    return Response.json({ ok: true })
  })
}
