type Size = "sm" | "md" | "lg";

const sizes: Record<Size, string> = {
  sm: "h-9 w-9 text-xs",
  md: "h-12 w-12 text-sm",
  lg: "h-24 w-24 text-2xl",
};

// Default avatar until the user uploads a real photo — just the first
// letter of their name (not first+last initials), per design direction.
function initialsOf(name?: string | null) {
  const first = (name || "").trim().charAt(0);
  return first ? first.toUpperCase() : "?";
}

export default function Avatar({
  name,
  avatarUrl,
  size = "md",
  className = "",
}: {
  name?: string | null;
  avatarUrl?: string | null;
  size?: Size;
  className?: string;
}) {
  const base = `flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-accent-gold/40 via-accent-gold/15 to-accent-gold/5 font-heading font-semibold text-accent-gold ring-1 ring-accent-gold/40 shadow-sm shadow-accent-gold/10 ${sizes[size]} ${className}`;

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={avatarUrl} alt={name || "Avatar"} className={`${base} object-cover`} />
    );
  }

  return <div className={base}>{initialsOf(name)}</div>;
}
