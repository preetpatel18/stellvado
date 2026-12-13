import "dotenv/config";
import { app } from "./app.js";
import { connectDb, isDbConnected } from "./config/db.js";
import { seedDemoData } from "./seed.js";

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? "0.0.0.0";
const retryDelay = positiveNumber(process.env.MONGODB_RETRY_DELAY_MS, 5000);
let databaseConnectionPending = false;

function startDatabase() {
  if (databaseConnectionPending || isDbConnected()) {
    return;
  }
  databaseConnectionPending = true;
  void connectDb()
    .then(seedDemoData)
    .catch((error) => {
      console.error(`MongoDB unavailable. Retrying in ${retryDelay}ms.`);
      console.error(error);
      setTimeout(startDatabase, retryDelay);
    })
    .finally(() => {
      databaseConnectionPending = false;
    });
}

app.listen(port, host, () => {
  console.log(`API running on http://${host}:${port}`);
  startDatabase();
});

function positiveNumber(value: string | undefined, fallback: number) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}
