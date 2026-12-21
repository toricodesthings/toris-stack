import { createApp } from "./app.ts";
import { openDb } from "./db.ts";

const port = Number(process.env.PORT ?? 4310);
createApp(openDb()).listen(port, () => console.log(`Roomly on http://localhost:${port}`));
