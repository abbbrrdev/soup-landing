import type { Company } from '../../data/types';

/**
 * The About section exists only when the data has something to put in it:
 * an about text, a contact email or a link. Without any of them there is no
 * section, and no nav link, hero button or index entry leading to it.
 */
export function hasAbout(company: Company): boolean {
  return (
    Boolean(company.about?.length) || Boolean(company.contactEmail) || company.links.length > 0
  );
}
