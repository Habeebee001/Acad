import { loadEnvConfig } from "@next/env";
import { migrate, database } from "../src/lib/db";
loadEnvConfig(process.cwd());
migrate().then(() => console.log("Acad Turso/libSQL migrations applied")).catch(error => { console.error(error); process.exitCode = 1; }).finally(() => database().close());
