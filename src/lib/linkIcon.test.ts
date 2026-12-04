import { describe, expect, it } from 'vitest';

import { linkIcon } from './linkIcon';

describe('linkIcon', () => {
  it('picks the brand by domain', () => {
    expect(linkIcon('https://github.com/soup', 'site')).toBe('github');
    expect(linkIcon('https://discord.gg/abc', 'community')).toBe('discord');
    expect(linkIcon('https://discord.com/invite/abc', 'site')).toBe('discord');
    expect(linkIcon('https://t.me/soup', 'social')).toBe('telegram');
    expect(linkIcon('https://telegram.me/soup', 'social')).toBe('telegram');
    expect(linkIcon('https://youtu.be/xyz', 'site')).toBe('youtube');
    expect(linkIcon('https://twitter.com/soup', 'social')).toBe('x');
    expect(linkIcon('https://x.com/soup', 'social')).toBe('x');
    expect(linkIcon('https://pypi.org/project/soup-cli/', 'download')).toBe('pypi');
    expect(linkIcon('https://www.producthunt.com/posts/soup', 'site')).toBe('producthunt');
  });

  it('puts the domain before the kind', () => {
    expect(linkIcon('https://github.com/soup/docs', 'docs')).toBe('github');
    expect(linkIcon('https://www.youtube.com/watch?v=1', 'docs')).toBe('youtube');
  });

  it('accepts www. and m. subdomains, not look-alike hosts', () => {
    expect(linkIcon('https://www.github.com/soup', 'site')).toBe('github');
    expect(linkIcon('https://m.youtube.com/watch?v=1', 'site')).toBe('youtube');
    expect(linkIcon('https://WWW.YouTube.com/@soup', 'site')).toBe('youtube');
    expect(linkIcon('https://notgithub.com/soup', 'site')).toBe('globe');
    expect(linkIcon('https://github.com.evil.example/soup', 'docs')).toBe('book');
  });

  it('falls back to the kind, then to a plain link', () => {
    expect(linkIcon('https://soup.dev', 'site')).toBe('globe');
    expect(linkIcon('https://soup.dev/docs', 'docs')).toBe('book');
    expect(linkIcon('https://soup.dev/dl', 'download')).toBe('download');
    expect(linkIcon('https://arxiv.org/abs/1', 'paper')).toBe('file');
    expect(linkIcon('https://vimeo.com/1', 'video')).toBe('play');
    expect(linkIcon('https://forum.soup.dev', 'community')).toBe('chat');
    expect(linkIcon('https://mastodon.social/@soup', 'social')).toBe('users');
    expect(linkIcon('https://soup.dev/x', 'github')).toBe('github');
    expect(linkIcon('https://soup.dev/x', 'blog')).toBe('link');
  });

  it('has no logo for brands missing from Simple Icons (LinkedIn): the kind decides', () => {
    expect(linkIcon('https://www.linkedin.com/company/soup', 'social')).toBe('users');
  });

  it('gives mailto an envelope', () => {
    expect(linkIcon('mailto:hi@soup.dev', 'site')).toBe('mail');
  });

  it('gives nothing to an address that is not shown as a link', () => {
    expect(linkIcon('javascript:alert(1)', 'site')).toBeUndefined();
    expect(linkIcon(' JaVaScRiPt:alert(1)', 'github')).toBeUndefined();
    expect(linkIcon('data:text/html,hi', 'site')).toBeUndefined();
    expect(linkIcon('not a url', 'site')).toBeUndefined();
    expect(linkIcon(undefined, 'site')).toBeUndefined();
  });
});
