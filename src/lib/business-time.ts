let activeBusinessTimeZone = "UTC";

export function getBusinessTimeZone() {
  return activeBusinessTimeZone;
}

export function setBusinessTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format(new Date(0));
    activeBusinessTimeZone = value;
  } catch {
    activeBusinessTimeZone = "UTC";
  }
}

function partsInBusinessTimeZone(date: Date, timeZone = getBusinessTimeZone()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
}

export function formatBusinessDateTimeLocal(date: Date, timeZone = getBusinessTimeZone()) {
  const p = partsInBusinessTimeZone(date, timeZone);
  return { date: `${p["year"]}-${p["month"]}-${p["day"]}`, time: `${p["hour"]}:${p["minute"]}` };
}

export function businessDateTimeToUtc(date: string, time: string, timeZone = getBusinessTimeZone()) {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const [hour, minute] = time.split(":").map(Number) as [number, number, number];
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let i = 0; i < 4; i += 1) {
    const p = partsInBusinessTimeZone(new Date(guess), timeZone);
    const represented = Date.UTC(Number(p["year"]), Number(p["month"]) - 1, Number(p["day"]), Number(p["hour"]), Number(p["minute"]));
    guess += target - represented;
  }
  const result = new Date(guess);
  const actual = formatBusinessDateTimeLocal(result, timeZone);
  if (actual.date !== date || actual.time !== time) {
    throw new Error("Cette heure locale n'existe pas dans le fuseau horaire de l'entreprise en raison du changement d'heure. Choisissez un autre horaire.");
  }
  return result;
}

export function businessWeekday(date: string) {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return dayOfWeek === 0 ? 7 : dayOfWeek;
}
