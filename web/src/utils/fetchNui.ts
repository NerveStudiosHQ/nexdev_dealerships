/**
 * Wraps fetch for CEF/NUI use. POSTs JSON to https://<resource>/<eventName>
 * and returns the parsed JSON reply.
 */
export async function fetchNui<T = any>(eventName: string, data?: any): Promise<T | null> {
  const options: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify(data ?? {}),
  };

  const resourceName = (window as any).GetParentResourceName
    ? (window as any).GetParentResourceName()
    : 'nexdev_dealerships';

  try {
    const resp = await fetch(`https://${resourceName}/${eventName}`, options);
    return (await resp.json()) as T;
  } catch (e) {
    // In-browser dev; just resolve null so flows do not freeze.
    return null;
  }
}
