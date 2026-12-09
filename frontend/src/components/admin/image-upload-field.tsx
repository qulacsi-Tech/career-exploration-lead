"use client";

import { useRef, useState, useTransition } from "react";
import { uploadHomeImage } from "@/lib/admin-actions";
import { mediaUrl } from "@/lib/media";

/*
  One image slot on the homepage.

  The numbers below are what the public page actually draws, not guesses: the
  hero fills the full width of the section at about 500 px tall, and the promo
  banner picture fills the right half of the banner, about 600 by 200 px. Both
  are drawn with object-fit: cover, so a picture of the wrong proportions is
  cropped rather than stretched.

  The size check runs here first so a wrong file is turned away before it is
  uploaded. The API repeats the check, because this one can be bypassed.
*/

type Slot = {
  kind: "hero" | "banner" | "location" | "college" | "exam" | "program" | "article" | "article_figure" | "article_page" | "exam_page" | "course_page" | "logo" | "site_logo" | "recruiter_logo" | "gallery" | "ranking_banner" | "award" | "faculty_photo" | "og";
  label: string;
  recommended: [number, number];
  minimum: [number, number];
  previewClass: string;
  notes: string[];
};

const MAX_MB = 4;

const SLOTS: Record<Slot["kind"], Slot> = {
  hero: {
    kind: "hero",
    label: "Background image",
    recommended: [1920, 640],
    minimum: [1600, 500],
    previewClass: "aspect-[3/1]",
    notes: [
      "The headline and search box sit in the centre, with a dark overlay so the white text stays readable. Keep the middle of the picture simple.",
      "Do not put text or logos in the picture. It would sit under the headline and be cropped on phones.",
      "On phones the left and right edges are trimmed, so keep the subject away from the sides.",
    ],
  },
  location: {
    kind: "location",
    label: "College photo",
    recommended: [1200, 1000],
    minimum: [800, 660],
    previewClass: "aspect-[6/5]",
    notes: [
      "The photo fills the left half of the card, about 640 by 540 px, with rounded corners. The institutions count sits in a chip at the bottom left, so keep that corner simple.",
      "Do not put text or logos in the picture. They would be cropped.",
      "On phones the photo becomes a wide strip at the top of the card, so keep the subject in the middle.",
    ],
  },
  college: {
    kind: "college",
    label: "College photo",
    recommended: [1200, 800],
    minimum: [800, 520],
    previewClass: "aspect-[3/2]",
    notes: [
      "The photo fills the top of the card, about 380 by 230 px. When someone points at the card it grows to fill the whole card behind the text, so keep the subject in the middle.",
      "Do not put text or logos in the picture. They would be cropped and sit under the card's own text.",
      "It is also the wide banner at the top of the college's own page, where it is cropped to the middle, so keep the subject centred.",
    ],
  },
  exam: {
    kind: "exam",
    label: "Exam photo",
    recommended: [1200, 800],
    minimum: [800, 520],
    previewClass: "aspect-[3/2]",
    notes: [
      "The photo fills the top of the card, about 380 by 230 px. When someone points at the card it grows to fill the whole card behind the text, so keep the subject in the middle.",
      "Do not put text or logos in the picture. They would be cropped and sit under the card's own text.",
    ],
  },
  logo: {
    kind: "logo",
    label: "Logo",
    recommended: [480, 480],
    minimum: [120, 120],
    previewClass: "aspect-square max-w-[160px]",
    notes: [
      "Shown in a square tile on the college page, over the banner: about 112 by 112 px on a computer (80 by 80 on a phone), with the picture itself about 100 px inside it. A square picture with some space around the mark works best.",
      "Without a logo the tile shows the college's initials.",
    ],
  },
  recruiter_logo: {
    kind: "recruiter_logo",
    label: "Company logo",
    recommended: [400, 200],
    minimum: [60, 30],
    previewClass: "aspect-[2/1] max-w-[200px]",
    notes: [
      "Shown small, in the Top Recruiters strip on the college page, about 28px tall. A wide logo on a transparent or white background (PNG) works best.",
      "Show the name beside it, or the logo alone, from the checkbox below.",
    ],
  },
  site_logo: {
    kind: "site_logo",
    label: "Site logo",
    recommended: [800, 220],
    minimum: [240, 60],
    previewClass: "aspect-[11/3] max-w-[320px]",
    notes: [
      "Shown in the header at about 72px tall and in the footer at 80px, on a white and a dark background. A wide logo with a transparent background (PNG) works best.",
      "On the dark footer a dark logo can be hard to read; use a mark that holds up on both, or keep the built-in logo.",
    ],
  },
  faculty_photo: {
    kind: "faculty_photo",
    label: "Faculty photo",
    recommended: [600, 600],
    minimum: [200, 200],
    previewClass: "aspect-square max-w-[140px] rounded-full",
    notes: [
      "A square photo, shown as a circle: about 56 px across on the Faculty list and larger on the member's card. Anything outside the circle is cropped, so keep the face in the middle with some space around it.",
      "Recommended 600 × 600 px, at least 200 × 200 px. Without a photo the member's initials are shown in the circle.",
    ],
  },
  og: {
    kind: "og",
    label: "Open Graph image",
    recommended: [1200, 630],
    minimum: [600, 315],
    previewClass: "aspect-[1200/630]",
    notes: [
      "Shown when the exam page is shared on WhatsApp, Facebook, LinkedIn or X. 1200 × 630 px (about 1.9:1) renders best.",
      "Keep any text well inside the picture: some apps crop the edges.",
    ],
  },
  award: {
    kind: "award",
    label: "Award picture",
    recommended: [800, 600],
    minimum: [300, 225],
    previewClass: "aspect-[4/3] max-w-[200px]",
    notes: [
      "A small 4:3 picture of the award: the trophy, certificate or badge. It is shown about 96 by 72 px beside the award's name, so a simple, well-lit picture reads best.",
      "It is fitted inside the box without cropping, so the whole award stays visible. Without a picture the award shows a medal icon.",
    ],
  },
  ranking_banner: {
    kind: "ranking_banner",
    label: "Rankings banner",
    recommended: [1600, 400],
    minimum: [1200, 300],
    previewClass: "aspect-[4/1]",
    notes: [
      "A wide 4:1 picture across the top of the college's Rankings page, about 1100 by 275 px. It is cropped to fit, so keep the subject in the middle.",
      "Good for an award or ranking graphic. Keep any text well inside the picture: the edges are trimmed on phones.",
    ],
  },
  gallery: {
    kind: "gallery",
    label: "Gallery photo",
    recommended: [1600, 1000],
    minimum: [800, 450],
    previewClass: "aspect-[16/10]",
    notes: ["Shown on the college's Gallery tab, the first one large. Describe what it shows in the description box: it is read aloud and used by image search."],
  },
  article: {
    kind: "article",
    label: "Article picture",
    recommended: [1600, 720],
    minimum: [800, 360],
    previewClass: "aspect-[20/9]",
    notes: [
      "A wide 20:9 picture. It tops the story's card on the News page (about 780 by 350 px) and runs across the top of the story's own page. It is cropped to fit, so keep the subject in the middle.",
      "The homepage news strip crops it a little narrower, to the middle band, so keep the subject there too.",
      "Do not put text or logos in the picture. They would be cropped.",
    ],
  },
  article_page: {
    kind: "article_page",
    label: "Story page picture",
    recommended: [1600, 720],
    minimum: [800, 360],
    previewClass: "aspect-[20/9]",
    notes: [
      "A wide 20:9 picture across the top of the story's own page, about 770 by 350 px. It is cropped to fit, so keep the subject in the middle.",
      "Only on the story's page: the News page cards and the homepage strip keep the card picture. Leave it empty to use the card picture here too.",
    ],
  },
  exam_page: {
    kind: "exam_page",
    label: "Exam page picture",
    recommended: [400, 400],
    minimum: [200, 200],
    previewClass: "aspect-square max-w-[160px]",
    notes: [
      "A square picture or logo at the top of the exam's page, beside its name, about 96 by 96 px. It is cropped to a square, so keep the subject in the middle.",
      "Only on the exam's page: the listing card keeps its own photo. Leave it empty to use the card photo here too.",
    ],
  },
  course_page: {
    kind: "course_page",
    label: "Course page picture",
    recommended: [400, 400],
    minimum: [200, 200],
    previewClass: "aspect-square max-w-[160px]",
    notes: [
      "A square picture or logo at the top of the course's page, beside its name, about 64 by 64 px. It is cropped to a square, so keep the subject in the middle.",
      "Leave it empty to show the usual graduation-cap icon.",
    ],
  },
  article_figure: {
    kind: "article_figure",
    label: "Picture",
    recommended: [1200, 800],
    minimum: [200, 200],
    previewClass: "aspect-[3/2]",
    notes: [
      "Shown inside the article at the size and shape chosen below, cropped to fit, so keep the subject in the middle.",
      "Do not put text in the picture. It would be cropped, and it is not readable on phones.",
    ],
  },
  program: {
    kind: "program",
    label: "Programme photo",
    recommended: [1200, 800],
    minimum: [800, 520],
    previewClass: "aspect-[3/2]",
    notes: [
      "The photo fills the picture side of the programme card on the homepage Recommended row, about 560 by 420 px, and is cropped to fit. Keep the subject in the middle.",
      "Do not put text or logos in the picture. They would be cropped and sit under the card's own text.",
    ],
  },
  banner: {
    kind: "banner",
    label: "Banner picture",
    recommended: [1200, 400],
    minimum: [800, 270],
    previewClass: "aspect-[3/1]",
    notes: [
      "The picture fills the right half of the banner and fades into the brand colour on its left edge. Put the subject on the right.",
      "It is hidden on phones and small tablets, where the banner shows text only.",
    ],
  },
};


