import { getDb } from "./index";

const { db } = getDb();
console.log("Open Forum database ready.", Boolean(db));
