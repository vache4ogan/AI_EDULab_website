import { readFile, readdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import vm from "node:vm";
import { GoogleAuth } from "google-auth-library";

const apply = process.argv.includes("--apply");
const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
const client = await auth.getClient();
const context = vm.createContext({
  console,
  PropertiesService: { getScriptProperties: () => ({
    getProperty: (name) => process.env[name] || null, setProperty() {},
  }) },
  Utilities: { getUuid: randomUUID, DigestAlgorithm: { SHA_256: "sha256" }, Charset: { UTF_8: "utf8" },
    computeDigest: (algorithm, input) => [...createHash(algorithm).update(input).digest()] },
});
for (const name of (await readdir(new URL("../src", import.meta.url))).filter((file) => file.endsWith(".js"))) {
  vm.runInContext(await readFile(new URL("../src/" + name, import.meta.url), "utf8"), context);
}
const books = vm.runInContext("Object.entries(BOOKS_).map(([name, value]) => [name, PropertiesService.getScriptProperties().getProperty(name) || value])", context);
const snapshots = new Map(await Promise.all(books.map(async ([, book]) => {
  const { data } = await client.request({
    url: "https://sheets.googleapis.com/v4/spreadsheets/" + book,
    params: { includeGridData: true },
  });
  return [book, data];
})));
context.readSpreadsheet_ = (book, options) => {
  const spreadsheet = snapshots.get(book);
  if (!options.ranges) return spreadsheet;
  const title = options.ranges[0].slice(1, -1).replaceAll("''", "'");
  return { sheets: spreadsheet.sheets.filter((sheet) => sheet.properties.title === title) };
};
const updates = [];
context.updateSpreadsheet_ = (book, requests) => { if (requests.length) updates.push({ book, requests }); };
const result = context.portalRequest("GET", "/api/students/catalog", null);
if (result.status !== 200) throw new Error("Catalog returned HTTP " + result.status);
console.log({ tasks: result.body.tasks.total, topics: result.body.topics.total });
console.log(vm.runInContext(`Object.keys(TABLES_).map(name => {
  const table = readTable_(name, name === 'directions' || name === 'tasks');
  return { name, title: table.title, rows: table.rows.length - 1,
    jsonRows: table.rows.slice(1).filter((_, index) => value_(table, index + 1, H_.record) || value_(table, index + 1, H_.claimRecord)).length };
})`, context));
console.log({ directions: context.migrateDirections_(), apply });
vm.runInContext("['tasks','claims','papers','graduates','directions'].forEach(name => { const table = readTable_(name, true); if (!table.missing) writeRows_(table, []); })", context);
if (apply && updates.length) {
  const backup = await mkdtemp(join(tmpdir(), "lab-web-sheets-backup-"));
  for (const [book, data] of snapshots) {
    await writeFile(join(backup, book + ".json"), JSON.stringify(data), { mode: 0o600 });
  }
  console.log({ backup });
  for (const { book, requests } of updates) {
    await client.request({ url: "https://sheets.googleapis.com/v4/spreadsheets/" + book + ":batchUpdate",
      method: "POST", data: { requests } });
  }
  console.log({ appliedBatches: updates.length });
}
