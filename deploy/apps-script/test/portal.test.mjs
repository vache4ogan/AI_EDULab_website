import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import vm from "node:vm";
import test from "node:test";
import { transformSync } from "esbuild";

function portal() {
  const sheets = new Map();
  const requests = [];
  const properties = new Map();
  const context = vm.createContext({
    console, PropertiesService: { getScriptProperties: () => ({
      getProperty: (name) => properties.get(name) || null,
      setProperty: (name, value) => properties.set(name, value),
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: {
      getUuid: randomUUID, DigestAlgorithm: { SHA_256: "sha256" }, Charset: { UTF_8: "utf8" },
      computeDigest: (algorithm, input) => [...createHash(algorithm).update(input).digest()],
    },
  });
  for (const file of readdirSync(new URL("../src", import.meta.url)).filter((name) => name.endsWith(".js"))) {
    vm.runInContext(readFileSync(new URL("../src/" + file, import.meta.url), "utf8"), context);
  }
  const tables = vm.runInContext("TABLES_", context);
  for (const [name, [, sheetId, title, headers]] of Object.entries(tables)) {
    sheets.set(name, { sheetId, title, rows: [Array.from(headers)], width: headers.length, height: 1000 });
  }
  context.readSpreadsheet_ = (book, options) => {
    const list = [...sheets.values()];
    if (!options.ranges) return { sheets: list.map((sheet) => ({ properties: sheet })) };
    const title = options.ranges[0].slice(1, -1).replaceAll("''", "'");
    const sheet = list.find((candidate) => candidate.title === title);
    return { sheets: [{
      properties: { sheetId: sheet.sheetId, gridProperties: { columnCount: sheet.width, rowCount: sheet.height } },
      data: [{ rowData: sheet.rows.map((row) => ({ values: row.map((value) => ({ formattedValue: String(value) })) })) }],
    }] };
  };
  context.updateSpreadsheet_ = (book, updates) => {
    requests.push(...updates);
    for (const update of updates) {
      if (!update.updateCells) continue;
      const { start, rows } = update.updateCells;
      const sheet = [...sheets.values()].find((candidate) => candidate.sheetId === start.sheetId);
      const row = sheet.rows[start.rowIndex] ||= [];
      rows[0].values.forEach((value, index) => {
        row[start.columnIndex + index] = value.userEnteredValue.stringValue ?? value.userEnteredValue.boolValue;
      });
      sheet.width = Math.max(sheet.width, row.length);
    }
  };
  const cell = (name, row, header) => {
    const sheet = sheets.get(name);
    return sheet.rows[row]?.[sheet.rows[0].indexOf(header)];
  };
  const call = (method, path, body) => JSON.parse(JSON.stringify(context.portalRequest(method, path, body)));
  return { context, sheets, requests, cell, call };
}

const direction = {
  facultyName: "Иван Иванов", directionName: "Обучение языковых моделей",
  facultyRole: "Доцент", description: "Исследование моделей", keywords: "LLM",
  contact: "@supervisor", relatedProjects: "Образование",
};
const student = { studentFullName: "Пётр Петров", studentEmail: "p@example.org", comment: "Хочу участвовать" };

test("new and existing faculty directions appear in the research catalog and can be claimed", () => {
  const { call, sheets, cell } = portal();
  assert.equal(call("POST", "/api/faculty/directions", direction).status, 201);
  const topic = call("GET", "/api/students/catalog").body.topics.free[0];
  assert.equal(topic.title, direction.directionName);
  assert.equal(topic.description, direction.description);
  assert.equal(topic.potentialSupervisors, direction.facultyName);
  assert.equal(call("POST", "/api/students/topics/" + topic.id + "/claim", student).status, 201);
  assert.equal(call("GET", "/api/students/topics").body.taken[0].id, topic.id);
  assert.equal(cell("claims", 1, "Email"), student.studentEmail);
  assert.equal(cell("claims", 1, "Комментарий"), student.comment);
  assert.equal(call("POST", "/api/students/topics/" + topic.id + "/claim", { ...student, comment: "Обновлено" }).status, 201);
  assert.equal(sheets.get("claims").rows.length, 2);
  assert.equal(call("POST", "/api/students/topics/" + topic.id + "/claim", { ...student, studentEmail: "other@example.org" }).status, 409);
  assert.equal(call("POST", "/api/faculty/directions", { ...direction, description: "Новое описание" }).status, 201);
  assert.equal(sheets.get("directions").rows.length, 2);
  assert.equal(call("GET", "/api/students/topics").body.taken[0].id, topic.id);
  assert.equal(cell("directions", 1, "Описание"), "Новое описание");
  assert.equal(cell("directions", 1, "Данные записи портала"), undefined);
});

test("legacy direction migration preserves manual edits and stable IDs, and is repeatable", () => {
  const { context, sheets, cell, call } = portal();
  const sheet = sheets.get("directions");
  sheet.rows[0].push("Данные записи портала");
  const record = { ...direction, id: "DIR-existing", createdAt: "2026-01-01", updatedAt: "2026-02-01" };
  sheet.rows.push([record.id, direction.facultyName, direction.facultyRole, direction.directionName,
    direction.keywords, "Правка в таблице", direction.relatedProjects, direction.contact, "", "", JSON.stringify(record)]);
  const before = call("GET", "/api/students/topics").body.free[0];
  assert.equal(before.id, record.id);
  assert.equal(context.migrateDirections_().migrated, 1);
  assert.equal(context.migrateDirections_().migrated, 0);
  assert.equal(cell("directions", 1, "Описание"), "Правка в таблице");
  assert.equal(cell("directions", 1, "Дата создания"), record.createdAt);
  assert.equal(cell("directions", 1, "Данные записи портала"), "");
  assert.equal(call("GET", "/api/students/topics").body.free[0].id, before.id);
});

test("faculty tasks preserve all fields without JSON and update instead of duplicating", () => {
  const { call, cell, sheets } = portal();
  const task = { title: "Создать тренажёр", description: "Описание задачи для студентов",
    expectedResult: "Рабочий тренажёр", additionalInfo: "Материалы", timeline: "Месяц",
    supervisorName: "Иван Иванов", status: "free" };
  assert.equal(call("POST", "/api/faculty/tasks", task).status, 201);
  const item = call("GET", "/api/students/tasks").body.free[0];
  assert.equal(item.expectedResult, task.expectedResult);
  assert.equal(item.additionalInfo, task.additionalInfo);
  assert.equal(item.timeline, task.timeline);
  assert.equal(item.supervisorName, task.supervisorName);
  assert.equal(call("POST", "/api/faculty/tasks", { ...task, description: "Обновлённое описание задачи" }).status, 201);
  assert.equal(sheets.get("tasks").rows.length, 2);
  assert.equal(call("GET", "/api/students/tasks").body.free[0].id, item.id);
  assert.equal(cell("tasks", 1, "Данные записи портала"), undefined);
});

test("paper and graduate forms write notes and extra fields to readable columns", () => {
  const { call, cell } = portal();
  assert.equal(call("POST", "/api/faculty/papers", { title: "Научная статья", authors: "Иванов",
    notes: "Примечание", paymentRequired: true, paymentAmount: "1000" }).status, 201);
  assert.equal(cell("papers", 1, "Примечания"), "Примечание");
  assert.equal(cell("papers", 1, "Если оплата требуется, сколько"), "1000");
  assert.equal(call("POST", "/api/faculty/graduates", { items: [{ fullName: "Пётр Петров",
    specialtyCode: "1.2.3", expectedDefense: "Июнь", notes: "Примечание" }] }).status, 201);
  assert.equal(cell("graduates", 1, "Код научной специальности"), "1.2.3");
  assert.equal(cell("graduates", 1, "Планируемая защита"), "Июнь");
  assert.equal(cell("graduates", 1, "Примечания"), "Примечание");
});

test("invalid directions do not write rows", () => {
  const { call, sheets } = portal();
  assert.equal(call("POST", "/api/faculty/directions", { ...direction, facultyName: "" }).status, 400);
  assert.equal(sheets.get("directions").rows.length, 1);
});

test("successful writes change the catalog revision, rejected forms do not", () => {
  const { call } = portal();
  const revision = () => call("GET", "/api/students/catalog/revision").body.revision;
  const before = revision();
  call("POST", "/api/faculty/directions", { ...direction, facultyName: "" });
  assert.equal(revision(), before);
  call("POST", "/api/faculty/directions", direction);
  assert.notEqual(revision(), before);
  assert.equal(call("GET", "/api/students/catalog").body.revision, revision());
});

test("browser bridge shares requests, skips unchanged Sheets, and reloads after writes and manual edits", async () => {
  let revision = "first";
  let now = 100000;
  const paths = [];
  const module = { exports: {} };
  const context = vm.createContext({ module, exports: module.exports, Date: { now: () => now },
    google: { script: { run: { withSuccessHandler: (success) => ({
      withFailureHandler: () => ({ portalRequest: (method, path) => {
        paths.push(path);
        const body = path.endsWith("/revision") ? { revision }
          : { revision, tasks: { total: 3 }, topics: { total: revision === "first" ? 1 : 2 } };
        queueMicrotask(() => success({ status: 200, body }));
      } }),
    }) } } },
  });
  const source = readFileSync(new URL("../client/bridge.ts", import.meta.url), "utf8");
  vm.runInContext(transformSync(source, { loader: "ts", format: "cjs" }).code, context);
  const fetchCatalog = () => Promise.all([
    module.exports.portalFetch("/api/students/tasks"), module.exports.portalFetch("/api/students/topics"),
  ]);
  await fetchCatalog();
  assert.deepEqual(paths, ["/api/students/catalog"]);
  await fetchCatalog();
  assert.deepEqual(paths, ["/api/students/catalog", "/api/students/catalog/revision"]);
  revision = "second";
  const [, topics] = await fetchCatalog();
  assert.equal((await topics.json()).total, 2);
  assert.equal(paths.filter((path) => path === "/api/students/catalog").length, 2);
  now += 60001;
  await fetchCatalog();
  assert.equal(paths.filter((path) => path === "/api/students/catalog").length, 3);
});
