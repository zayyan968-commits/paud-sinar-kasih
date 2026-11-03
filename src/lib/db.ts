import { getDb } from "./konten";

export { getDb };

export function isD1Available(db: any): boolean {
  return Boolean(db && typeof db.prepare === "function");
}

export function getD1(_locals?: any): any {
  const cfGlobal = (globalThis as any).__CF_ENV__;
  if (cfGlobal?.DB) return cfGlobal.DB;
  return null;
}

export async function resolveDb(_locals?: any): Promise<any> {
  const direct = getD1();
  if (direct) return direct;
  return await getDb();
}
