function migrateDirections_() {
  const table = readTable_("directions", true);
  if (table.missing) return { migrated: 0 };
  const changes = [];
  for (let row = 1; row < table.rows.length; row++) {
    const raw = value_(table, row, H_.record);
    if (!raw) continue;
    const record = record_(table, row);
    if (!record || !record.directionName || !record.facultyName) {
      throw new Error("Не удалось разобрать направление в строке " + (row + 1));
    }
    const fields = {
      [H_.portalId]: record.id, "ФИО": record.facultyName, "Должность": record.facultyRole,
      [H_.direction]: record.directionName, "Ключевые слова": record.keywords,
      [H_.description]: record.description, "Связанные проекты": record.relatedProjects,
      "Контакт": record.contact, [H_.createdAt]: record.createdAt, [H_.updatedAt]: record.updatedAt,
    };
    const values = { [H_.record]: "" };
    for (const [header, value] of Object.entries(fields)) {
      if (value && !value_(table, row, header)) values[header] = value;
    }
    changes.push({ row, values, hidden: [H_.portalId, H_.record] });
  }
  if (changes.length) writeRows_(table, changes);
  return { migrated: changes.length };
}
