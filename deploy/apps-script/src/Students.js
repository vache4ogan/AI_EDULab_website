const EDUCATION_LABELS_ = {
  bachelor: "Бакалавриат", master: "Магистратура", phd: "Аспирантура", other: "Другое",
};
const COURSE_LIMITS_ = { bachelor: 4, master: 2, phd: 3 };

function checked_(value) {
  return ["true", "истина"].includes(value.toLowerCase());
}

function backlog_(kind) {
  const sources = kind === "tasks" ? ["legacy", "tasks"] : ["topics", "directions"];
  return sources.flatMap((source) => {
    const table = readTable_(source, source === "tasks" || source === "directions");
    const isDirection = source === "directions";
    const isTopic = source === "topics" || isDirection;
    const titleHeader = isDirection ? H_.direction : isTopic ? H_.topicTitle : H_.taskTitle;
    const ids = new Map();
    const occurrences = new Map();
    for (let row = 1; row < table.rows.length; row++) {
      if (!value_(table, row, titleHeader)) continue;
      const id = value_(table, row, H_.id);
      ids.set(id, (ids.get(id) || 0) + 1);
    }

    const items = [];
    for (let row = 1; row < table.rows.length; row++) {
      const get = (header) => value_(table, row, header);
      const title = get(titleHeader);
      if (!title) continue;
      const raw = get(H_.record);
      let record = {};
      if (raw && !isDirection) {
        try {
          record = JSON.parse(raw);
        } catch {
          continue;
        }
        if (!record?.id || !record.isPublic || record.category !== (isTopic ? "research" : "student_task")) {
          continue;
        }
      }
      const externalId = get(H_.id);
      let id = record.id || get(H_.portalId) || (isDirection ? record_(table, row)?.id : "");
      if (!id) {
        let identity = externalId;
        if (!externalId || ids.get(externalId) > 1) {
          identity = [externalId, title, get("Контур"), get(H_.audience), get(H_.taskDescription)].join("\0");
          const occurrence = (occurrences.get(identity) || 0) + 1;
          occurrences.set(identity, occurrence);
          identity += "\0" + occurrence;
        }
        const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
          table.sheetId + "\0" + identity, Utilities.Charset.UTF_8);
        id = "sheet-" + digest.slice(0, 16).map((byte) => (byte & 255).toString(16).padStart(2, "0")).join("");
      }
      const custom = record.customFields || {};
      const open = (source === "tasks" ? checked_(get(H_.open)) : isDirection || !raw || record.isOpenForStudents)
        && !checked_(get(H_.taken));
      const common = {
        id, externalId, title, status: open ? "free" : "taken",
        description: (isTopic ? get(H_.description) : get(H_.taskDescription)) || record.description || "",
        expectedResult: get(H_.expectedResult) || record.expectedOutcomes || "",
        createdAt: get(H_.createdAt) || record.createdAt || "",
        updatedAt: get(H_.updatedAt) || record.updatedAt || "",
      };
      items.push(isTopic ? {
        ...common,
        direction: get(H_.direction),
        potentialSupervisors: isDirection ? get("ФИО") : get(H_.topicSupervisors),
        relatedTasks: isDirection ? get("Связанные проекты") : get("С какими задачами свзаны"),
        specialtyCode: get("Код научной специальности"),
      } : {
        ...common,
        source: source === "legacy" ? "backlog" : "faculty",
        additionalInfo: get("Дополнительная информация") || custom.taskAdditionalInfo || "",
        contour: get("Контур") || custom.taskScope || "",
        targetAudience: get(H_.audience) || custom.taskAudience || "",
        portfolioStatus: get("Статус портфеля") || custom.taskPortfolio || "",
        complexity: get("Сложность") || custom.taskComplexity || "",
        timeline: get("Сроки") || record.timeline || "",
        supervisorName: get(H_.supervisor),
      });
    }
    return items;
  });
}

function choices_(kind) {
  return kind === "tasks" ? [H_.taskChoiceId, H_.taskChoice] : [H_.topicChoiceId, H_.topicChoice];
}

function withClaim_(item, app) {
  return app ? {
    ...item, canResubmit: item.status === "free", status: "taken", takenAt: app.createdAt || "",
  } : item;
}

function catalog_(kind, claims) {
  const [idHeader] = choices_(kind);
  const applications = new Map();
  for (let row = 1; row < claims.rows.length; row++) {
    const id = value_(claims, row, idHeader);
    if (id) applications.set(id, { ...record_(claims, row, H_.claimRecord),
      createdAt: value_(claims, row, H_.createdAt) || record_(claims, row, H_.claimRecord)?.createdAt || "" });
  }
  const free = [];
  const taken = [];
  for (const item of backlog_(kind)) {
    const updated = withClaim_(item, applications.get(item.id));
    (updated.status === "free" ? free : taken).push(updated);
  }
  return { free, taken, total: free.length + taken.length };
}

