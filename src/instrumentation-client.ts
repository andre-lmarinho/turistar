import { z } from "zod";

// Zod probes for eval, which the CSP blocks and browsers report as a violation.
z.config({ jitless: true });

console.info(
  "%cTuristar\n%cMade by André Marinho\n\n%cThanks for looking under the hood!\n\nCode: https://github.com/andre-lmarinho/turistar\nMe: https://andremarinho.me",
  "font-size: 18px; font-weight: 700;",
  "font-size: 13px; color: color-mix(in srgb, currentColor 80%, transparent);",
  ""
);
