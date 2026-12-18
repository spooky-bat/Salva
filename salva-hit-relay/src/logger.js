'use strict';

const LEVELS = Object.freeze({ debug: 10, info: 20, warn: 30, error: 40 });

function formatFields(fields) {
  try {
    return ' ' + JSON.stringify(fields);
  } catch {
    return ' [pola nieczytelne]';
  }
}

/** Prosty logger liniowy: ISO czas + poziom + komunikat + JSON pól. */
function createLogger(options = {}) {
  const level = options.level ?? 'info';
  const stream = options.stream ?? process.stdout;
  const now = options.now ?? (() => new Date());
  const threshold = LEVELS[level] ?? LEVELS.info;

  function write(levelName, message, fields) {
    if (LEVELS[levelName] < threshold) return;
    let line = `${now().toISOString()} ${levelName.toUpperCase().padEnd(5)} ${message}`;
    if (fields && Object.keys(fields).length > 0) {
      line += formatFields(fields);
    }
    stream.write(line + '\n');
  }

  return {
    level,
    debug: (message, fields) => write('debug', message, fields),
    info: (message, fields) => write('info', message, fields),
    warn: (message, fields) => write('warn', message, fields),
    error: (message, fields) => write('error', message, fields),
  };
}

module.exports = { createLogger, LEVELS };
