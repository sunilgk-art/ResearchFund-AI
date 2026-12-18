export const RESEARCH_DOMAINS = [
  'Artificial Intelligence',
  'Biotechnology',
  'Climate & Environment',
  'Computer Science',
  'Engineering & Technology',
  'Healthcare & Medicine',
  'Humanities & Social Sciences',
  'Life Sciences',
  'Physics & Mathematics',
  'Social Innovation',
  'Science & Technology',
  'Global Health',
  'Cloud Computing',
  'Other',
];

export const SAMPLE_OPPORTUNITIES = [
  {
    id: 1,
    title: 'NSF Research Grant in Artificial Intelligence',
    organization: 'National Science Foundation',
    domain: 'Artificial Intelligence',
    amount: 500000,
    currency: '$',
    deadline: '2027-03-15',
    eligibility: 'PhD Students, Researchers, Professors',
    description:
      'Funding for groundbreaking AI research focused on machine learning, neural networks, and ethical AI systems.',
    tags: ['AI', 'Machine Learning', 'Deep Learning'],
    status: 'open',
    country: 'USA',
    type: 'Federal Grant',
  },
  {
    id: 2,
    title: 'European Research Council – Advanced Grant',
    organization: 'European Research Council',
    amount: 2500000,
    currency: '$',
    domain: 'Biotechnology',
    deadline: '2027-04-20',
    eligibility: 'Senior Researchers, Professors',
    description:
      'ERC Advanced Grants support exceptional established research leaders to pursue frontier research.',
    tags: ['Biotech', 'Life Sciences', 'Innovation'],
    status: 'open',
    country: 'EU',
    type: 'International Grant',
  },
  {
    id: 3,
    title: 'NIH R01 Research Project Grant',
    organization: 'National Institutes of Health',
    amount: 750000,
    currency: '$',
    domain: 'Healthcare & Medicine',
    deadline: '2027-02-25',
    eligibility: 'Researchers, Professors',
    description:
      'Support for health-related research and development based on the mission of the NIH.',
    tags: ['Healthcare', 'Biomedical', 'Clinical Research'],
    status: 'open',
    country: 'USA',
    type: 'Federal Grant',
  },
  {
    id: 4,
    title: 'Gates Foundation Global Development Grant',
    organization: 'Bill & Melinda Gates Foundation',
    amount: 1200000,
    currency: '$',
    domain: 'Global Health',
    deadline: '2027-05-10',
    eligibility: 'All Researchers',
    description:
      'Grants for projects addressing global health challenges in low-income countries.',
    tags: ['Global Health', 'Development', 'Sustainability'],
    status: 'open',
    country: 'Global',
    type: 'Private Grant',
  },
  {
    id: 5,
    title: 'DARPA Young Faculty Award',
    organization: 'Defense Advanced Research Projects Agency',
    amount: 300000,
    currency: '$',
    domain: 'Engineering & Technology',
    deadline: '2027-06-01',
    eligibility: 'Early Career Researchers, Professors',
    description:
      'YFA program identifies and engages rising research stars in junior faculty positions.',
    tags: ['Defense', 'Engineering', 'Technology'],
    status: 'open',
    country: 'USA',
    type: 'Federal Grant',
  },
  {
    id: 6,
    title: 'DST SERB Core Research Grant',
    organization: 'Department of Science & Technology, India',
    amount: 50000000,
    currency: '₹',
    domain: 'Science & Technology',
    deadline: '2027-07-30',
    eligibility: 'Researchers, Faculty',
    description:
      'CRG provides financial assistance for carrying out research in frontier areas of science and technology.',
    tags: ['Science', 'Technology', 'India'],
    status: 'open',
    country: 'India',
    type: 'Government Grant',
  },
];

export function formatAmount(amount, currency = '$') {
  const num = Number(amount || 0);
  const symbol = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency || '$';
  if (num >= 1_000_000) return `${symbol}${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${symbol}${(num / 1_000).toFixed(0)}K`;
  return `${symbol}${num.toLocaleString()}`;
}

export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const diff = new Date(dateStr) - new Date();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
