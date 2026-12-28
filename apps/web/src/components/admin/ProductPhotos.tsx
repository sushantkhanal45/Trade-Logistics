"use client";

import { useEffect, useId, useImperativeHandle, useRef, useState, type ComponentProps, type DragEvent, type Ref } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { discardUnsavedPhoto, getPhotoUploadTicket } from "@/actions/admin/products";
import {
  MAX_PHOTO_BYTES,
  MAX_PRODUCT_PHOTOS,
  PHOTO_ACCEPT,
  type ProductPhoto,
  type UploadTicket,
} from "@/lib/product-photos";
import { cn } from "@/lib/utils";

/** On Cloudinary. `saved`: the product uses it; otherwise it was uploaded by a save that then failed. */
type Ready = { key: string; state: "ready"; photo: ProductPhoto; url: string | null; saved: boolean };
/** Chosen but only in the browser, shown from a local preview, until the product is saved. */
type Local = { key: string; state: "local"; file: File; preview: string };
type Uploading = { key: string; state: "uploading"; file: File; preview: string };
type Item = Ready | Local | Uploading;

/** What the product form calls on this list. */
export type ProductPhotosHandle = {
  /**
   * Uploads the photos chosen since the last save, just before the product is saved, and
   * returns the whole list in order. Null if an upload failed; the problems are shown here.
   */
  uploadPending: () => Promise<ProductPhoto[] | null>;
  /** The save went through: every photo in the list now belongs to the product. */
  markSaved: () => void;
};

type CloudinaryResponse = {
  public_id?: string;
  width?: number;
  height?: number;
  secure_url?: string;
  error?: { message?: string };
};

const EXTENSIONS = /\.(jpe?g|png|webp|heic|heif)$/i;
const mb = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;

/** Reason a file can't be used, or null. Cloudinary checks again; this saves the wait. */
function rejectReason(file: File): string | null {
  if (!file.type.startsWith("image/") && !EXTENSIONS.test(file.name)) return "not a photo (use JPG, PNG, WebP or HEIC)";
  if (file.size > MAX_PHOTO_BYTES) return `larger than ${mb(MAX_PHOTO_BYTES)}`;
  return null;
}

async function upload(file: File, ticket: UploadTicket): Promise<ProductPhoto & { url: string | null }> {
  const body = new FormData();
  for (const [k, v] of Object.entries(ticket.fields)) body.append(k, v);
  body.append("file", file);
  const res = await fetch(ticket.url, { method: "POST", body });
  const json = (await res.json().catch(() => ({}))) as CloudinaryResponse;
  if (!res.ok || !json.public_id || !json.width || !json.height) {
    throw new Error(json.error?.message ?? `upload failed (${res.status})`);
  }
  return { publicId: json.public_id, width: json.width, height: json.height, url: json.secure_url ?? null };
}

/**
 * Photos for one product.
 *
 * - Chosen photos stay in the browser, shown from a local preview, until the product is saved:
 *   nothing reaches Cloudinary for a product that is never created. The form calls
 *   `uploadPending` on save; files then go from the browser straight to Cloudinary with a
 *   signed ticket (never through our server), and the form submits their IDs.
 * - Removing a saved photo takes it off the list; the server deletes it from Cloudinary when
 *   the product is saved without it (actions/admin/products.ts).
 * - A photo uploaded by a save that failed, and then removed or left behind when the form
 *   closes, is deleted from Cloudinary straight away.
 */