function claim_(kind, id, body) {
  const form = formFields_(body, {
    studentFullName: [2, 120, "ФИО"], studentTelegram: [0, 100, "Telegram"], studentEmail: [0, 160, "Email"],
    university: [0, 160, "Вуз"], programType: [0, 16, "Тип программы"], educationLevel: [0, 16, "Уровень"],
    studyProgram: [0, 200, "Программа обучения"], studyYear: [0, 16, "Курс"], comment: [0, 1500, "Комментарий"],
  });
  const educationLevel = form.programType || form.educationLevel || "bachelor";
  if (!Object.prototype.hasOwnProperty.call(EDUCATION_LABELS_, educationLevel)) throw new PortalError_(400, "Некорректный тип программы.");
  const maxCourse = COURSE_LIMITS_[educationLevel];
  if (form.studyYear && maxCourse && !Array.from({ length: maxCourse }, (_, i) => String(i + 1)).includes(form.studyYear)) {
    throw new PortalError_(400, "Выбранный курс не соответствует типу программы.");
  }
  if (!form.studentEmail && !form.studentTelegram) throw new PortalError_(400, "Укажите контакт в Telegram или email.");
  if (form.studentEmail && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(form.studentEmail)) {
    throw new PortalError_(400, "Введите корректный адрес электронной почты.");
  }

  const item = backlog_(kind).find((candidate) => candidate.id === id);
  if (!item) throw new PortalError_(404, "Запись не найдена.");
  if (item.status === "taken") throw new PortalError_(409, "Эта запись уже занята.");

  const [idHeader, titleHeader] = choices_(kind);
  const table = readTable_("claims");
  let row = table.rows.findIndex((_, i) => i > 0 && value_(table, i, idHeader) === id);
  let previous = {};
  if (row !== -1) {
    previous = record_(table, row, H_.claimRecord) || {};
    const email = previous.studentEmail || value_(table, row, "Email");
    const telegram = value_(table, row, "Контакт (ТГ)");
    const handle = (value) => value.replace(/^(?:https?:\/\/t\.me\/|t\.me\/|@)/i, "").replace(/\/$/, "");
    const sameStudent = email && form.studentEmail
      ? sameValue_(email, form.studentEmail) : Boolean(handle(telegram)) && sameValue_(handle(telegram), handle(form.studentTelegram));
    if (!sameStudent) throw new PortalError_(409, "Эту запись уже забрал другой студент.");
    form.studentEmail = form.studentEmail || email;
    form.studentTelegram = form.studentTelegram || telegram;
  } else {
    row = table.rows.length;
  }

  const application = {
    ...previous,
    id: previous.id || value_(table, row, H_.portalId) || recordId_("APP"),
    applicationType: "project",
    researchId: item.id,
    researchSourceId: item.externalId,
    researchTitle: item.title,
    labId: "lab-ai-edu",
    labName: "Лаборатория Университета Иннополис",
    supervisorName: item.supervisorName || item.potentialSupervisors || "",
    studentFullName: form.studentFullName,
    studentEmail: form.studentEmail,
    studentTelegram: form.studentTelegram,
    universityName: form.university || "Университет Иннополис",
    educationLevel,
    educationProgram: form.studyProgram,
    course: form.studyYear,
    motivation: form.comment,
    status: previous.status || "new",
    createdAt: value_(table, row, H_.createdAt) || previous.createdAt || new Date().toISOString(),
  };
  writeRows_(table, [{ row, values: {
    "ФИО": application.studentFullName,
    "Контакт (ТГ)": application.studentTelegram,
    "Тип программы": EDUCATION_LABELS_[educationLevel],
    "Программа обучения": application.educationProgram,
    "Курс": application.course,
    [idHeader]: id, [titleHeader]: item.title,
    "Email": application.studentEmail, "Вуз": application.universityName,
    "Комментарий": application.motivation, [H_.supervisor]: application.supervisorName,
    [H_.portalId]: application.id, "Статус заявки": application.status,
    [H_.createdAt]: application.createdAt, [H_.updatedAt]: new Date().toISOString(),
    ...(table.columns.has(H_.claimRecord) ? { [H_.claimRecord]: "" } : {}),
  }, hidden: [H_.portalId] }]);

  return { ok: true, [kind === "tasks" ? "task" : "topic"]: withClaim_(item, application) };
}
