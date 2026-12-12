import { MongoClient, ObjectId } from "mongodb";
let db;
export async function connectDb() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  db = client.db("teardown");
  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  await db.collection("linkedin_connections").createIndex({ userId: 1 }, { unique: true });
  await db.collection("linkedin_oauth_states").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  return db;
}
export const getDb = () => db;
export const oid = (id) => { if (!/^[a-f\d]{24}$/i.test(String(id))) throw Object.assign(new Error("Invalid id"), { status: 400 }); return new ObjectId(String(id)); };
export const plain = (d) => JSON.parse(JSON.stringify(d));
