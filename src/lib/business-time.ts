const BUSINESS_TIME_ZONE = "Europe/Paris";

function partsInBusinessTimeZone(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
}

export function formatBusinessDateTimeLocal(date: Date) {
  const p = partsInBusinessTimeZone(date);
  return { date: `${p["year"]}-${p["month"]}-${p["day"]}`, time: `${p["hour"]}:${p["minute"]}` };
}

export function businessDateTimeToUtc(date: string, time: string) {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const [hour, minute] = time.split(":").map(Number) as [number, number, number];
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let i = 0; i < 3; i += 1) {
    const p = partsInBusinessTimeZone(new Date(guess));
    const represented = Date.UTC(Number(p["year"]), Number(p["month"]) - 1, Number(p["day"]), Number(p["hour"]), Number(p["minute"]));
    guess += target - represented;
  }
  const result = new Date(guess);
  const actual = formatBusinessDateTimeLocal(result);
  if (actual.date !== date || actual.time !== time) throw new Error("Cette heure locale n'existe pas en France en raison du changement d'heure. Choisissez un autre horaire.");
  return result;
}

export function businessWeekday(date: string) {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return dayOfWeek === 0 ? 7 : dayOfWeek;
}
