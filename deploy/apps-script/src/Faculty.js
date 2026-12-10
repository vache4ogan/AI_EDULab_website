function researchRecord_(category, item, fields = {}) {
  const now = new Date().toISOString();
  return {
    id: recordId_("RES"),
    labId: "lab-ai-edu", labName: "Лаборатория Университета Иннополис",
    category, title: item.title, supervisorName: item.supervisorName,
    targetAudience: "both", status: "planned",
    isPublic: false, isOpenForStudents: false, requiredSkills: [],
    createdAt: now, updatedAt: now, ...fields,
  };
}

function savePaper_(body) {
  const item = formFields_(body, {
    title: [3, 240, "Название статьи"], authors: [2, 240, "Авторы"], journal: [0, 200, "Журнал"],
    submissionStatus: [0, 30, "Статус подачи"], submissionDate: [0, 60, "Дата подачи"],
    publicationDate: [0, 60, "Дата публикации"], authorTelegram: [0, 100, "Telegram автора"],
    supervisorName: [0, 160, "Научный руководитель"], supervisorTelegram: [0, 100, "Telegram руководителя"],
    paymentAmount: [0, 100, "Сумма оплаты"], notes: [0, 2000, "Примечания"],
  });
  const status = item.submissionStatus || "planned";
  if (!["planned", "drafting", "submitted", "under_review", "accepted", "published"].includes(status)) {
    throw new PortalError_(400, "Некорректный статус подачи статьи.");
  }
  if (body.paymentRequired != null && typeof body.paymentRequired !== "boolean") {
    throw new PortalError_(400, "Укажите, требуется ли оплата.");
  }
  const paymentRequired = Boolean(body.paymentRequired);
  const paymentAmount = paymentRequired ? item.paymentAmount : "";
  const fee = paymentRequired ? "Да" : "Нет";
  const record = researchRecord_("paper", item, {
    supervisorContact: item.supervisorTelegram,
    customFields: {
      paperStatus: status, paperSubmitted: item.submissionDate, paperPublication: item.publicationDate,
      paperAuthors: item.authors, targetVenue: item.journal, paperAuthorContact: item.authorTelegram,
      paperFee: fee, paperFeeAmount: paymentAmount, paperNotes: item.notes,
    },
  });
  const table = readTable_("papers");
  writeRows_(table, [{ row: table.rows.length, values: {
    [H_.paperTitle]: item.title,
    "Автор (ы)": item.authors,
    "Название журнала": item.journal,
    "Автор, контакт ТГ": item.authorTelegram,
    "Статус подачи": status,
    "Дата подачи": item.submissionDate,
    "Дата публикации, если известна или ориентировочно": item.publicationDate,
    "Научный руководитель / Преподаватель": item.supervisorName,
    "Научный руководитель / Преподаватель, контакт ТГ": item.supervisorTelegram,
    "Требуется ли оплата": fee,
    "Если оплата требуется, сколько": paymentAmount,
    "Примечания": item.notes,
    [H_.portalId]: record.id, [H_.createdAt]: record.createdAt,
    [H_.updatedAt]: record.updatedAt,
  }, hidden: [H_.portalId] }]);
  return { ok: true };
}

function graduateFields_(body) {
  const item = formFields_(body, {
    fullName: [0, 160, "ФИО"], degreeLevel: [0, 12, "Уровень обучения"], studyProgram: [0, 200, "Программа"],
    thesisTopic: [0, 300, "Тема"], supervisorName: [0, 160, "Научный руководитель"],
    researchDirection: [0, 160, "Направление"], specialtyCode: [0, 60, "Код специальности"],
    expectedDefense: [0, 80, "Дата защиты"], contact: [0, 160, "Контакт"], notes: [0, 2000, "Примечания"],
  });
  if (!item.fullName && !item.thesisTopic) throw new PortalError_(400, "Укажите ФИО или тему работы.");
  item.degreeLevel = item.degreeLevel || "master";
  if (!["master", "phd"].includes(item.degreeLevel)) throw new PortalError_(400, "Некорректный уровень обучения.");
  return item;
}

function saveGraduates_(body) {
  const raw = Array.isArray(body?.items) && body.items.length ? body.items : [body];
  if (raw.length > 50) throw new PortalError_(400, "За один запрос можно добавить не более 50 записей.");
  const items = raw.map(graduateFields_);
  const table = readTable_("graduates");
  writeRows_(table, items.map((item, index) => {
    const record = researchRecord_("thesis", { ...item, title: item.thesisTopic }, {
      researchDirection: item.researchDirection,
      customFields: {
        degreeLevel: item.degreeLevel, graduateName: item.fullName, graduateTelegram: item.contact,
        graduateSpecialty: item.specialtyCode, graduateDefense: item.expectedDefense, graduateNotes: item.notes,
      },
    });
    return { row: table.rows.length + index, values: {
      "Программа": item.studyProgram || EDUCATION_LABELS_[item.degreeLevel],
      "ФИО": item.fullName,
      "Контакт ТГ": item.contact,
      [H_.supervisor]: item.supervisorName,
      [H_.direction]: item.researchDirection,
      [H_.thesisTitle]: item.thesisTopic,
      "Уровень обучения": EDUCATION_LABELS_[item.degreeLevel],
      "Код научной специальности": item.specialtyCode,
      "Планируемая защита": item.expectedDefense, "Примечания": item.notes,
      [H_.portalId]: record.id, [H_.createdAt]: record.createdAt,
      [H_.updatedAt]: record.updatedAt,
    }, hidden: [H_.portalId] };
  }));
  return { ok: true };
}

