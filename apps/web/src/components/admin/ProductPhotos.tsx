"use client";

import { useEffect, useId, useState, type ComponentProps, type DragEvent } from "react";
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

type Ready = { key: string; state: "ready"; photo: ProductPhoto; url: string | null };
type Uploading = { key: string; state: "uploading"; name: string };
type Item = Ready | Uploading;

type CloudinaryResponse = {
  public_id?: string;
  width?: number;
  height?: number;
  secure_url?: string;
  error?: { message?: string };
};

const EXTENSIONS = /\.(jpe?g|png|webp|heic|heif)$/i;
const mb = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;

/** Reason a file can't be uploaded, or null. Cloudinary checks again; this saves the wait. */
function rejectReason(file: File): string | null {
  if (!file.type.startsWith("image/") && !EXTENSIONS.test(file.name)) return "not a photo (use JPG, PNG, WebP or HEIC)";
  if (file.size > MAX_PHOTO_BYTES) return `larger than ${mb(MAX_PHOTO_BYTES)}`;
  return null;
}

async function upload(file: File, ticket: UploadTicket): Promise<Ready> {
  const body = new FormData();
  for (const [k, v] of Object.entries(ticket.fields)) body.append(k, v);
  body.append("file", file);
  const res = await fetch(ticket.url, { method: "POST", body });
  const json = (await res.json().catch(() => ({}))) as CloudinaryResponse;
  if (!res.ok || !json.public_id || !json.width || !json.height) {
    throw new Error(json.error?.message ?? `upload failed (${res.status})`);
  }
  return {
    key: json.public_id,
    state: "ready",
    photo: { publicId: json.public_id, width: json.width, height: json.height },
    url: json.secure_url ?? null,
  };
}

/**
 * Photos for one product. Files go from the browser straight to Cloudinary with a
 * signed ticket, so they never pass through our server; the form only submits the
 * resulting IDs, in order, as JSON in a hidden field.
 */
export function ProductPhotos({
  id,
  initial,
  productName,
  error,
  onBusyChange,
}: {
  /** For the error summary link. */
  id: string;
  initial: (ProductPhoto & { url: string | null })[];
  productName: string;
  error?: string;
  onBusyChange: (busy: boolean) => void;
}) {
  const [items, setItems] = useState<Item[]>(() =>
    initial.map(({ url, ...photo }) => ({ key: photo.publicId, state: "ready", photo, url })),
  );
  const [problems, setProblems] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const hintId = useId();
  const problemId = useId();

  const uploading = items.some((i) => i.state === "uploading");
  useEffect(() => onBusyChange(uploading), [uploading, onBusyChange]);

  const ready = items.filter((i): i is Ready => i.state === "ready");
  const slots = MAX_PRODUCT_PHOTOS - items.length;

  async function add(files: File[]) {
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

    const pending = accepted.map((file) => ({ file, key: crypto.randomUUID() }));
    setItems((list) => [...list, ...pending.map(({ file, key }) => ({ key, state: "uploading" as const, name: file.name }))]);

    const result = await getPhotoUploadTicket().catch(() => null);
    if (!result?.ok) {
      setItems((list) => list.filter((i) => !pending.some((p) => p.key === i.key)));
      setProblems((p) => [...p, result?.message ?? "Could not reach the server. Check the connection and try again."]);
      return;
    }

    await Promise.all(
      pending.map(async ({ file, key }) => {
        try {
          const done = await upload(file, result.ticket);
          setItems((list) => list.map((i) => (i.key === key ? done : i)));
        } catch (err) {
          setItems((list) => list.filter((i) => i.key !== key));
          setProblems((p) => [...p, `${file.name}: ${err instanceof Error ? err.message : "upload failed"}.`]);
        }
      }),
    );
  }

  function move(index: number, by: -1 | 1) {
    setItems((list) => {
      const next = [...list];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  }

  function remove(item: Ready) {
    setItems((list) => list.filter((i) => i.key !== item.key));
    // Only deletes it if no saved product uses it; saved photos go when the product is saved.
    void discardUnsavedPhoto(item.photo.publicId).catch(() => {});
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (slots > 0) void add([...e.dataTransfer.files]);
  }

  return (
    <div>
      <input type="hidden" name="photos" value={JSON.stringify(ready.map((i) => i.photo))} />
      <p id={hintId} className="text-sm text-muted-foreground">
        Up to {MAX_PRODUCT_PHOTOS} photos, JPG, PNG, WebP or HEIC, each under {mb(MAX_PHOTO_BYTES)}. The first one is the
        cover shown in lists. Photos are cropped to a square on the website. Removed photos are deleted when you save.
      </p>

      <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item, index) => (
          <li key={item.key} className="flex flex-col gap-2">
            <div className="relative aspect-square overflow-hidden rounded-md border border-border bg-muted">
              {item.state === "uploading" ? (
                <div className="grid size-full place-items-center p-3 text-center text-sm text-muted-foreground" role="status">
                  <span>
                    <LoaderCircle aria-hidden className="mx-auto mb-2 size-5 animate-spin" />
                    Uploading <span className="break-all">{item.name}</span>
                  </span>
                </div>
              ) : item.url ? (
                <Image
                  src={item.url}
                  alt={`${productName || "Product"}, photo ${index + 1}`}
                  fill
                  sizes="(min-width: 1024px) 200px, 45vw"
                  className="object-cover"
                />
              ) : null}
              {index === 0 && item.state === "ready" && (
                <span className="absolute top-2 left-2 rounded bg-background/90 px-2 py-0.5 text-xs font-medium">Cover</span>
              )}
            </div>
            {item.state === "ready" && (
              <div className="flex items-center gap-1">
                <IconButton label={`Move photo ${index + 1} earlier`} disabled={index === 0} onClick={() => move(index, -1)}>
                  <ChevronLeft aria-hidden className="size-4" />
                </IconButton>
                <IconButton
                  label={`Move photo ${index + 1} later`}
                  disabled={index === items.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ChevronRight aria-hidden className="size-4" />
                </IconButton>
                <IconButton label={`Remove photo ${index + 1}`} onClick={() => remove(item)} className="ml-auto hover:text-destructive">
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
              )}
            >
              <ImagePlus aria-hidden className="size-6" />
              <span>
                <span className="font-medium">Add photos</span>
                <span className="block">or drop them here</span>
              </span>
              <input
                id={id}
                type="file"
                accept={PHOTO_ACCEPT}
                multiple
                className="sr-only"
                aria-describedby={cn(hintId, (error || problems.length > 0) && problemId)}
                onChange={(e) => {
                  void add([...(e.target.files ?? [])]);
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
