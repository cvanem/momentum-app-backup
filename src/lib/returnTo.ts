export async function makeReturnTo<T = any>(
  params?: T | Promise<T> | undefined,
  searchParams?: any | Promise<any> | undefined,
  baseBuilder?: (resolvedParams?: T) => string
): Promise<string> {
  const resolvedParams = params ? await params : undefined;
  const base = baseBuilder ? baseBuilder(resolvedParams) : '/';
  let returnTo = base;

  try {
    const sp = await searchParams;
    if (sp && Object.keys(sp).length > 0) {
      const usp = new URLSearchParams();
      for (const [k, v] of Object.entries(sp)) {
        if (Array.isArray(v)) for (const item of v) usp.append(k, item);
        else if (typeof v === 'string') usp.append(k, v);
      }
      const qs = usp.toString();
      if (qs) returnTo = `${base}?${qs}`;
    }
  } catch (e) {
    // ignore and return base
  }

  return returnTo;
}

export default makeReturnTo;
