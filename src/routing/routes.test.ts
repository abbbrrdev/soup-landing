import { describe, expect, it } from 'vitest';

import { parseHash, projectHref } from './routes';

describe('parseHash', () => {
  it('treats empty hash and "#/" as home', () => {
    expect(parseHash('')).toEqual({ name: 'home' });
    expect(parseHash('#')).toEqual({ name: 'home' });
    expect(parseHash('#/')).toEqual({ name: 'home' });
  });

  it('parses a project route and decodes the id', () => {
    expect(parseHash('#/projects/soup-cli')).toEqual({ name: 'project', id: 'soup-cli' });
    expect(parseHash('#/projects/%C3%A9toile')).toEqual({ name: 'project', id: 'étoile' });
  });

  it('falls back to not-found for unknown paths and bad encoding', () => {
    expect(parseHash('#/nope')).toEqual({ name: 'not-found' });
    expect(parseHash('#/projects/')).toEqual({ name: 'not-found' });
    expect(parseHash('#/projects/%')).toEqual({ name: 'not-found' });
  });

  it('treats a hash without a leading slash as an anchor on the home page', () => {
    expect(parseHash('#about')).toEqual({ name: 'home', anchor: 'about' });
    expect(parseHash('#p-soup-cli')).toEqual({ name: 'home', anchor: 'p-soup-cli' });
    expect(parseHash('#<img src=x>')).toEqual({ name: 'not-found' });
  });

  it('round-trips through projectHref', () => {
    const id = 'weird id/with?chars';
    expect(parseHash(projectHref(id))).toEqual({ name: 'project', id });
  });
});
