import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

function fixture() {
  const sources = new URL("./src/", import.meta.url);
  const books = new Map();
  let locked = false;
  const context = vm.createContext({
    console,
    Utilities: {
      getUuid: randomUUID,
      computeDigest: (_, value) => [...createHash("sha256").update(value).digest()],
      DigestAlgorithm: { SHA_256: "SHA-256" },
      Charset: { UTF_8: "UTF-8" },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (key) => key }) },
    LockService: { getScriptLock: () => ({
      tryLock: () => { assert.equal(locked, false); return (locked = true); },
      releaseLock: () => { locked = false; },
    }) },
  });
  const sheets = {
    get(book, { ranges }) {
      const tables = books.get(book);
      if (!ranges) return { sheets: [...tables.values()].map(({ properties }) => ({ properties })) };
      const tablesForRange = [...tables.values()].filter(({ properties }) => ranges.includes("'" + properties.title + "'"));
      assert.equal(tablesForRange.length, 1);
      return { sheets: tablesForRange.map(({ properties, rows }) => ({
        properties, data: [{ rowData: rows.map((row) => ({
          values: row.map((value) => ({ formattedValue: String(value ?? "") })),
        })) }],
      })) };
    },
    batchUpdate({ requests }, book) {
      assert.equal(locked, true);
      const tables = books.get(book);
      for (const request of requests) {
        if (request.addSheet) {
          const { properties } = request.addSheet;
          assert.ok(!tables.has(properties.sheetId));
          tables.set(properties.sheetId, { properties, rows: [] });
        }
        if (request.appendDimension) {
          const { sheetId, dimension, length } = request.appendDimension;
          const key = dimension === "ROWS" ? "rowCount" : "columnCount";
          tables.get(sheetId).properties.gridProperties[key] += length;
        }
        if (request.updateCells) {
          const { start, rows: updates } = request.updateCells;
          const { properties, rows } = tables.get(start.sheetId);
          for (const [i, update] of updates.entries()) {
            const row = start.rowIndex + i;
            assert.ok(row < properties.gridProperties.rowCount);
            rows[row] ||= [];
            for (const [j, { userEnteredValue }] of update.values.entries()) {
              const column = start.columnIndex + j;
              assert.ok(column < properties.gridProperties.columnCount);
              assert.ok(!Object.hasOwn(userEnteredValue, "formulaValue"));
              rows[row][column] = userEnteredValue.stringValue ?? userEnteredValue.boolValue;
            }
          }
        }
      }
    },
  };
  const scripts = readdirSync(sources).filter((name) => name.endsWith(".js"));
  for (const name of scripts) vm.runInContext(readFileSync(new URL(name, sources), "utf8"), context, { filename: name });
  context.readSpreadsheet_ = sheets.get;
  context.updateSpreadsheet_ = (book, requests) => sheets.batchUpdate({ requests }, book);
  const tables = vm.runInContext("TABLES_", context);

  for (const [kind, [book, sheetId, title, headers]] of Object.entries(tables)) {
    if (!books.has(book)) books.set(book, new Map());
    if (kind === "tasks" || kind === "directions") continue;
    books.get(book).set(sheetId, {
      properties: { sheetId, title, gridProperties: { columnCount: headers.length, rowCount: 2 } },
      rows: [[...headers]],
    });
  }
  const sheet = (kind) => {
    const [book, sheetId] = tables[kind];
    return books.get(book).get(sheetId);
  };
  sheet("legacy").rows.push(["existing", "Модель", "Проверка модели", false]);
  sheet("topics").rows.push(["topic-id", "Тема диссертации", "ИИ", "Иванов И. И.", false]);
  return { request: context.portalRequest, sheet };
}

test("catalog keeps legacy IDs, handles repeat claims, and hides private data", () => {
  const { request, sheet } = fixture();
  const catalog = () => request("GET", "/api/students/catalog").body;
  const { id } = catalog().tasks.free[0];
  const expectedId = createHash("sha256").update("1595717852\0existing").digest("hex").slice(0, 32);
  assert.equal(id, "sheet-" + expectedId);
  const endpoint = "/api/students/tasks/" + id + "/claim";
  const claim = { studentFullName: "Тестовый Студент", studentTelegram: "@test_handle", studyYear: "2" };
  assert.equal(request("POST", endpoint, { ...claim, studyYear: "5" }).status, 400);
  assert.equal(request("POST", endpoint, claim).status, 201);
  assert.equal(request("POST", endpoint, { ...claim, comment: "Уточнение", studentTelegram: "https://t.me/test_handle" }).status, 201);
  assert.equal(request("POST", endpoint, { ...claim, studentTelegram: "@another" }).status, 409);
  assert.equal(sheet("claims").rows.length, 2);
  assert.equal(catalog().tasks.taken[0].canResubmit, true);
  assert.ok(!JSON.stringify(catalog()).includes("test_handle"));
  const topic = catalog().topics.free[0];
  assert.equal(request("POST", "/api/students/topics/" + topic.id + "/claim", claim).status, 201);
  assert.equal(sheet("claims").rows.length, 3);
});

test("faculty forms use the expected sheets, including batch graduate rows", () => {
  const { request, sheet } = fixture();
  const submit = (kind, body) => request("POST", "/api/faculty/" + kind, body).status;
  assert.equal(submit("papers", { title: "=2+2", authors: "Автор" }), 201);
  assert.equal(sheet("papers").rows[1][0], "=2+2");
  assert.equal(submit("graduates", { items: [{ fullName: "Студент" }, { thesisTopic: "Диссертация" }] }), 201);
  assert.equal(sheet("graduates").rows.length, 3);
  assert.equal(submit("directions", { facultyName: "Преподаватель", directionName: "Исследования" }), 201);
  assert.equal(sheet("directions").rows.length, 2);

  const task = { title: "Задача преподавателя", description: "Описание задачи", expectedResult: "Результат" };
  assert.equal(submit("tasks", task), 201);
  assert.equal(submit("tasks", { ...task, expectedResult: "Новый результат" }), 201);
  assert.equal(sheet("tasks").rows.length, 2);
  const catalog = request("GET", "/api/students/tasks").body;
  assert.ok(catalog.free.some((item) => item.title === task.title && item.expectedResult === "Новый результат"));
  assert.equal(request("GET", "/api/faculty/workspace").status, 404);
});
