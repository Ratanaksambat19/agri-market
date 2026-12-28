import { networkInterfaces } from "node:os";
import { serve } from "@hono/node-server";
import { app } from "./app";

const port = Number(process.env.PORT ?? 4000);

// With no hostname it listens on every network, so a phone can reach it too.
serve({ fetch: app.fetch, port }, () => {
  const addresses = Object.values(networkInterfaces()).flat();
  const network = addresses.find((address) => address?.family === "IPv4" && !address.internal)?.address;
  console.log(`Mock API: http://localhost:${port}${network ? ` and http://${network}:${port}` : ""}`);
});
