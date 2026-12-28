export function validatePassword(password) {
  if (password.length < 12 || new TextEncoder().encode(password).length > 72 || !password.trim()) return 'Use at least 12 characters and no more than 72 UTF-8 bytes.';
  return '';
}
export function roleHome(role) {
  return { STUDENT: '/student', HOD: '/hod', ADMIN: '/admin' }[role] || '/login';
}
