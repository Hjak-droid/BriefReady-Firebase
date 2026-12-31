import type { WebConfig } from "./firebaseClient";

export type LoginProfile = { user: { id: string } | null };

export async function exchangeSession<T extends LoginProfile>(
  idToken: string,
  request: (body?: object) => Promise<T>,
) {
  const created = await request({ action: "firebase", idToken });
  if (!created.user)
    throw new Error(
      "BriefReady did not start a session. Please sign in again.",
    );
  const saved = await request();
  if (!saved.user || saved.user.id !== created.user.id)
    throw new Error(
      "BriefReady could not read the new session. Allow cookies for this site and use the same address in every tab. [session/cookie]",
    );
  return saved;
}

// The public project configuration is the same one the web SDK uses to
// validate the popup origin. It cannot tell us which providers are enabled.
export async function checkSetup(config: WebConfig, hostname: string) {
  const response = await fetch(
    "https://identitytoolkit.googleapis.com/v1/projects?key=" +
      encodeURIComponent(config.apiKey),
    {
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) {
    if (response.status === 403)
      return "Google blocked this web API key or origin. Check the Firebase Web app key and its allowed websites. [setup/403]";
    return (
      "Firebase could not load this project. Check the Web app API key and start Authentication in the Firebase console. [setup/" +
      response.status +
      "]"
    );
  }
  const data = (await response.json()) as {
    projectId?: string;
    authorizedDomains?: string[];
  };
  const expectedNumber = config.appId.split(":")[1];
  const actual = String(data.projectId || "");
  if (actual && actual !== config.projectId && actual !== expectedNumber)
    return "This API key points to a different project. Copy all four settings from one Firebase Web app and restart BriefReady. [setup/project]";
  if (!Array.isArray(data.authorizedDomains))
    return "Firebase did not return a domain list. Check Authentication settings. [setup/domains]";
  const host = hostname.toLowerCase();
  const authorized = data.authorizedDomains.some(
    (domain) =>
      host === domain.toLowerCase() ||
      host.endsWith("." + domain.toLowerCase()),
  );
  if (!authorized)
    return (
      "Add " +
      host +
      " under Authentication → Settings → Authorized domains in Firebase, then retry. [setup/domain]"
    );
  return "Firebase accepted the web key and lists this domain. Check that Google is enabled in Authentication → Sign-in method.";
}
