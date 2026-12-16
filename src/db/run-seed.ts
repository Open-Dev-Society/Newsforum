import { getDb } from "./index";

const { db } = getDb();
console.log("Dear Localhost database ready.", Boolean(db));
