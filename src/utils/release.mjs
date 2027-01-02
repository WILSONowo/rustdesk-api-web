// The mirror verifies the v1 signature before publishing. Generate same-origin
// links only for its fixed package set, never from arbitrary manifest URLs.
const formats = [
  ['windows', 'Windows', 'exe', 'Setup', 'x86_64'],
  ['windows', 'Windows', 'msi', 'MSI', 'x86_64'],
  ['windows', 'Windows', 'zip', 'ZIP', 'x86_64'],
  ['linux', 'Linux', 'deb', 'DEB', 'x86_64'],
  ['linux', 'Linux', 'rpm', 'RPM', 'x86_64'],
  ['linux', 'Linux', 'appimage', 'AppImage', 'x86_64'],
  ['android', 'Android', 'apk', 'APK', 'aarch64'],
]

export function downloadsFrom(envelope, ua = '') {
  const m = JSON.parse(envelope.metadata)
  const v = m.version
  if (m.app !== 'rustdeskrev' || m.package_id !== m.app || m.schema_version !== 1 ||
      m.release_id !== v || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v) || !Array.isArray(m.artifacts)) {
    throw new Error('Invalid release')
  }
  const preferred = /Android/i.test(ua) ? 'apk' : /Windows NT/i.test(ua) ? 'exe'
    : /Linux x86_64/i.test(ua) ? (/Ubuntu|Debian/i.test(ua) ? 'deb' : /Fedora/i.test(ua) ? 'rpm' : 'appimage') : ''
  return formats.map(([os, platform, format, label, cpu]) => {
    const matches = m.artifacts.filter(a => a?.format === format && a.platform === os && a.arch === cpu)
    if (matches.length !== 1) throw new Error('Missing or duplicate package')
    const [a] = matches
    const name = format === 'exe' ? 'RustDeskRev-Setup.exe'
      : 'rustdeskrev-' + v + '-' + (format === 'apk' ? 'aarch64-signed.apk' : 'x86_64.' + (format === 'appimage' ? label : format))
    const url = '/api/rev/updates/' + v + '/' + name
    if (a?.file_name !== name || a.url !== 'https://remote.neko-arc.top' + url ||
        !Number.isSafeInteger(a.size) || a.size <= 0 || a.size > 2 ** 30 || !/^[a-f0-9]{64}$/.test(a.sha256)) throw new Error('Invalid package')
    const arch = (cpu === 'aarch64' ? 'ARM64' : 'x64') + ' · ' + label
    return { platform, format, label, arch, version: v, url, size: a.size, hash: a.sha256, recommended: format === preferred }
  }).sort((a, b) => Number(b.recommended) - Number(a.recommended))
}

export async function currentDownloads() {
  const response = await fetch('/api/rev/version/latest', { cache: 'no-store', credentials: 'omit', redirect: 'error' })
  if (response.status !== 200) throw new Error('Unavailable')
  return downloadsFrom(await response.json(), navigator.userAgent)
}
