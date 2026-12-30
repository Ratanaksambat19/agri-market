import { watchBack } from "@agri/ui";
import { watchInstall } from "@/lib/install";

// Next.js runs this file before React starts. That matters here, see watchBack and watchInstall.
watchBack();
watchInstall();
