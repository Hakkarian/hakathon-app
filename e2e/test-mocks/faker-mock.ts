/**
 * Minimal Faker.js mock for tests when faker is not available
 */
export const faker = {
  person: {
    fullName: () => `Test User ${Date.now()}`,
    firstName: () => 'John',
    lastName: () => 'Doe',
  },
  word: {
    adjective: () => 'happy',
    noun: () => 'cat',
  },
  string: {
    alpha: ({ length = 5, casing = 'lower' }: { length?: number; casing?: 'lower' | 'upper' } = {}) => {
      const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
      return Array.from({ length }, () => chars.charAt(Math.floor(Math.random() * chars.length))).join('');
    },
    numeric: (length: number = 1) => {
      return Array.from({ length }, () => Math.floor(Math.random() * 10)).join('');
    },
    alphanumeric: (length: number = 10) => {
      const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      return Array.from({ length }, () => chars.charAt(Math.floor(Math.random() * chars.length))).join('');
    },
  },
  lorem: {
    sentence: () => 'Lorem ipsum dolor sit amet.',
    sentences: (count: number = 1) => Array.from({ length: count }, () => 'Lorem ipsum dolor sit amet.').join(' '),
    words: (count: number = 1) => Array.from({ length: count }, () => 'lorem').join(' '),
    paragraph: () => 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
    paragraphs: (count: number = 1) => Array.from({ length: count }, () => 'Lorem ipsum dolor sit amet.').join('\n\n'),
  },
  helpers: {
    arrayElement: <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)],
    arrayElements: <T>(arr: T[], count: number): T[] => {
      const shuffled = [...arr].sort(() => 0.5 - Math.random());
      return shuffled.slice(0, count);
    },
  },
  company: {
    catchPhrase: () => 'Innovative solutions for modern problems.',
  },
  hacker: {
    phrase: () => 'Bypassing the proxy firewall...',
  },
  music: {
    songName: () => 'Sweet Dreams',
  },
  internet: {
    email: () => `user${Date.now()}@example.com`,
    userName: () => `user${Date.now()}`,
  },
  date: {
    recent: () => new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
    past: () => new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000),
  },
};
