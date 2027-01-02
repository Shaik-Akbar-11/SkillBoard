import { createErrorStats, createNotConnectedStats } from '../models/StudentProfile.js';

const HANDLE_REGEX = /^[A-Za-z0-9._-]{1,40}$/;

export function isValidHandle(handle) {
  return typeof handle === 'string' && HANDLE_REGEX.test(handle.trim());
}

function slugify(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function toUtcDateKey(date) {
  return date.toISOString().slice(0, 10);
}

function computeCurrentStreak(dateKeys) {
  if (!dateKeys.size) return 0;
  const cursor = new Date();
  cursor.setUTCHours(0, 0, 0, 0);
  if (!dateKeys.has(toUtcDateKey(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  let streak = 0;
  while (dateKeys.has(toUtcDateKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

function computeMaxStreak(dateKeys) {
  if (!dateKeys.size) return 0;
  const sorted = [...dateKeys].sort();
  let best = 1;
  let cur = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = Date.parse(`${sorted[i - 1]}T00:00:00Z`);
    const next = Date.parse(`${sorted[i]}T00:00:00Z`);
    if (next - prev === 86_400_000) {
      cur += 1;
      if (cur > best) best = cur;
    } else {
      cur = 1;
    }
  }
  return best;
}

function extractInt(regex, html) {
  const m = html.match(regex);
  return m ? Number.parseInt(m[1], 10) || 0 : 0;
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

export function parseHackerRankCertificates(json) {
  const rows = Array.isArray(json?.data) ? json.data : [];
  const out = [];
  const seen = new Set();
  for (const item of rows) {
    const id = String(item?.id || '').trim();
    const attr = item?.attributes;
    if (!id || !attr || attr.status !== 'test_passed') continue;
    const externalKey = `hackerrank:${id}`;
    if (seen.has(externalKey)) continue;
    seen.add(externalKey);

    const certMeta = attr.certificate || {};
    const rawTitle = Array.isArray(attr.certificates) && attr.certificates[0]
      ? String(attr.certificates[0]).trim()
      : `${certMeta.label || 'Skill Certification'}${certMeta.level ? ` (${certMeta.level})` : ''}`.trim();
    const title = rawTitle.slice(0, 140) || 'HackerRank Certification';

    const rawDate = attr.completed_at || attr.alloted_at || '';
    const dateMatch = String(rawDate).match(/^(\d{4}-\d{2}-\d{2})/);
    const achievedOn = dateMatch ? dateMatch[1] : null;

    out.push({
      externalKey,
      title,
      category: 'CERTIFICATION',
      organizer: 'HackerRank',
      position: 'Certification',
      achievedOn,
      description: String(certMeta.description || 'Verified HackerRank skill certification.').trim().slice(0, 1000),
      proofUrl: `https://www.hackerrank.com/certificates/${encodeURIComponent(id)}`,
    });
  }
  return out;
}

export function parseCodeChefCertificates(html) {
  if (!html || typeof html !== 'string') return [];
  const out = [];
  const seen = new Set();

  // 1) Completed (100%) Learning Paths & Practice Paths cards on profile page
  const cardRe = /<a\s+href=["']?(\/(?:learn\/course|practice)\/[^"'\s>]+)["']?[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = cardRe.exec(html)) !== null) {
    const relPath = match[1];
    const body = match[2];
    if (!body.includes('learning__card') && !body.includes('card__title')) continue;

    const widthMatch = body.match(/width:\s*(\d+)\s*%/i);
    const tipMatch = body.match(/tooltiptext[^>]*>\s*(\d+)\s*%/i);
    const pct = widthMatch
      ? Number.parseInt(widthMatch[1], 10)
      : (tipMatch ? Number.parseInt(tipMatch[1], 10) : 0);
    if (pct !== 100) continue;

    const titleMatch = body.match(/class=["']?card__title["']?[^>]*>([\s\S]*?)<\/p>/i);
    const title = decodeHtmlEntities(titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '') : '').slice(0, 140);
    if (!title) continue;

    const slug = slugify(relPath);
    if (!slug) continue;
    const externalKey = `codechef:${slug}`;
    if (seen.has(externalKey)) continue;
    seen.add(externalKey);

    const isPractice = relPath.startsWith('/practice/');
    out.push({
      externalKey,
      title,
      category: 'CERTIFICATION',
      organizer: 'CodeChef',
      position: 'Certification',
      achievedOn: null,
      description: isPractice
        ? 'Completed 100% of this CodeChef Practice Path.'
        : 'Completed 100% of this CodeChef Learning Path.',
      proofUrl: `https://www.codechef.com${relPath}`,
    });
  }

  // 2) Any explicit public CodeChef certificate links embedded in the profile HTML
  const certLinkRe = /<a\s+[^>]*href=["']?(https?:\/\/(?:www\.)?codechef\.com\/certificates\/([A-Za-z0-9_-]{6,}))["']?[^>]*>([\s\S]*?)<\/a>/gi;
  while ((match = certLinkRe.exec(html)) !== null) {
    const url = match[1];
    const certId = match[2];
    if (/^(verify|public|login|signup)$/i.test(certId)) continue;
    const externalKey = `codechef:cert:${certId.toLowerCase()}`;
    if (seen.has(externalKey)) continue;
    seen.add(externalKey);

    const text = decodeHtmlEntities(match[3].replace(/<[^>]+>/g, ''));
    const title = (text && text.length >= 3 && !/^view\s+certificate$/i.test(text) ? text : 'CodeChef Certificate').slice(0, 140);
    out.push({
      externalKey,
      title,
      category: 'CERTIFICATION',
      organizer: 'CodeChef',
      position: 'Certification',
      achievedOn: null,
      description: 'Verified CodeChef certificate.',
      proofUrl: url,
    });
  }

  return out;
}

export function createPlatformFetcherService({ githubToken = '', fetchImpl = globalThis.fetch } = {}) {
  async function getJson(url, isGithub = false) {
    const headers = {
      Accept: isGithub ? 'application/vnd.github+json' : 'application/json',
      'User-Agent': 'SkillBoard/1.0',
    };
    if (isGithub && githubToken) headers.Authorization = `Bearer ${githubToken}`;
    const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(10_000) });
    if (res.status === 404 && isGithub) return { message: 'Not Found' };
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function fetchLeetCode(handle) {
    try {
      const query = `
        query($username: String!) {
          matchedUser(username: $username) {
            username
            profile { ranking }
            submitStatsGlobal { acSubmissionNum { difficulty count } }
            userCalendar { streak totalActiveDays }
          }
          userContestRanking(username: $username) {
            attendedContestsCount
            rating
          }
          userContestRankingHistory(username: $username) {
            attended
            rating
            ranking
            problemsSolved
            contest { title startTime }
          }
        }
      `;
      const res = await fetchImpl('https://leetcode.com/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Referer: 'https://leetcode.com',
          'User-Agent': 'SkillBoard/1.0',
        },
        body: JSON.stringify({ query, variables: { username: handle } }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        return { stats: createErrorStats('leetcode', handle, `LeetCode returned HTTP ${res.status}`), contests: [] };
      }
      const json = await res.json();
      const data = json?.data;
      const user = data?.matchedUser;
      if (!user) {
        return { stats: createErrorStats('leetcode', handle, 'LeetCode user not found.'), contests: [] };
      }

      const stats = {
        ...createNotConnectedStats('leetcode'),
        handle,
        connected: true,
        status: 'SYNCED',
        lastSyncedAt: new Date(),
      };

      for (const ac of user.submitStatsGlobal?.acSubmissionNum || []) {
        if (ac.difficulty === 'All') stats.totalSolved = ac.count || 0;
        if (ac.difficulty === 'Easy') stats.easySolved = ac.count || 0;
        if (ac.difficulty === 'Medium') stats.mediumSolved = ac.count || 0;
        if (ac.difficulty === 'Hard') stats.hardSolved = ac.count || 0;
      }

      stats.currentStreak = user.userCalendar?.streak || 0;
      stats.maxStreak = user.userCalendar?.streak || 0;
      stats.activeDays = user.userCalendar?.totalActiveDays || 0;
      if (user.profile?.ranking > 0) stats.rankLabel = `#${user.profile.ranking}`;

      const ranking = data?.userContestRanking;
      if (ranking) {
        stats.currentRating = Math.round(ranking.rating || 0);
        stats.contestsAttended = ranking.attendedContestsCount || 0;
      }

      const contests = [];
      let prevRating = 1500;
      let maxRating = stats.currentRating;
      for (const h of data?.userContestRankingHistory || []) {
        if (!h.attended) continue;
        const rating = Math.round(h.rating || 0);
        const ratingChange = rating - prevRating;
        prevRating = rating;
        if (rating > maxRating) maxRating = rating;
        const title = h.contest?.title || 'LeetCode Contest';
        contests.push({
          platform: 'leetcode',
          contestId: slugify(title),
          contestName: title,
          contestDate: h.contest?.startTime ? new Date(h.contest.startTime * 1000) : null,
          rank: h.ranking || 0,
          rating,
          ratingChange,
          problemsSolved: h.problemsSolved || 0,
        });
      }
      if (!stats.contestsAttended) stats.contestsAttended = contests.length;
      stats.maxRating = maxRating;
      contests.reverse();
      return { stats, contests };
    } catch {
      return { stats: createErrorStats('leetcode', handle, 'Could not fetch LeetCode data right now.'), contests: [] };
    }
  }

  async function fetchCodeforces(handle) {
    try {
      const enc = encodeURIComponent(handle);
      const infoRes = await getJson(`https://codeforces.com/api/user.info?handles=${enc}`);
      if (infoRes?.status !== 'OK' || !infoRes.result?.length) {
        return { stats: createErrorStats('codeforces', handle, 'Codeforces user not found.'), contests: [] };
      }
      const info = infoRes.result[0];
      const stats = {
        ...createNotConnectedStats('codeforces'),
        handle,
        connected: true,
        status: 'SYNCED',
        lastSyncedAt: new Date(),
        currentRating: info.rating || 0,
        maxRating: info.maxRating || info.rating || 0,
        rankLabel: info.rank || 'Unrated',
      };

      const contests = [];
      try {
        const ratingRes = await getJson(`https://codeforces.com/api/user.rating?handle=${enc}`);
        if (ratingRes?.status === 'OK') {
          for (const c of ratingRes.result || []) {
            contests.push({
              platform: 'codeforces',
              contestId: String(c.contestId || ''),
              contestName: c.contestName || 'Codeforces Round',
              contestDate: c.ratingUpdateTimeSeconds ? new Date(c.ratingUpdateTimeSeconds * 1000) : null,
              rank: c.rank || 0,
              rating: c.newRating || 0,
              ratingChange: (c.newRating || 0) - (c.oldRating || 0),
              problemsSolved: 0,
            });
          }
          contests.reverse();
        }
      } catch { /* non-fatal */ }
      stats.contestsAttended = contests.length;

      try {
        const statusRes = await getJson(`https://codeforces.com/api/user.status?handle=${enc}&from=1&count=1000`);
        if (statusRes?.status === 'OK') {
          const solved = new Set();
          const activeDates = new Set();
          for (const sub of statusRes.result || []) {
            if (sub.creationTimeSeconds) {
              activeDates.add(toUtcDateKey(new Date(sub.creationTimeSeconds * 1000)));
            }
            if (sub.verdict === 'OK' && sub.problem) {
              solved.add(`${sub.problem.contestId}-${sub.problem.index}`);
            }
          }
          stats.totalSolved = solved.size;
          stats.activeDays = activeDates.size;
          stats.currentStreak = computeCurrentStreak(activeDates);
          stats.maxStreak = computeMaxStreak(activeDates);
        }
      } catch { /* non-fatal */ }

      return { stats, contests };
    } catch {
      return { stats: createErrorStats('codeforces', handle, 'Could not fetch Codeforces data right now.'), contests: [] };
    }
  }

  async function fetchGitHubGraphQL(handle) {
    const query = `
      query($login: String!) {
        user(login: $login) {
          repositories(privacy: PUBLIC, first: 100, ownerAffiliations: OWNER) {
            totalCount
            nodes { stargazerCount }
          }
          followers { totalCount }
          contributionsCollection {
            totalCommitContributions
            contributionCalendar {
              totalContributions
              weeks {
                contributionDays {
                  date
                  contributionCount
                }
              }
            }
          }
        }
      }
    `;
    const res = await fetchImpl('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${githubToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'SkillBoard/1.0',
      },
      body: JSON.stringify({ query, variables: { login: handle } }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`GitHub GraphQL HTTP ${res.status}`);
    const json = await res.json();
    if (json?.errors?.length && !json?.data?.user) {
      throw new Error(json.errors[0]?.message || 'GitHub GraphQL error');
    }
    const u = json?.data?.user;
    if (!u) return null;

    const repoNodes = u.repositories?.nodes || [];
    const stars = repoNodes.reduce((sum, r) => sum + (r?.stargazerCount || 0), 0);
    const cal = u.contributionsCollection?.contributionCalendar;
    const activeDates = new Set();
    for (const w of cal?.weeks || []) {
      for (const d of w?.contributionDays || []) {
        if (d?.date && d.contributionCount > 0) activeDates.add(d.date);
      }
    }

    return {
      ...createNotConnectedStats('github'),
      handle,
      connected: true,
      status: 'SYNCED',
      lastSyncedAt: new Date(),
      repos: u.repositories?.totalCount || 0,
      stars,
      followers: u.followers?.totalCount || 0,
      recentCommits: u.contributionsCollection?.totalCommitContributions || 0,
      contributions: cal?.totalContributions || 0,
      activeDays: activeDates.size,
      currentStreak: computeCurrentStreak(activeDates),
      maxStreak: computeMaxStreak(activeDates),
      rankLabel: `${u.repositories?.totalCount || 0} repos`,
    };
  }

  async function fetchGitHubPublicCalendar(handle) {
    const enc = encodeURIComponent(handle);
    // 1. Try public JSON contributions mirror for exact yearly daily counts
    try {
      const res = await fetchImpl(`https://github-contributions-api.jogruber.de/v4/${enc}?y=last`, {
        headers: { Accept: 'application/json', 'User-Agent': 'SkillBoard/1.0' },
        signal: AbortSignal.timeout(9_000),
      });
      if (res.ok) {
        const json = await res.json();
        const total = Number(json?.total?.lastYear ?? 0);
        const days = Array.isArray(json?.contributions) ? json.contributions : [];
        if (days.length > 0) {
          const activeDates = new Set();
          let sum = 0;
          for (const d of days) {
            const c = Number(d?.count || 0);
            sum += c;
            if (c > 0 && d?.date) activeDates.add(String(d.date).slice(0, 10));
          }
          return {
            contributions: total || sum,
            activeDays: activeDates.size,
            currentStreak: computeCurrentStreak(activeDates),
            maxStreak: computeMaxStreak(activeDates),
          };
        }
      }
    } catch { /* fall back to github.com HTML contributions fragment */ }

    // 2. Fall back to GitHub's own public contributions HTML fragment
    try {
      const res = await fetchImpl(`https://github.com/users/${enc}/contributions`, {
        headers: {
          Accept: 'text/html',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SkillBoard/1.0',
        },
        signal: AbortSignal.timeout(9_000),
      });
      if (res.ok) {
        const html = await res.text();
        const totalMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i);
        const total = totalMatch ? Number.parseInt(totalMatch[1].replace(/,/g, ''), 10) || 0 : 0;
        const activeDates = new Set();
        const cellRegex = /data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="([1-4])"|data-level="([1-4])"[^>]*data-date="(\d{4}-\d{2}-\d{2})"/g;
        let m;
        while ((m = cellRegex.exec(html)) !== null) {
          const date = m[1] || m[4];
          if (date) activeDates.add(date);
        }
        if (total > 0 || activeDates.size > 0) {
          return {
            contributions: total,
            activeDays: activeDates.size,
            currentStreak: computeCurrentStreak(activeDates),
            maxStreak: computeMaxStreak(activeDates),
          };
        }
      }
    } catch { /* ignore */ }

    return null;
  }

  async function fetchGitHub(handle) {
    try {
      // Prefer official GitHub GraphQL API when GITHUB_TOKEN is configured
      if (githubToken) {
        try {
          const gqlStats = await fetchGitHubGraphQL(handle);
          if (!gqlStats) {
            return { stats: createErrorStats('github', handle, 'GitHub user not found.'), contests: [] };
          }
          return { stats: gqlStats, contests: [] };
        } catch {
          // Fall through gracefully to REST + public calendar if token is invalid/rate-limited
        }
      }

      const enc = encodeURIComponent(handle);
      const user = await getJson(`https://api.github.com/users/${enc}`, true);
      if (user?.message === 'Not Found') {
        return { stats: createErrorStats('github', handle, 'GitHub user not found.'), contests: [] };
      }

      const stats = {
        ...createNotConnectedStats('github'),
        handle,
        connected: true,
        status: 'SYNCED',
        lastSyncedAt: new Date(),
        repos: user.public_repos || 0,
        followers: user.followers || 0,
        rankLabel: `${user.public_repos || 0} repos`,
      };

      try {
        const repos = await getJson(`https://api.github.com/users/${enc}/repos?per_page=100&sort=updated`, true);
        if (Array.isArray(repos)) {
          stats.stars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
        }
      } catch { /* non-fatal */ }

      // Fetch recent push commits from public events
      let eventCommits = 0;
      let eventContribs = 0;
      const eventDates = new Set();
      try {
        const events = await getJson(`https://api.github.com/users/${enc}/events/public?per_page=100`, true);
        if (Array.isArray(events)) {
          for (const ev of events) {
            eventContribs += 1;
            if (ev.created_at) eventDates.add(ev.created_at.slice(0, 10));
            if (ev.type === 'PushEvent') {
              eventCommits += ev.payload?.size || ev.payload?.commits?.length || 0;
            }
          }
        }
      } catch { /* non-fatal */ }
      stats.recentCommits = eventCommits;

      // Upgrade contributions/streak/activeDays to FULL YEAR via public contributions calendar
      const calendar = await fetchGitHubPublicCalendar(handle);
      if (calendar) {
        stats.contributions = calendar.contributions;
        stats.activeDays = calendar.activeDays;
        stats.currentStreak = calendar.currentStreak;
        stats.maxStreak = calendar.maxStreak;
      } else {
        stats.contributions = Math.max(eventContribs, eventCommits);
        stats.activeDays = eventDates.size;
        stats.currentStreak = computeCurrentStreak(eventDates);
        stats.maxStreak = computeMaxStreak(eventDates);
      }

      return { stats, contests: [] };
    } catch {
      return { stats: createErrorStats('github', handle, 'Could not fetch GitHub data right now.'), contests: [] };
    }
  }

  async function fetchCodeChef(handle) {
    try {
      const enc = encodeURIComponent(handle);
      const res = await fetchImpl(`https://www.codechef.com/users/${enc}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SkillBoard/1.0',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 404 || (res.url && !res.url.toLowerCase().includes('/users/'))) {
        return { stats: createErrorStats('codechef', handle, `CodeChef user "${handle}" not found. Check your exact username.`), contests: [] };
      }
      if (!res.ok) {
        return { stats: createErrorStats('codechef', handle, `CodeChef returned HTTP ${res.status}`), contests: [] };
      }
      const html = await res.text();
      if (!html.includes('rating-number') && !html.includes('user-details-container')) {
        return {
          stats: createErrorStats(
            'codechef',
            handle,
            'Could not read CodeChef profile page right now (verify your username or try syncing again).'
          ),
          contests: [],
        };
      }

      const currentRating = extractInt(/class="rating-number"[^>]*>\s*(\d+)/, html);
      const highest = extractInt(/Highest Rating\s*(\d+)/, html);
      const totalSolved = extractInt(/Total Problems Solved:\s*(\d+)/, html);

      // Parse CodeChef stars from the current <span class="rating-star"> markup,
      // legacy class="rating", or official CodeChef rating bands as fallback.
      let rankLabel = null;
      const starBlock = html.match(/class="rating-star"[^>]*>((?:\s*<span[^>]*>\s*(?:&#9733;|★)\s*<\/span>)+)/i);
      if (starBlock) {
        const starCount = (starBlock[1].match(/&#9733;|★/g) || []).length;
        if (starCount >= 1 && starCount <= 7) rankLabel = `${starCount}★`;
      }
      if (!rankLabel) {
        const legacyMatch = html.match(/class="rating"[^>]*>\s*([1-7]\s*(?:★|&#9733;))/);
        if (legacyMatch) {
          const digit = legacyMatch[1].match(/[1-7]/)?.[0];
          if (digit) rankLabel = `${digit}★`;
        }
      }
      if (!rankLabel && currentRating > 0) {
        const derived = currentRating >= 2500 ? 7
          : currentRating >= 2200 ? 6
            : currentRating >= 2000 ? 5
              : currentRating >= 1800 ? 4
                : currentRating >= 1600 ? 3
                  : currentRating >= 1400 ? 2
                    : 1;
        rankLabel = `${derived}★`;
      }

      const stats = {
        ...createNotConnectedStats('codechef'),
        handle,
        connected: true,
        status: 'SYNCED',
        lastSyncedAt: new Date(),
        currentRating,
        maxRating: Math.max(highest, currentRating),
        totalSolved,
        rankLabel,
      };

      const contests = [];
      const histMatch = html.match(/all_rating\s*=\s*(\[.*?]);/s);
      if (histMatch) {
        try {
          const arr = JSON.parse(histMatch[1]);
          let prev = 0;
          for (const c of arr) {
            const rating = Number.parseInt(c.rating, 10) || 0;
            const ratingChange = prev === 0 ? 0 : rating - prev;
            prev = rating;
            const endDate = typeof c.end_date === 'string' && c.end_date.length >= 10 ? new Date(`${c.end_date.slice(0, 10)}T00:00:00Z`) : null;
            contests.push({
              platform: 'codechef',
              contestId: c.code || '',
              contestName: c.name || c.code || 'CodeChef Contest',
              contestDate: endDate && !Number.isNaN(endDate.getTime()) ? endDate : null,
              rank: Number.parseInt(c.rank, 10) || 0,
              rating,
              ratingChange,
              problemsSolved: 0,
            });
          }
          contests.reverse();
        } catch { /* ignore history parse error */ }
      }
      stats.contestsAttended = contests.length;
      const certificates = parseCodeChefCertificates(html);
      return { stats, contests, certificates };
    } catch {
      return { stats: createErrorStats('codechef', handle, 'Could not fetch CodeChef data right now.'), contests: [], certificates: [] };
    }
  }

  async function fetchGeeksForGeeks(handle) {
    try {
      const enc = encodeURIComponent(handle);
      const stats = {
        ...createNotConnectedStats('gfg'),
        handle,
        connected: true,
        status: 'SYNCED',
        lastSyncedAt: new Date(),
      };

      // Primary: GeeksforGeeks's own live JSON APIs (authapi + practiceapi).
      let fetched = false;
      try {
        const res = await fetchImpl(`https://authapi.geeksforgeeks.org/api-get/user-profile-info/?handle=${enc}`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SkillBoard/1.0',
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(9_000),
        });
        if (res.status === 400 || res.status === 404) {
          return { stats: createErrorStats('gfg', handle, `GeeksforGeeks user "${handle}" not found. Check your exact username.`), contests: [] };
        }
        if (res.ok) {
          const json = await res.json();
          const data = json?.data;
          if (data && typeof data === 'object') {
            stats.totalSolved = Number(data.total_problems_solved || 0);
            stats.codingScore = Number(data.score || 0);
            stats.currentStreak = Number(data.pod_solved_current_streak || 0);
            stats.maxStreak = Number(data.pod_solved_longest_streak || stats.currentStreak || 0);
            const rankNum = Number(data.institute_rank || 0);
            if (rankNum > 0) stats.rankLabel = `#${rankNum}`;
            fetched = true;
          } else if (/not\s+found/i.test(String(json?.message || ''))) {
            return { stats: createErrorStats('gfg', handle, `GeeksforGeeks user "${handle}" not found. Check your exact username.`), contests: [] };
          }
        }
      } catch { /* fall back to profile HTML */ }

      if (fetched) {
        try {
          const subRes = await fetchImpl('https://practiceapi.geeksforgeeks.org/api/v1/user/problems/submissions/', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SkillBoard/1.0',
              Accept: 'application/json',
            },
            body: JSON.stringify({ handle, requestType: '', year: '', month: '' }),
            signal: AbortSignal.timeout(9_000),
          });
          if (subRes.ok) {
            const subJson = await subRes.json();
            const result = subJson?.result && typeof subJson.result === 'object' ? subJson.result : {};
            const countBucket = (key) => {
              const entry = Object.entries(result).find(([k]) => k.toLowerCase() === key);
              if (!entry) return 0;
              const val = entry[1];
              return val && typeof val === 'object' ? Object.keys(val).length : Number(val || 0);
            };
            stats.schoolSolved = countBucket('school');
            stats.basicSolved = countBucket('basic');
            stats.easySolved = countBucket('easy');
            stats.mediumSolved = countBucket('medium');
            stats.hardSolved = countBucket('hard');
            const sumDiff = stats.schoolSolved + stats.basicSolved + stats.easySolved + stats.mediumSolved + stats.hardSolved;
            if (!stats.totalSolved) {
              stats.totalSolved = Number(subJson?.count || 0) || sumDiff;
            }
          }
        } catch { /* keep primary profile stats even if difficulty breakdown times out */ }
      }

      if (!fetched) {
        // Fallback: new canonical Next.js profile page (/profile/<handle>) with escaped __next_f JSON.
        const res = await fetchImpl(`https://www.geeksforgeeks.org/profile/${enc}`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SkillBoard/1.0',
            Accept: 'text/html,application/xhtml+xml',
          },
          signal: AbortSignal.timeout(10_000),
        });
        if (res.status === 404) {
          return { stats: createErrorStats('gfg', handle, `GeeksforGeeks user "${handle}" not found. Check your exact username.`), contests: [] };
        }
        if (!res.ok) {
          return { stats: createErrorStats('gfg', handle, `GeeksforGeeks returned HTTP ${res.status}`), contests: [] };
        }
        const rawHtml = await res.text();
        if (rawHtml.includes('User Not Found') || rawHtml.includes('404 - GeeksforGeeks')) {
          return { stats: createErrorStats('gfg', handle, `GeeksforGeeks user "${handle}" not found. Check your exact username.`), contests: [] };
        }
        const html = rawHtml.replace(/\\"/g, '"');
        if (!html.includes('"total_problems_solved"') && !html.includes('Coding Score')) {
          return { stats: createErrorStats('gfg', handle, 'Could not parse GeeksforGeeks profile data right now.'), contests: [] };
        }
        stats.totalSolved = extractInt(/"total_problems_solved"\s*:\s*(\d+)/, html)
          || extractInt(/Problems?\s+Solved[^0-9]{0,40}(\d+)/i, html);
        stats.codingScore = extractInt(/"score"\s*:\s*(\d+)/, html)
          || extractInt(/Coding\s+Score[^0-9]{0,40}(\d+)/i, html);
        stats.currentStreak = extractInt(/"pod_solved_current_streak"\s*:\s*(\d+)/, html)
          || extractInt(/(\d+)\s*\/\s*\d+\s*day/i, html);
        stats.maxStreak = extractInt(/"pod_solved_longest_streak"\s*:\s*(\d+)/, html)
          || stats.currentStreak;
        stats.schoolSolved = extractInt(/"School"\s*:\s*\{[^}]*"count"\s*:\s*(\d+)/i, html) || extractInt(/SCHOOL\s*\((\d+)\)/i, html);
        stats.basicSolved = extractInt(/"Basic"\s*:\s*\{[^}]*"count"\s*:\s*(\d+)/i, html) || extractInt(/BASIC\s*\((\d+)\)/i, html);
        stats.easySolved = extractInt(/"Easy"\s*:\s*\{[^}]*"count"\s*:\s*(\d+)/i, html) || extractInt(/EASY\s*\((\d+)\)/i, html);
        stats.mediumSolved = extractInt(/"Medium"\s*:\s*\{[^}]*"count"\s*:\s*(\d+)/i, html) || extractInt(/MEDIUM\s*\((\d+)\)/i, html);
        stats.hardSolved = extractInt(/"Hard"\s*:\s*\{[^}]*"count"\s*:\s*(\d+)/i, html) || extractInt(/HARD\s*\((\d+)\)/i, html);
        const sumDiff = stats.schoolSolved + stats.basicSolved + stats.easySolved + stats.mediumSolved + stats.hardSolved;
        if (!stats.totalSolved && sumDiff > 0) stats.totalSolved = sumDiff;
        const rankNum = extractInt(/"institute_rank"\s*:\s*"?(\d+)/, html);
        if (rankNum > 0) stats.rankLabel = `#${rankNum}`;
      }

      return { stats, contests: [] };
    } catch {
      return { stats: createErrorStats('gfg', handle, 'Could not fetch GeeksforGeeks data right now.'), contests: [] };
    }
  }

  async function fetchHackerRank(handle) {
    try {
      const enc = encodeURIComponent(handle);
      const [badgeRes, certRes] = await Promise.allSettled([
        fetchImpl(`https://www.hackerrank.com/rest/hackers/${enc}/badges`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SkillBoard/1.0',
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(10_000),
        }),
        fetchImpl(`https://www.hackerrank.com/community/v1/test_results/hacker_certificate?username=${enc}`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SkillBoard/1.0',
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(10_000),
        }),
      ]);

      if (badgeRes.status !== 'fulfilled') {
        return { stats: createErrorStats('hackerrank', handle, 'Could not fetch HackerRank data right now.'), contests: [], certificates: [] };
      }
      const res = badgeRes.value;
      if (res.status === 404) {
        return { stats: createErrorStats('hackerrank', handle, 'HackerRank user not found.'), contests: [], certificates: [] };
      }
      if (!res.ok) {
        return { stats: createErrorStats('hackerrank', handle, `HackerRank returned HTTP ${res.status}`), contests: [], certificates: [] };
      }
      const json = await res.json();
      const models = Array.isArray(json?.models) ? json.models : [];

      const badges = models
        .filter(b => b && (b.stars > 0 || b.solved > 0))
        .map(b => ({
          name: b.badge_name || b.category_name || 'Skill Badge',
          stars: Number(b.stars || 0),
          solved: Number(b.solved || 0),
        }));

      let certificates = [];
      if (certRes.status === 'fulfilled' && certRes.value.ok) {
        try {
          const certJson = await certRes.value.json();
          certificates = parseHackerRankCertificates(certJson);
        } catch { /* non-fatal: keep badges even if certs fail to parse */ }
      }

      const totalStars = badges.reduce((sum, b) => sum + b.stars, 0);
      const totalSolved = badges.reduce((sum, b) => sum + b.solved, 0);

      const stats = {
        ...createNotConnectedStats('hackerrank'),
        handle,
        connected: true,
        status: 'SYNCED',
        lastSyncedAt: new Date(),
        stars: totalStars,
        badgesCount: badges.filter(b => b.stars > 0).length,
        totalSolved,
        rankLabel: `${totalStars} stars`,
        badges,
      };
      return { stats, contests: [], certificates };
    } catch {
      return { stats: createErrorStats('hackerrank', handle, 'Could not fetch HackerRank data right now.'), contests: [], certificates: [] };
    }
  }

  async function fetchAtCoder(handle) {
    try {
      const enc = encodeURIComponent(handle);
      const stats = {
        ...createNotConnectedStats('atcoder'),
        handle,
        connected: true,
        status: 'SYNCED',
        lastSyncedAt: new Date(),
      };

      const contests = [];
      let found = false;
      try {
        const res = await fetchImpl(`https://atcoder.jp/users/${enc}/history/json`, {
          headers: { 'User-Agent': 'SkillBoard/1.0', Accept: 'application/json' },
          signal: AbortSignal.timeout(9_000),
        });
        if (res.status === 404) {
          return { stats: createErrorStats('atcoder', handle, 'AtCoder user not found.'), contests: [] };
        }
        if (res.ok) {
          const hist = await res.json();
          if (Array.isArray(hist)) {
            found = true;
            let maxRating = 0;
            for (const c of hist) {
              const newR = Number(c.NewRating || 0);
              const oldR = Number(c.OldRating || 0);
              if (newR > maxRating) maxRating = newR;
              contests.push({
                platform: 'atcoder',
                contestId: String(c.ContestScreenName || ''),
                contestName: c.ContestName || c.ContestScreenName || 'AtCoder Contest',
                contestDate: c.EndTime ? new Date(c.EndTime) : null,
                rank: Number(c.Place || 0),
                rating: newR,
                ratingChange: newR - oldR,
                problemsSolved: 0,
              });
            }
            contests.reverse();
            stats.contestsAttended = contests.length;
            stats.currentRating = contests[0]?.rating || 0;
            stats.maxRating = maxRating;
            stats.rankLabel = stats.currentRating > 0 ? `Rating ${stats.currentRating}` : 'Unrated';
          }
        }
      } catch { /* try AC count too */ }

      try {
        const res = await fetchImpl(`https://kenkoooo.com/atcoder/atcoder-api/v3/user/ac_rank?user=${enc}`, {
          headers: { 'User-Agent': 'SkillBoard/1.0', Accept: 'application/json' },
          signal: AbortSignal.timeout(8_000),
        });
        if (res.ok) {
          const ac = await res.json();
          if (typeof ac?.count === 'number') {
            stats.totalSolved = ac.count;
            found = true;
          }
        }
      } catch { /* non-fatal */ }

      if (!found) {
        return { stats: createErrorStats('atcoder', handle, 'Could not fetch AtCoder data right now.'), contests: [] };
      }
      return { stats, contests };
    } catch {
      return { stats: createErrorStats('atcoder', handle, 'Could not fetch AtCoder data right now.'), contests: [] };
    }
  }

  async function fetchCodewars(handle) {
    try {
      const enc = encodeURIComponent(handle);
      const res = await fetchImpl(`https://www.codewars.com/api/v1/users/${enc}`, {
        headers: {
          'User-Agent': 'SkillBoard/1.0',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(9_000),
      });
      if (res.status === 404) {
        return { stats: createErrorStats('codewars', handle, `Codewars user "${handle}" not found.`), contests: [] };
      }
      if (!res.ok) {
        return { stats: createErrorStats('codewars', handle, `Codewars returned HTTP ${res.status}`), contests: [] };
      }
      const json = await res.json();
      const overall = json?.ranks?.overall || {};
      const totalCompleted = Number(json?.codeChallenges?.totalCompleted || 0);
      const score = Number(overall.score || 0);
      return {
        stats: {
          ...createNotConnectedStats('codewars'),
          handle,
          connected: true,
          status: 'SYNCED',
          lastSyncedAt: new Date(),
          totalSolved: totalCompleted,
          codingScore: Number(json?.honor || 0),
          currentRating: score,
          maxRating: score,
          rankLabel: overall.name || null,
          badgesCount: Number(json?.codeChallenges?.totalAuthored || 0),
        },
        contests: [],
      };
    } catch {
      return { stats: createErrorStats('codewars', handle, 'Could not fetch Codewars data right now.'), contests: [] };
    }
  }

  function linkOnlyStats(platform, handle) {
    return {
      ...createNotConnectedStats(platform),
      handle,
      connected: true,
      status: 'LINKED',
      rankLabel: 'Profile linked',
      lastSyncedAt: new Date(),
    };
  }

  return {
    async fetch(platform, rawHandle) {
      if (!rawHandle || !String(rawHandle).trim()) {
        return { stats: createNotConnectedStats(platform), contests: [] };
      }
      const handle = String(rawHandle).trim();
      if (!isValidHandle(handle)) {
        return { stats: createErrorStats(platform, handle, 'Invalid handle format.'), contests: [] };
      }
      switch (platform) {
        case 'leetcode': return fetchLeetCode(handle);
        case 'codeforces': return fetchCodeforces(handle);
        case 'github': return fetchGitHub(handle);
        case 'codechef': return fetchCodeChef(handle);
        case 'gfg': return fetchGeeksForGeeks(handle);
        case 'hackerrank': return fetchHackerRank(handle);
        case 'atcoder': return fetchAtCoder(handle);
        case 'codewars': return fetchCodewars(handle);
        case 'neetcode':
        case 'cses':
        case 'exercism':
        case 'hackerearth':
        case 'codingninjas':
        case 'interviewbit':
          return { stats: linkOnlyStats(platform, handle), contests: [] };
        default: return { stats: createNotConnectedStats(platform), contests: [] };
      }
    },
  };
}