function saveDirection_(body) {
  const item = formFields_(body, {
    facultyName: [2, 160, "ФИО преподавателя"], facultyRole: [0, 160, "Должность"],
    directionName: [2, 200, "Направление"], keywords: [0, 300, "Ключевые слова"],
    description: [0, 2500, "Описание"], relatedProjects: [0, 300, "Связанные проекты"], contact: [0, 160, "Контакт"],
  });
  const table = readTable_("directions", true);
  const row = table.rows.findIndex((_, index) => index > 0 &&
    sameValue_(value_(table, index, "ФИО"), item.facultyName) &&
    sameValue_(value_(table, index, H_.direction), item.directionName));
  const previous = row > 0 ? record_(table, row) : null;
  const now = new Date().toISOString();
  const record = { id: value_(table, row, H_.portalId) || previous?.id || recordId_("DIR"),
    createdAt: value_(table, row, H_.createdAt) || previous?.createdAt || now };
  writeRows_(table, [{ row: row > 0 ? row : table.rows.length, values: {
    [H_.portalId]: record.id, "ФИО": item.facultyName, "Должность": item.facultyRole,
    [H_.direction]: item.directionName, "Ключевые слова": item.keywords, "Описание": item.description,
    "Связанные проекты": item.relatedProjects, "Контакт": item.contact,
    [H_.createdAt]: record.createdAt, [H_.updatedAt]: now,
    ...(table.columns.has(H_.record) ? { [H_.record]: "" } : {}),
  }, hidden: [H_.portalId] }]);
  return { ok: true };
}

function saveTask_(body) {
  const item = formFields_(body, {
    title: [3, 200, "Название задачи"], description: [10, 3000, "Описание"],
    expectedResult: [5, 1500, "Ожидаемый результат"], additionalInfo: [0, 2000, "Дополнительная информация"],
    contour: [0, 100, "Контур"], targetAudience: [0, 160, "Целевая аудитория"],
    portfolioStatus: [0, 120, "Статус портфеля"], complexity: [0, 40, "Сложность"],
    timeline: [0, 120, "Сроки"], supervisorName: [0, 160, "Научный руководитель"], status: [0, 20, "Статус"],
  });
  item.contour = item.contour || "Обучение";
  const taken = item.status === "taken";
  const table = readTable_("tasks", true);
  let row = table.rows.findIndex((_, i) => {
    if (i === 0 || !sameValue_(value_(table, i, H_.taskTitle), item.title)) return false;
    return sameValue_(value_(table, i, H_.supervisor), item.supervisorName) &&
      !value_(table, i, "Контакт руководителя");
  });
  let previous = null;
  if (row !== -1) {
    try {
      previous = record_(table, row);
    } catch {
      previous = null;
    }
  }
  const previousId = row > 0 ? value_(table, row, H_.id) : "";
  if ((!previous?.id || previous.labId !== "lab-ai-edu") && !previousId.startsWith("RES-")) {
    previous = null;
    row = table.rows.length;
  }
  const record = researchRecord_("student_task", item, {
    isPublic: true, isOpenForStudents: !taken, status: taken ? "active" : "recruiting",
    shortSummary: item.description, description: item.description, researchDirection: item.contour,
    expectedOutcomes: item.expectedResult, timeline: item.timeline,
    customFields: {
      taskScope: item.contour, taskAudience: item.targetAudience, taskPortfolio: item.portfolioStatus,
      taskComplexity: item.complexity, taskAdditionalInfo: item.additionalInfo,
    },
  });
  if (previous) {
    record.id = previous.id;
    record.createdAt = previous.createdAt;
  }
  if (previousId.startsWith("RES-") && row > 0) {
    record.id = previousId;
    record.createdAt = value_(table, row, H_.createdAt) || previous?.createdAt || record.createdAt;
  }
  record.sourceId = record.id;
  writeRows_(table, [{ row, values: {
    [H_.id]: record.id, [H_.taskTitle]: item.title, [H_.taskDescription]: item.description,
    [H_.audience]: item.targetAudience || "both", [H_.open]: !taken, [H_.taken]: taken,
    [H_.supervisor]: item.supervisorName, "Контакт руководителя": "", [H_.direction]: item.contour,
    "Контур": item.contour, "Сложность": item.complexity, "Статус портфеля": item.portfolioStatus,
    [H_.expectedResult]: item.expectedResult, "Дополнительная информация": item.additionalInfo,
    "Сроки": item.timeline, [H_.createdAt]: record.createdAt, [H_.updatedAt]: record.updatedAt,
    ...(table.columns.has(H_.record) ? { [H_.record]: "" } : {}),
  }, checkboxes: [H_.open, H_.taken] }]);
  return { ok: true };
}
