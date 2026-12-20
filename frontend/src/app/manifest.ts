import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LeadFlow AI — Business Lead Management",
    short_name: "LeadFlow AI",
    description:
      "AI-powered B2B lead management, follow-up reminders, and email automation platform.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f172a",
  };
}
