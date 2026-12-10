export interface FacultyMember {
  id: string;
  name: string;
  aliases: string[];
}

export function normalizeSearch(value: string): string {
  return value
    .normalize("NFC")
    .toLocaleLowerCase("ru")
    .replaceAll("ё", "е")
    .replace(/[^\p{L}\p{N}-]+/gu, " ")
    .trim();
}

function splitNames(value: string): string[] {
  return value
    .split(/[,;\n/|]+|\s+и\s+/iu)
    .map((name) => name.trim().replace(/\s+/g, " "))
    .filter((name) => {
      const normalized = normalizeSearch(name);
      return /\p{L}{2}/u.test(normalized) &&
        !["нет", "не указан", "не указаны", "не указано", "уточняется", "n a"].includes(normalized);
    });
}

function nameKey(words: string[]): string {
  return [...words].sort().join(" ");
}

function matchesInitials(short: string[], full: string[]): boolean {
  const unused = [...full];
  for (const word of short.filter((part) => part.length > 1)) {
    const index = unused.indexOf(word);
    if (index === -1) return false;
    unused.splice(index, 1);
  }
  for (const initial of short.filter((part) => part.length === 1)) {
    const index = unused.findIndex((word) => word.startsWith(initial));
    if (index === -1) return false;
    unused.splice(index, 1);
  }
  return true;
}

/** Indexes the names stored in tasks and topics, including their abbreviated forms. */
export function buildFacultyDirectory(references: string[]) {
  const recordedNames = new Map<string, { name: string; words: string[] }>();
  const keysByReference = new Map<string, string[]>();
  for (const reference of new Set(references)) {
    const keys = splitNames(reference).map((name) => {
      const words = normalizeSearch(name).split(" ");
      const key = nameKey(words);
      if (!recordedNames.has(key)) recordedNames.set(key, { name, words });
      return key;
    });
    keysByReference.set(reference, keys);
  }

  const fullNames = [...recordedNames].filter(([, { words }]) => words.length >= 2 && words.every((word) => word.length > 1));
  const fullNameIds = new Map<string, string>();
  // Resolve longer versions first so a surname and given name can share the full name's ID.
  fullNames.sort(([, a], [, b]) => b.words.length - a.words.length);
  for (const [key, { words }] of fullNames) {
    const candidates = new Set(
      fullNames
        .filter(([, full]) => full.words.length > words.length && matchesInitials(words, full.words))
        .map(([otherKey]) => fullNameIds.get(otherKey) ?? otherKey),
    );
    fullNameIds.set(key, candidates.size === 1 ? [...candidates][0] : key);
  }

  const members = new Map<string, FacultyMember>();
  const memberByName = new Map<string, FacultyMember>();
  for (const [key, { name, words }] of recordedNames) {
    let id = fullNameIds.get(key) ?? key;
    // A surname and initials can refer to different people. Only merge a unique match.
    if (words.length >= 2 && words.some((word) => word.length === 1) && words.some((word) => word.length > 1)) {
      const candidates = new Set(
        fullNames
          .filter(([, full]) => matchesInitials(words, full.words))
          .map(([otherKey]) => fullNameIds.get(otherKey) ?? otherKey),
      );
      if (candidates.size === 1) id = [...candidates][0];
    }
    const member = members.get(id) ?? { id, name: recordedNames.get(id)?.name ?? name, aliases: [] };
    member.aliases.push(name);
    members.set(id, member);
    memberByName.set(key, member);
  }

  const membersByReference = new Map<string, FacultyMember[]>();
  for (const [reference, keys] of keysByReference) {
    const related = new Set<FacultyMember>();
    for (const key of keys) {
      const member = memberByName.get(key);
      if (member) related.add(member);
    }
    membersByReference.set(reference, [...related]);
  }

  return {
    members: [...members.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")),
    forReference: (reference: string) => membersByReference.get(reference) ?? [],
  };
}
