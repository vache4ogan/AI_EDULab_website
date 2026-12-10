const BOOKS_ = {
  GOOGLE_SHEETS_SPREADSHEET_ID: "19_DiAixeYfAsoc5nRAJp8AQODbQy1SSuXlZQ6gWjUzY",
  GOOGLE_SHEETS_TASKS_ID: "1eTFe53NC-STgInqcwla7KP_yRLW5aRmY0efvXzHilyM",
  GOOGLE_SHEETS_TOPICS_ID: "1z99gQRmqWbrplrdJ-o7tymrwuLSFt25aDmLGDzwGZnA",
};

const HEADERS_ = {
  id: "ID",
  portalId: "ID портала",
  record: "Данные записи портала",
  taskTitle: "Продукт/Агент",
  taskDescription: "Красткое описание",
  audience: "ЦА",
  open: "Открытый беклог",
  taken: "Взяли в разработку",
  topicTitle: "Тема",
  direction: "Направление исследований",
  topicSupervisors: "Потенциальные научные руководители",
  paperTitle: "Название статьи",
  thesisTitle: "Название (если уже сформировано)",
  taskChoice: "Выбранная задача (из беклога)",
  topicChoice: "Выбранная тема (из беклога)",
  taskChoiceId: "ID выбранной задачи",
  topicChoiceId: "ID выбранной темы",
  claimRecord: "Данные заявки портала",
  supervisor: "Научный руководитель",
  createdAt: "Дата создания",
  updatedAt: "Дата обновления",
  description: "Описание",
  expectedResult: "Ожидаемый результат",
};
const H_ = HEADERS_;
const RESEARCH_BOOK_ = "GOOGLE_SHEETS_SPREADSHEET_ID";
const TASKS_BOOK_ = "GOOGLE_SHEETS_TASKS_ID";
const TOPICS_BOOK_ = "GOOGLE_SHEETS_TOPICS_ID";

const TABLES_ = {
  legacy: [TASKS_BOOK_, 1595717852, "DEV MVP", [H_.id, H_.taskTitle, H_.taskDescription, H_.taken]],
  tasks: [TASKS_BOOK_, 1849376153, "Задачи с лендинга",
    [H_.id, H_.taskTitle, H_.audience, H_.open, H_.taken, H_.taskDescription,
      "Сложность", "Переиспользование", "Статус портфеля", "Контур", H_.supervisor,
      "Контакт руководителя", H_.direction]],
  topics: [TOPICS_BOOK_, 1940256413, "Направления тем преподавателей",
    [H_.id, H_.topicTitle, H_.direction, H_.topicSupervisors, H_.taken]],
  claims: [RESEARCH_BOOK_, 1604856510, "Направления исследований",
    ["ФИО", "Контакт (ТГ)", "Тип программы", "Программа обучения", "Курс", H_.taskChoice, H_.topicChoice]],
  papers: [RESEARCH_BOOK_, 0, "Статьи", [H_.paperTitle, "Название журнала",
    "Научный руководитель / Преподаватель", "Научный руководитель / Преподаватель, контакт ТГ"]],
  graduates: [RESEARCH_BOOK_, 1557126841, "Магистранты, Аспиранты",
    ["Программа", "ФИО", "Контакт ТГ", H_.direction, H_.supervisor, H_.thesisTitle]],
  directions: [RESEARCH_BOOK_, 1142160048, "Направления преподавателей",
    [H_.portalId, "ФИО", "Должность", H_.direction, "Ключевые слова", "Описание",
      "Связанные проекты", "Контакт", H_.createdAt, H_.updatedAt]],
};

