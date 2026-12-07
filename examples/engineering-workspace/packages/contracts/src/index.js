export function parseFrameMessage(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join(',') !== 'channel,text,type,version'
    || value.channel !== 'engineering-lab' || value.version !== 1
    || !['ready', 'set-title', 'status'].includes(value.type)
    || typeof value.text !== 'string' || value.text.length > 200) throw new TypeError('invalid_message')
  return { channel: value.channel, version: value.version, type: value.type, text: value.text }
}
