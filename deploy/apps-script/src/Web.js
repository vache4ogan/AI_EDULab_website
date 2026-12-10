function doGet(event) {
  const page = event?.parameter?.page;
  const app = HtmlService.createTemplateFromFile("Index");
  app.page = page === "students" || page === "faculty" ? page : "";
  app.deployment = ScriptApp.getService().getUrl();
  const titles = { students: "Студентам", faculty: "Преподавателям" };
  const title = "Научный портал лаборатории";
  return app.evaluate()
    .setTitle(app.page ? titles[app.page] + " · " + title : title)
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function portalRequest(method, path, body) {
  const claimPath = typeof path === "string" && path.match(/^\/api\/students\/(tasks|topics)\/([^/]+)\/claim$/);
  try {
    if (method === "GET") {
      if (path === "/api/students/catalog/revision") {
        return response_(200, { revision: catalogRevision_() });
      }
      if (path === "/api/students/catalog") {
        const revision = catalogRevision_();
        const claims = readTable_("claims");
        return response_(200, { tasks: catalog_("tasks", claims), topics: catalog_("topics", claims), revision });
      }
      if (path === "/api/students/tasks" || path === "/api/students/topics") {
        return response_(200, catalog_(path.split("/").pop(), readTable_("claims")));
      }
    }
    if (method === "POST") {
      if (claimPath) {
        return response_(201, withWriteLock_(() => claim_(claimPath[1], decodeURIComponent(claimPath[2]), body)));
      }
      const forms = {
        "/api/faculty/papers": savePaper_,
        "/api/faculty/graduates": saveGraduates_,
        "/api/faculty/directions": saveDirection_,
        "/api/faculty/tasks": saveTask_,
      };
      if (Object.prototype.hasOwnProperty.call(forms, path)) {
        return response_(201, withWriteLock_(() => forms[path](body)));
      }
    }
    return response_(404, { error: "Запрошенная операция не найдена." });
  } catch (error) {
    if (error instanceof PortalError_) return response_(error.status, { error: error.message });
    console.error(error);
    return response_(503, { error: "Не удалось выполнить операцию. Попробуйте ещё раз." });
  }
}

function catalogRevision_() {
  return PropertiesService.getScriptProperties().getProperty("CATALOG_REVISION") || "initial";
}

function response_(status, body) {
  return { status, body };
}

class PortalError_ extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function withWriteLock_(operation) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new PortalError_(503, "Сервер занят. Попробуйте ещё раз.");
  try {
    return operation();
  } finally {
    lock.releaseLock();
  }
}

function formFields_(input, limits) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new PortalError_(400, "Некорректные данные формы.");
  }
  const fields = {};
  for (const [name, [min, max, label]] of Object.entries(limits)) {
    if (input[name] != null && typeof input[name] !== "string") {
      throw new PortalError_(400, "Некорректное значение поля «" + label + "».");
    }
    const value = (input[name] || "").trim();
    const length = Array.from(value).length;
    if (length < min || length > max) {
      throw new PortalError_(400, "Проверьте длину поля «" + label + "».");
    }
    fields[name] = value;
  }
  return fields;
}

function recordId_(prefix) {
  return prefix + "-" + Utilities.getUuid().replace(/-/g, "");
}

function sameValue_(a, b) {
  const normalize = (value) => value.trim().replace(/\s+/g, " ").toLowerCase();
  return normalize(a) === normalize(b);
}