export function ProductPhotos({
  id,
  initial,
  productName,
  error,
  onBusyChange,
  ref,
}: {
  /** For the error summary link. */
  id: string;
  initial: (ProductPhoto & { url: string | null })[];
  productName: string;
  error?: string;
  onBusyChange: (busy: boolean) => void;
  ref?: Ref<ProductPhotosHandle>;
}) {
  const [items, setItems] = useState<Item[]>(() =>
    initial.map(({ url, ...photo }) => ({ key: photo.publicId, state: "ready", photo, url, saved: true })),
  );
  const [problems, setProblems] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const hintId = useId();
  const problemId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  // The latest list, for the handle and for clean-up when the form closes.
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const uploading = items.some((i) => i.state === "uploading");
  useEffect(() => onBusyChange(uploading), [uploading, onBusyChange]);

  // The form closed (or Next hid the page): photos uploaded by a failed save are not used by
  // any product, so delete them; the server double-checks before deleting.
  useEffect(
    () => () => {
      for (const i of itemsRef.current) {
        if (i.state === "ready" && !i.saved) void discardUnsavedPhoto(i.photo.publicId).catch(() => {});
      }
    },
    [],
  );

  useImperativeHandle(ref, () => ({
    async uploadPending() {
      const current = itemsRef.current;
      const pending = current.filter((i): i is Local => i.state === "local");
      const photos = (list: Item[]) => list.flatMap((i) => (i.state === "ready" ? [i.photo] : []));
      if (pending.length === 0) return photos(current);

      setProblems([]);
      setItems((list) => list.map((i) => (i.state === "local" ? { ...i, state: "uploading" } : i)));

      const result = await getPhotoUploadTicket().catch(() => null);
      if (!result?.ok) {
        setItems((list) => list.map((i) => (i.state === "uploading" ? { ...i, state: "local" } : i)));
        setProblems([result?.message ?? "Could not reach the server. Check the connection and try again."]);
        inputRef.current?.focus();
        return null;
      }

      const done = new Map<string, Ready>();
      const failed: string[] = [];
      await Promise.all(
        pending.map(async ({ key, file, preview }) => {
          try {
            const { url, ...photo } = await upload(file, result.ticket);
            done.set(key, { key: photo.publicId, state: "ready", photo, url, saved: false });
            URL.revokeObjectURL(preview);
          } catch (err) {
            failed.push(`${file.name}: ${err instanceof Error ? err.message : "upload failed"}.`);
          }
        }),
      );

      // Uploaded photos take their place in the list; failed ones stay waiting, to retry.
      const next = current.map((i): Item => (i.state === "local" ? (done.get(i.key) ?? i) : i));
      setItems(next);
      itemsRef.current = next;
      if (failed.length > 0) {
        setProblems([...failed, "The product was not saved. Remove these photos or try again."]);
        inputRef.current?.focus();
        return null;
      }
      return photos(next);
    },
    markSaved() {
      setItems((list) => list.map((i) => (i.state === "ready" ? { ...i, saved: true } : i)));
    },
  }));

  const slots = MAX_PRODUCT_PHOTOS - items.length;

  function add(files: File[]) {
    const found: string[] = [];
    const accepted: File[] = [];
    for (const file of files) {
      const reason = rejectReason(file);
      if (reason) found.push(`${file.name}: ${reason}.`);
      else accepted.push(file);
    }
    if (accepted.length > slots) {
      found.push(`Only ${MAX_PRODUCT_PHOTOS} photos per product; ${accepted.length - slots} not added.`);
      accepted.length = Math.max(0, slots);
    }
    setProblems(found);
    if (accepted.length === 0) return;
    setItems((list) => [
      ...list,
      ...accepted.map((file) => ({ key: crypto.randomUUID(), state: "local" as const, file, preview: URL.createObjectURL(file) })),
    ]);
  }

  function move(index: number, by: -1 | 1) {
    setItems((list) => {
      const next = [...list];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  }

  function remove(item: Item) {
    setItems((list) => list.filter((i) => i.key !== item.key));
    if (item.state === "local") URL.revokeObjectURL(item.preview);
    // Uploaded by a failed save and never used: delete it now. Saved photos go when the product is saved.
    else if (item.state === "ready" && !item.saved) void discardUnsavedPhoto(item.photo.publicId).catch(() => {});
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (slots > 0 && !uploading) add([...e.dataTransfer.files]);
  }

  return (
    <div>
      <p id={hintId} className="text-sm text-muted-foreground">
        Up to {MAX_PRODUCT_PHOTOS} photos, JPG, PNG, WebP or HEIC, each under {mb(MAX_PHOTO_BYTES)}. The first one is the
        cover shown in lists. Photos are cropped to a square on the website. New photos are uploaded, and removed ones
        deleted, when you save.
      </p>

      <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item, index) => (
          <li key={item.key} className="flex flex-col gap-2">
            <div className="relative aspect-square overflow-hidden rounded-md border border-border bg-muted">
              {item.state === "ready" ? (
                item.url ? (
                  <Image
                    src={item.url}
                    alt={`${productName || "Product"}, photo ${index + 1}`}
                    fill
                    sizes="(min-width: 1024px) 200px, 45vw"
                    className="object-cover"
                  />
                ) : null
              ) : (
                <>
                  {/* A local preview; HEIC shows only in Safari, so the file name sits underneath. */}
                  <p className="absolute inset-0 grid place-items-center p-3 text-center text-xs break-all text-muted-foreground">
                    {item.file.name}
                  </p>
                  <Image
                    src={item.preview}
                    alt={`${productName || "Product"}, photo ${index + 1}`}
                    fill
                    unoptimized
                    // A browser that can't show the file (HEIC outside Safari) leaves the name visible.
                    onError={(e) => {
                      e.currentTarget.style.visibility = "hidden";
                    }}
                    className="object-cover"
                  />
                  {item.state === "uploading" ? (
                    <div className="absolute inset-0 grid place-items-center bg-background/70 text-sm font-medium" role="status">
                      <span className="flex items-center gap-2">
                        <LoaderCircle aria-hidden className="size-5 animate-spin" />
                        Uploading
                      </span>
                    </div>
                  ) : (
                    <span className="absolute right-2 bottom-2 rounded bg-background/90 px-2 py-0.5 text-xs font-medium">
                      Not saved yet
                    </span>
                  )}
                </>
              )}
              {index === 0 && (
                <span className="absolute top-2 left-2 rounded bg-background/90 px-2 py-0.5 text-xs font-medium">Cover</span>
              )}
            </div>
            {item.state !== "uploading" && (
              <div className="flex items-center gap-1">
                <IconButton label={`Move photo ${index + 1} earlier`} disabled={index === 0 || uploading} onClick={() => move(index, -1)}>
                  <ChevronLeft aria-hidden className="size-4" />
                </IconButton>
                <IconButton
                  label={`Move photo ${index + 1} later`}
                  disabled={index === items.length - 1 || uploading}
                  onClick={() => move(index, 1)}
                >
                  <ChevronRight aria-hidden className="size-4" />
                </IconButton>
                <IconButton
                  label={`Remove photo ${index + 1}`}
                  disabled={uploading}
                  onClick={() => remove(item)}
                  className="ml-auto hover:text-destructive"
                >
                  <Trash2 aria-hidden className="size-4" />
                </IconButton>
              </div>
            )}
          </li>
        ))}

        {slots > 0 && (
          <li>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                "flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border p-3 text-center text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                dragging && "border-primary bg-primary/5 text-primary",
                uploading && "pointer-events-none opacity-50",
              )}
            >
              <ImagePlus aria-hidden className="size-6" />
              <span>
                <span className="font-medium">Add photos</span>
                <span className="block">or drop them here</span>
              </span>
              <input
                ref={inputRef}
                id={id}
                type="file"
                accept={PHOTO_ACCEPT}
                multiple
                disabled={uploading}
                className="sr-only"
                aria-describedby={cn(hintId, (error || problems.length > 0) && problemId)}
                onChange={(e) => {
                  add([...(e.target.files ?? [])]);
                  e.target.value = ""; // so choosing the same file again still fires
                }}
              />
            </label>
          </li>
        )}
      </ul>

      {(error || problems.length > 0) && (
        <ul id={problemId} role="alert" className="mt-3 flex flex-col gap-1 text-sm text-destructive">
          {error && <li>{error}</li>}
          {problems.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function IconButton({
  label,
  className,
  ...props
}: { label: string } & Omit<ComponentProps<"button">, "aria-label" | "type">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "grid size-10 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
      {...props}
    />
  );
}
