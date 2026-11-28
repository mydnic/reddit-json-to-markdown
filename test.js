// Run: node test.js
const assert = require('assert');
const { redditToMarkdown } = require('./convert.js');

const c = (author, score, body, replies = [], extra = {}) => ({
  kind: 't1',
  data: { author, score, body, edited: false, replies: replies.length ? { data: { children: replies } } : '', ...extra },
});
const json = [
  { data: { children: [{ data: {
    title: 'A &amp; B', subreddit: 'test', author: 'op', score: 10, upvote_ratio: 0.9, num_comments: 3,
    created_utc: 0, permalink: '/r/test/comments/x/a/', selftext: 'hello &lt;world&gt;', is_self: false,
    url: 'https://www.reddit.com/gallery/x',
    gallery_data: { items: [{ media_id: 'abc' }] },
    media_metadata: { abc: { status: 'valid', e: 'Image', m: 'image/png', id: 'abc', s: {} } },
  } }] } },
  { data: { children: [
    c('alice', 5, 'top\n\nsecond para', [
      c('op', 2, 'reply ![gif](g1)', [], { is_submitter: true,
        media_metadata: { g1: { status: 'valid', id: 'g1', s: { gif: 'https://i.redd.it/g1.gif' } } } }),
    ]),
    c('bob', 1, 'other'),
    { kind: 'more', data: { count: 4 } },
  ] } },
];

const md = redditToMarkdown(JSON.stringify(json));
console.log(md);
assert(md.startsWith('# A & B\n'));
assert(md.includes('hello <world>'));
assert(md.includes('- https://i.redd.it/abc.png'));
assert(md.includes('- [1] u/alice (5 pts)\n  top\n\n  second para'));
assert(md.includes('  - [1.1] u/op (OP · 2 pts)\n    reply ![image](https://i.redd.it/g1.gif)'));
assert(md.includes('- [2] u/bob (1 pts)'));
assert(md.includes('- [4 more replies not loaded]'));
assert.throws(() => redditToMarkdown('{}'));
console.log('OK');
