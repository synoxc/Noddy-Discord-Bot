export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  })[char])
}

export function discordId(value) {
  const id = String(value ?? '')
  return /^\d{17,20}$/.test(id) ? id : ''
}
