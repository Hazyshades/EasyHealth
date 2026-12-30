const stageEvents = {
  started: ["demo_started"],
  document: ["demo_document_viewed"],
  biomarker: ["demo_biomarker_viewed"],
  finalProfile: ["demo_health_profile_viewed", "demo_completed"],
  guestAccepted: ["demo_guest_started"],
  signupStarted: ["demo_signup_started"],
} as const;

type Stage = keyof typeof stageEvents;
type DemoEvent = { name: (typeof stageEvents)[Stage][number] };
const allowedNames = new Set<string>(Object.values(stageEvents).flat());

export function parseDemoEvent(value: unknown): DemoEvent | null {
  if (!value || typeof value !== "object" || Reflect.ownKeys(value).length !== 1) return null;
  const name: unknown = Object.getOwnPropertyDescriptor(value, "name")?.value;
  if (typeof name !== "string" || !allowedNames.has(name)) return null;
  return { name: name as DemoEvent["name"] };
}

export function claimDemoStage(
  stage: Stage,
  sessionKey: string,
  getStorage: () => Pick<Storage, "getItem" | "setItem"> = () => window.sessionStorage,
): DemoEvent[] {
  if (!sessionKey || !Object.hasOwn(stageEvents, stage)) return [];
  const key = `easyhealth:demo:${sessionKey}:${stage}`;
  try {
    const storage = getStorage();
    if (storage.getItem(key) !== null) return [];
    storage.setItem(key, "1");
  } catch {
    return [];
  }
  return stageEvents[stage].map((name) => ({ name }));
}
