import { defineRouting } from "next-intl/routing";

// English stays unprefixed ("/my-plan") since it's the default and only
// locale in active use today; Arabic will get an explicit "/ar" prefix once
// Feature 3b turns it on. This keeps every existing English URL identical.
export const routing = defineRouting({
  locales: ["en", "ar"],
  defaultLocale: "en",
  localePrefix: "as-needed",
});
