// The saved rounds, in the browser's own database (IndexedDB), on this device only.
//
// Each call opens the database and closes it again: a browser may close a connection while the page is in the
// background, and then the next call must still work.

import { applyRound, emptySummary, rowsToSave, summaryFromStored } from "./engine/summary.js";

const NAME = "mach2", VERSION = 1;
/** The tables, with what makes a row unique. A round has no such thing and gets a number. */
const TABLES = {
  attempts: { autoIncrement: true },
  facts: { keyPath: ["variant", "factKey"] },
  trophies: { keyPath: "trophyID" },
  masteryDays: { keyPath: ["variant", "localDay"] },
};

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION);
    request.onupgradeneeded = () => {
      for (const [table, options] of Object.entries(TABLES)) request.result.createObjectStore(table, options);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Reads every row, and gives them to `use` while the transaction is still open. Resolves once all is saved. */
async function withRows(mode, use) {
  const database = await open();
  try {
    return await new Promise((resolve, reject) => {
      // «strict»: finished only when the rows are on the disk, so a round survives the phone losing power.
      const transaction = database.transaction(Object.keys(TABLES), mode, { durability: "strict" });
      const rows = {};
      let answer;
      for (const table of Object.keys(TABLES)) {
        transaction.objectStore(table).getAll().onsuccess = (event) => {
          rows[table] = event.target.result;
          if (Object.keys(rows).length === Object.keys(TABLES).length) answer = use(rows, transaction);
        };
      }
      transaction.oncomplete = () => resolve(answer);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export const savedStore = {
  isSaving: true,
  summary: () => withRows("readonly", summaryFromStored),
  /**
   * Saves a finished round and gives { summary, newTrophies }. The round is added to what is saved now, not to what
   * the page last read, so two open pages never overwrite each other.
   */
  record: (result, time) => withRows("readwrite", (rows, transaction) => {
    const recorded = applyRound(summaryFromStored(rows), result, time);
    const { attempt, facts, masteryDay } = rowsToSave(result, recorded.summary, time);
    transaction.objectStore("attempts").add(attempt);
    for (const fact of facts) transaction.objectStore("facts").put(fact);
    if (masteryDay) transaction.objectStore("masteryDays").put(masteryDay);
    for (const trophyID of recorded.newTrophies) transaction.objectStore("trophies").put({ trophyID, earnedAt: time });
    return recorded;
  }),
};

/** For a browser that cannot save, as in some private windows: the game works, and forgets when the page closes. */
export function memoryStore() {
  let summary = emptySummary();
  return {
    isSaving: false,
    summary: async () => summary,
    record: async (result, time) => {
      const recorded = applyRound(summary, result, time);
      summary = recorded.summary;
      return recorded;
    },
  };
}
