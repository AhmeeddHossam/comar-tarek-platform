// A "back" arrow points toward the reading-start (where you came from); a
// "forward" arrow points toward reading-end (continue/view more). Both are
// authored as LTR-physical glyphs and mirrored with `rtl:-scale-x-100` so
// they keep pointing the correct semantic direction once `dir="rtl"` flips
// the page — translated strings themselves stay arrow-free (see
// messages/{en,ar}.json) since a baked-in "←" character can't flip on its own.
export default function DirectionalArrow({ direction }: { direction: "back" | "forward" }) {
  return (
    <span aria-hidden className="inline-block rtl:-scale-x-100">
      {direction === "back" ? "←" : "→"}
    </span>
  );
}
