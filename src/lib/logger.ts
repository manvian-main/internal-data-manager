import "server-only";

type LogFields = Record<string, string | number | boolean | null>;

function write(level: "info" | "error", message: string, fields?: LogFields) {
  const line = JSON.stringify({
    level,
    message,
    ...fields,
  });

  if (level === "error") {
    console.error(line);
    return;
  }

  console.info(line);
}

export const logger = {
  info(message: string, fields?: LogFields) {
    write("info", message, fields);
  },
  error(message: string, fields?: LogFields) {
    write("error", message, fields);
  },
};
