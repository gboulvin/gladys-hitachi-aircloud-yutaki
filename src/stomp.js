// -----------------------------------------------------------------------------
// Minimal STOMP 1.2 framing, just what the airCloud notification socket needs:
// the cloud pushes the state of the units over a STOMP-on-WebSocket channel.
// No dependency: frames are plain text ending with a NUL byte.
// -----------------------------------------------------------------------------

const NUL = '\0';

export function buildFrame(command, headers = {}, body = '') {
  const lines = [command, ...Object.entries(headers).map(([k, v]) => `${k}:${v}`)];
  return `${lines.join('\n')}\n\n${body}${NUL}`;
}

/**
 * Parse one WebSocket message into frames (a message can hold several, and a
 * bare newline is a heart-beat).
 */
export function parseFrames(data) {
  const frames = [];
  for (const raw of String(data).split(NUL)) {
    const text = raw.replace(/^\n+/, '');
    if (!text) continue;
    const separator = text.indexOf('\n\n');
    const head = separator === -1 ? text : text.slice(0, separator);
    const body = separator === -1 ? '' : text.slice(separator + 2);
    const [command, ...headerLines] = head.split('\n');
    const headers = {};
    for (const line of headerLines) {
      const colon = line.indexOf(':');
      if (colon > 0) headers[line.slice(0, colon)] = line.slice(colon + 1);
    }
    frames.push({ command: command.trim(), headers, body });
  }
  return frames;
}
