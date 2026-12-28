export function createStudentApi(authorized) {
  return {
    getDashboard: () => authorized('/student/dashboard'),
    getProfile: () => authorized('/student/profile'),
    updateProfile: body => authorized('/student/profile', { method: 'PUT', body }),
    syncProfile: () => authorized('/student/profile/sync', { method: 'POST', timeoutMs: 45000 }),
    getLeaderboard: ({ scope = 'college', branch = '', section = '' } = {}) => {
      const qs = new URLSearchParams({ scope });
      if (branch) qs.set('branch', branch);
      if (section) qs.set('section', section);
      return authorized('/student/leaderboard?' + qs.toString());
    },
    getContests: ({ platform = 'all', contestKey = '' } = {}) => {
      const qs = new URLSearchParams({ platform });
      if (contestKey) qs.set('contestKey', contestKey);
      return authorized('/student/contests?' + qs.toString());
    },
    searchPeers: ({ q = '', branch = '', section = '' } = {}) => {
      const qs = new URLSearchParams();
      if (q) qs.set('q', q);
      if (branch) qs.set('branch', branch);
      if (section) qs.set('section', section);
      return authorized('/student/peers?' + qs.toString());
    },
    headToHead: opponentId =>
      authorized('/student/head-to-head?' + new URLSearchParams({ opponentId }).toString()),
  };
}