function readTable_(name, allowMissing) {
  const [bookProperty, sheetId, title, headers] = TABLES_[name];
  const book = PropertiesService.getScriptProperties().getProperty(bookProperty) || BOOKS_[bookProperty];
  if (allowMissing) {
    const metadata = readSpreadsheet_(book, { fields: "sheets(properties(sheetId,title))" });
    const match = metadata.sheets.find(({ properties }) =>
      properties.title === title || (properties.sheetId || 0) === sheetId);
    if (!match) {
      return {
        book, sheetId, title, rows: [headers], columns: new Map(headers.map((header, i) => [header, i])),
        usedWidth: headers.length, width: headers.length, height: 1000, missing: true,
      };
    }
  }

  const sheet = readSpreadsheet_(book, {
    ranges: ["'" + title.replace(/'/g, "''") + "'"],
    fields: "sheets(properties(sheetId,gridProperties(columnCount,rowCount)),data(rowData(values(formattedValue,userEnteredValue(formulaValue)))))",
  }).sheets[0];
  if ((sheet.properties.sheetId || 0) !== sheetId) throw new Error("Не совпадает gid листа " + title);

  let usedWidth = 0;
  let lastRow = 0;
  const rows = (sheet.data?.[0]?.rowData || []).map((row, i) =>
    (row.values || []).map((cell, j) => {
      const value = cell.formattedValue || "";
      if (value !== "" || cell.userEnteredValue?.formulaValue) {
        usedWidth = Math.max(usedWidth, j + 1);
        lastRow = i + 1;
      }
      return value.trim();
    }),
  ).slice(0, lastRow);

  const columns = new Map();
  (rows[0] || []).forEach((header, i) => {
    if (!header) return;
    if (columns.has(header)) throw new Error("Повторяется заголовок " + header);
    columns.set(header, i);
  });
  const required = name === "tasks"
    ? [H_.id, H_.taskTitle, H_.taskDescription, H_.audience, H_.open, H_.taken]
    : name === "directions" ? [H_.direction, "ФИО"] : headers;
  for (const header of required) {
    if (!columns.has(header)) throw new Error("Отсутствует колонка " + header + " на листе " + title);
  }

  const { columnCount: width, rowCount: height } = sheet.properties.gridProperties;
  return { book, sheetId, title, rows, columns, width, height, usedWidth };
}

function value_(table, row, header) {
  return table.rows[row]?.[table.columns.get(header)] || "";
}

function record_(table, row, header = H_.record) {
  const raw = value_(table, row, header);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function updateCells_(sheetId, rowIndex, columnIndex, values) {
  return {
    updateCells: {
      start: { sheetId, rowIndex, columnIndex },
      rows: [{ values: values.map((value) => ({
        userEnteredValue: typeof value === "boolean" ? { boolValue: value } : { stringValue: value },
      })) }],
      fields: "userEnteredValue",
    },
  };
}

function writeRows_(table, changes) {
  const { sheetId, height, width } = table;
  const requests = [];
  if (table.missing) {
    requests.push({ addSheet: { properties: {
      sheetId, title: table.title, gridProperties: { rowCount: height, columnCount: width, frozenRowCount: 1 },
    } } });
    requests.push(updateCells_(sheetId, 0, 0, table.rows[0]));
  }

  const columns = new Map(table.columns);
  let nextColumn = table.usedWidth;
  let lastRow = 0;
  const updates = [];
  for (const { row, values, checkboxes = [] } of changes) {
    lastRow = Math.max(lastRow, row + 1);
    for (const [header, value] of Object.entries(values)) {
      if (!columns.has(header)) {
        const column = nextColumn++;
        columns.set(header, column);
        updates.push(updateCells_(sheetId, 0, column, [header]));
      }
      const column = columns.get(header);
      updates.push(updateCells_(sheetId, row, column, [value]));
      if (checkboxes.includes(header)) {
        updates.push({ setDataValidation: {
          range: { sheetId, startRowIndex: row, endRowIndex: row + 1, startColumnIndex: column, endColumnIndex: column + 1 },
          rule: { condition: { type: "BOOLEAN" }, strict: true, showCustomUi: true },
        } });
      }
    }
  }

  const hidden = new Set(changes.flatMap((change) => change.hidden || []));
  for (const header of [H_.record, H_.claimRecord]) {
    if (columns.has(header)) hidden.add(header);
  }
  for (const header of hidden) {
    if (!columns.has(header)) continue;
    const column = columns.get(header);
    updates.push({ updateDimensionProperties: {
      range: { sheetId, dimension: "COLUMNS", startIndex: column, endIndex: column + 1 },
      properties: { hiddenByUser: true }, fields: "hiddenByUser",
    } });
  }

  if (nextColumn > width) requests.push({ appendDimension: { sheetId, dimension: "COLUMNS", length: nextColumn - width } });
  if (lastRow > height) requests.push({ appendDimension: { sheetId, dimension: "ROWS", length: lastRow - height } });
  updateSpreadsheet_(table.book, requests.concat(updates));
  if (changes.length) PropertiesService.getScriptProperties().setProperty("CATALOG_REVISION", Utilities.getUuid());
}