const ACCEPT = "image/jpeg,image/png,image/webp";

/**
 * The college editor's pictures. For these the minimum size is advice: a smaller picture still uploads, with a
 * warning, so a college is never stuck without a photo it has. The server agrees (SOFT_MINIMUM in admin_uploads.py).
 */
export const SOFT_MINIMUM_KINDS: ReadonlySet<string> = new Set(["college", "logo", "gallery", "ranking_banner", "award", "faculty_photo", "recruiter_logo"]);

type Note = { kind: "ok" | "warn" | "error"; text: string };

function readSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    img.src = url;
  });
}

export function ImageUploadField({
  kind,
  value,
  onChange,
  fallbackNote,
}: {
  kind: Slot["kind"];
  /** The stored path, or empty for the built-in picture. */
  value: string;
  onChange: (path: string) => void;
  /** What shows on the site while this is empty. */
  fallbackNote: string;
}) {
  const slot = SLOTS[kind];
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [pending, startTransition] = useTransition();
  const [recW, recH] = slot.recommended;
  const [minW, minH] = slot.minimum;

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setNote(null);

    if (!ACCEPT.split(",").includes(file.type)) {
      setNote({ kind: "error", text: "Use a JPG, PNG or WebP image." });
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setNote({
        kind: "error",
        text: `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_MB} MB. Compress it (squoosh.app works well) and try again.`,
      });
      return;
    }

    let size: { width: number; height: number };
    try {
      size = await readSize(file);
    } catch {
      setNote({ kind: "error", text: "That file could not be read as an image." });
      return;
    }
    const soft = SOFT_MINIMUM_KINDS.has(kind);
    const small = size.width < minW || size.height < minH;
    const short = [
      size.width < minW && `Width ${size.width} px is below the recommended ${minW} px`,
      size.height < minH && `Height ${size.height} px is below the recommended ${minH} px`,
    ].filter(Boolean).join(". ");
    if (small && !soft) {
      setNote({ kind: "error", text: `${short}. It would look blurry; ${recW} × ${recH} px is ideal.` });
      return;
    }

    const ratioOff = Math.abs(size.width / size.height / (recW / recH) - 1);
    const warn =
      [
        small && `${short}, so it may look blurry. ${recW} × ${recH} px is ideal.`,
        ratioOff > 0.25 && `The shape differs from the ideal ${recW} × ${recH} px, so the picture will be cropped to fit. Check the preview after saving.`,
      ].filter(Boolean).join(" ") || null;

    const form = new FormData();
    form.append("kind", kind);
    form.append("file", file);
    startTransition(async () => {
      const result = await uploadHomeImage(form);
      if ("error" in result) {
        setNote({ kind: "error", text: result.error });
        return;
      }
      onChange(result.url);
      setNote({
        kind: warn ? "warn" : "ok",
        text: `Uploaded (${result.width} × ${result.height} px). ${warn ? warn + " " : ""}It goes live when you click Save.`,
      });
    });
  };

  const tone = {
    ok: "border-line bg-bg-alt text-ink-soft",
    warn: "border-amber-300 bg-amber-50 text-amber-900",
    error: "border-red-200 bg-red-50 text-red-700",
  };

  return (
    <div className="space-y-3 sm:col-span-2">
      <p className="text-xs font-semibold text-ink">{slot.label}</p>

      <div className="rounded-lg border border-line bg-bg-alt px-4 py-3 text-xs text-ink-soft">
        <p className="font-semibold text-ink">
          Ideal size {recW} × {recH} px · {SOFT_MINIMUM_KINDS.has(kind) ? "recommended" : ""} at least {minW} × {minH} px · JPG, PNG or WebP · up to {MAX_MB} MB
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          {slot.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div
          className={`relative w-full max-w-md overflow-hidden rounded-lg border border-line bg-bg-alt ${slot.previewClass}`}
        >
          {value ? (
            // Plain img: the file comes from the API's own origin, not the optimizer's allow-list.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(value)} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center px-4 text-center text-xs text-ink-faint">
              {fallbackNote}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            aria-label={`Choose ${slot.label.toLowerCase()}`}
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={pending}
            onClick={() => input.current?.click()}
            className="rounded-lg border border-brand px-3 py-2 text-sm font-semibold text-brand transition hover:bg-brand hover:text-white disabled:opacity-50"
          >
            {pending ? "Uploading…" : value ? "Replace image" : "Choose image"}
          </button>
          {value && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                onChange("");
                setNote({ kind: "ok", text: "Removed. The built-in picture returns when you click Save." });
              }}
              className="rounded-lg border border-line px-3 py-2 text-sm text-ink-soft hover:border-red-700 hover:text-red-700 disabled:opacity-50"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {note && (
        <p role={note.kind === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${tone[note.kind]}`}>
          {note.text}
        </p>
      )}
    </div>
  );
}
