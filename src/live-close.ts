// Never display the provider's raw reason. It can include private data.
export function describeClose(code: number, reason: string, resuming: boolean) {
  if (
    /quota|resource.exhausted|\b429\b|rate.limit|too many requests/i.test(
      reason,
    ) ||
    code === 4429
  )
    return {
      kind: 'quota',
      message: 'Provider reported a quota or rate limit. Wait before retrying.',
    };
  if (/inactivity|inactive|idle timeout|no client activity/i.test(reason))
    return {
      kind: 'idle',
      message: 'Voice connection expired while idle. Resume when ready.',
    };
  if (
    resuming &&
    /resum|session handle|session (?:has )?(?:expired|not found)/i.test(reason)
  )
    return {
      kind: 'resume',
      message:
        'Session recovery was rejected. Reconnect from the saved transcript.',
    };
  if (
    /unauthenticated|permission.denied|expired token|token expired|access denied|invalid api key/i.test(
      reason,
    )
  )
    return {
      kind: 'auth',
      message: 'Voice authorization was rejected. Check the model in Settings.',
    };
  if (
    /invalid.argument|invalid.*(?:input|audio|request)|unsupported|malformed/i.test(
      reason,
    ) ||
    [1002, 1003, 1007, 1009].includes(code)
  )
    return {
      kind: 'input',
      message:
        'Voice request rejected. Check the session and audio configuration.',
    };
  if (code === 1008)
    return {
      kind: 'policy',
      message: 'Service closed the connection under its session policy.',
    };
  if (code === 1000)
    return { kind: 'closed', message: 'The remote session ended.' };
  if (code === 1011)
    return {
      kind: 'server',
      message: 'The voice service reported an internal error.',
    };
  if ([0, 1006, 1012, 1013].includes(code))
    return {
      kind: 'transport',
      message: 'Connection lost or service temporarily unavailable.',
    };
  return {
    kind: 'unknown',
    message: 'Voice connection closed for an unspecified reason.',
  };
}
