export const providers = [
  ['LC','LeetCode','Problems solved'],
  ['HR','HackerRank','Total stars'],
  ['GFG','GeeksforGeeks','Problems solved'],
  ['CC','CodeChef','Current rating']
];

const display = value => Number.isFinite(value) ? value.toLocaleString('en-IN') : '—';

export function dashboardModel(data = {}) {
  const { solved, leetcodeRating, codechefRating, contests, stars, certificateCount } = data.totals ?? {};
  const metrics = [
    ['Problems solved', solved], ['LeetCode rating', leetcodeRating],
    ['CodeChef rating', codechefRating], ['Contests attended', contests],
    ['HackerRank stars', stars], ['Certificates', certificateCount]
  ];
  const summary = [
    ['Problems solved',display(solved),'LeetCode · GFG · CodeChef'],
    ['Contest ratings',[leetcodeRating,codechefRating].some(Number.isFinite)
      ? display(leetcodeRating)+' / '+display(codechefRating) : '—','LeetCode / CodeChef'],
    ['Contests attended',display(contests),'LeetCode · CodeChef'],
    ['HackerRank stars',display(stars),'Skill badges'],
    ['Certificates',display(certificateCount),'HackerRank']
  ];
  return {...data, platforms:data.platforms ?? [], certificates:data.certificates ?? [],
    summary, metrics:metrics.filter(([,n])=>Number.isFinite(n))};
}
