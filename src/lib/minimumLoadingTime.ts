const DEFAULT_MINIMUM_MS = 500;

/** Keeps brief requests visible long enough for their loading state to settle. */
export async function withMinimumLoadingTime<T>(
  request: Promise<T>,
  minimumMs = DEFAULT_MINIMUM_MS,
): Promise<T> {
  const startedAt = performance.now();
  try {
    return await request;
  } finally {
    const remainingMs = minimumMs - (performance.now() - startedAt);
    if (remainingMs > 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, remainingMs));
    }
  }
}
