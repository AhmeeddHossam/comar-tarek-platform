import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

// Locale-aware drop-ins for next/link and next/navigation — every internal
// Link/usePathname/useRouter in the app should import from here instead, so
// navigation keeps working correctly once /ar routes exist.
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
