import { createApp } from "./app.js";

const isProd =
  process.argv.includes("--prod") || process.env.NODE_ENV === "production";
const port = Number(process.env.PORT || (isProd ? 3000 : 3001));
const host = process.env.HOST || "127.0.0.1";

const app = createApp({ serveStatic: isProd });

app.listen(port, host, () => {
  console.log(
    `[ClientOS ${isProd ? "prod" : "api"}] listening on http://${host}:${port}`
  );
});
