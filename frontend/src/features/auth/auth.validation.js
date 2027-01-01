export function validatePassword(password) {
  if (password.length < 8 || new TextEncoder().encode(password).length > 72 || !password.trim()) return 'Use at least 8 characters and no more than 72 UTF-8 bytes.';
  return '';
}
export function isDeptStaffRole(role) {
  return role === 'HOD' || role === 'DEPUTY_HOD' || role === 'FACULTY';
}
export function roleHome(role) {
  return { STUDENT: '/student', HOD: '/hod', DEPUTY_HOD: '/hod', FACULTY: '/hod', ADMIN: '/admin' }[role] || '/login';
}
