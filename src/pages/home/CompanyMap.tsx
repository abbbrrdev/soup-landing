import { type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { StatusBadge } from '../../components/StatusBadge';
import type { Company, Project } from '../../data/types';
import { assignGlyphs, oneLiner, stackEntries, stackWindow } from '../../lib/explorer';
import { defaultMapProject } from '../../lib/home/picks';
import { isKnownStatus, statusLabel } from '../../lib/status';
import { useMediaQuery } from '../../lib/useMediaQuery';

import { MapDetails } from './MapDetails';
import { Plate } from './Plate';
import { SectionHead } from './SectionHead';

import styles from './CompanyMap.module.css';

/**
 * Up to this many projects every card has its own plate beside it. More: the
 * cards become a compact grid and the stack shows six plates around the
 * picked one (a long list never scrolls inside itself — that would catch
 * the page's wheel).
 */
const STACK_MAX = 6;
/** Below this width the picked card opens in place (an accordion) instead of a side panel. */
const WIDE = '(min-width: 768px)';
/** The phone accordion's fold, as in CompanyMap.module.css (.fold). */
const FOLD_MS = 280;

const instantMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
  document.documentElement.classList.contains('fx-lite');

interface CompanyMapProps {
  company: Company;
  projects: Project[];
}

/**
 * "One company, several projects" as a stack: one isometric plate per
 * project (a child sits on its parent), a card per plate, and the picked
 * project in a panel beside them (on phones, under its card).
 *
 * Wide screens: a tablist — ↑/↓ (Home/End) pick, Enter or → opens the
 * project, a click picks and a second click opens. Phones: the same cards as
 * disclosure buttons, the panel unfolding under the picked one.
 */
export function CompanyMap({ projects }: CompanyMapProps) {
  const entries = stackEntries(projects);
  const glyphs = assignGlyphs(entries.map((e) => e.project.id));
  const [selectedId, setSelectedId] = useState(() => defaultMapProject(projects)?.id);
  // Many projects: the card and its plate in the window light up together.
  const [hoverId, setHoverId] = useState<string | undefined>(undefined);
  const wide = useMediaQuery(WIDE);
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());
  const openRef = useRef<HTMLAnchorElement>(null);
  // Phones: the panel that is folding away keeps its content until it is shut.
  const [closingId, setClosingId] = useState<string | undefined>(undefined);
  const lastId = useRef(selectedId);

  // A layout effect: the closing panel is back before the next paint.
  useLayoutEffect(() => {
    const prev = lastId.current;
    lastId.current = selectedId;
    if (wide || prev === selectedId) return;
    const instant = instantMotion();
    setClosingId(instant ? undefined : prev);
    const timer = window.setTimeout(
      () => {
        setClosingId(undefined);
        // The picked card (and the top of its panel) in view, smoothly.
        const card = selectedId ? tabRefs.current.get(selectedId) : undefined;
        if (!card) return;
        const nav =
          parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) ||
          0;
        const top = card.getBoundingClientRect().top;
        const margin = 16;
        if (top >= nav + margin && top <= window.innerHeight * 0.4) return;
        window.scrollBy({ top: top - nav - margin, behavior: instant ? 'instant' : 'smooth' });
      },
      instant ? 0 : FOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [selectedId, wide]);

  const index = Math.max(
    0,
    entries.findIndex((e) => e.project.id === selectedId),
  );
  const selected = entries[index];
  if (!selected) return null;

  const count = projects.length;
  const many = entries.length > STACK_MAX;
  const tabs = wide;

  const tabId = (id: string) => `stack-tab-${id}`;
  const panelId = 'stack-panel';

  /** Picks a project now (so its panel and link exist), then follows its link. */
  const open = (id: string) => {
    flushSync(() => setSelectedId(id));
    openRef.current?.click();
  };

  const move = (to: number) => {
    const next = entries[(to + entries.length) % entries.length];
    if (!next) return;
    setSelectedId(next.project.id);
    tabRefs.current.get(next.project.id)?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, i: number, id: string) => {
    const key = event.key;
    if (key === 'ArrowDown') move(i + 1);
    else if (key === 'ArrowUp') move(i - 1);
    else if (key === 'Home') move(0);
    else if (key === 'End') move(entries.length - 1);
    else if (key === 'Enter' || key === 'ArrowRight') open(id);
    else return;
    event.preventDefault();
  };

  const onClick = (id: string) => {
    if (id === selected.project.id) open(id);
    else setSelectedId(id);
  };

  /** "+N": brings the first project hidden above / below the plates into view. */
  const reveal = (id: string) => {
    const el = tabRefs.current.get(id);
    if (!el) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'instant' });
  };

  const panel = (
    <MapDetails
      project={selected.project}
      parent={selected.parent}
      glyph={glyphs.get(selected.project.id) ?? 0}
      openRef={openRef}
    />
  );

  return (
    <section className={styles.section} aria-labelledby="map-title" data-index="Projects map">
      <SectionHead
        eyebrow="How it fits together"
        id="map-title"
        title={`One company, ${count} ${count === 1 ? 'project' : 'projects'}.`}
        muted={count === 1 ? 'Here is what it is.' : 'Pick one to see what it is.'}
      />

      <div data-reveal="card">
        <div
          className={`${styles.panel} ragged`}
          data-many={many || undefined}
          data-single={entries.length === 1 || undefined}
        >
          <div className={styles.listWrap}>
            {many ? (
              <StackWindow
                entries={entries}
                index={index}
                glyphs={glyphs}
                hoverId={hoverId}
                onHover={setHoverId}
                onPick={onClick}
                onMore={reveal}
              />
            ) : null}
            <ul
              className={styles.rows}
              role={tabs ? 'tablist' : undefined}
              aria-orientation={tabs ? 'vertical' : undefined}
              aria-label="Projects"
            >
              {entries.map(({ project, parent, onNext }, i) => {
                const isSelected = i === index;
                const line = oneLiner(project);
                const label = parent ? `${project.name}, part of ${parent.name}` : project.name;
                return (
                  <li
                    key={project.id}
                    className={styles.row}
                    role={tabs ? 'presentation' : undefined}
                    data-selected={isSelected || undefined}
                    data-status={isKnownStatus(project.status) ? project.status : 'other'}
                    style={{ zIndex: isSelected ? entries.length + 1 : entries.length - i }}
                    data-child={parent ? '' : undefined}
                    data-hover={(many && hoverId === project.id) || undefined}
                  >
                    {/* The plate picks its project like the card does (a mouse
                        shortcut; the keyboard stays on the cards). */}
                    <span className={styles.stackCell} aria-hidden="true">
                      {onNext ? <span className={styles.stem} /> : null}
                      <span className={styles.leader} />
                      <span
                        className={styles.plateHit}
                        data-plate={project.id}
                        onClick={() => onClick(project.id)}
                      >
                        <Plate
                          glyph={glyphs.get(project.id) ?? 0}
                          status={project.status}
                          solid={isSelected}
                          className={styles.plate}
                        />
                      </span>
                    </span>

                    <button
                      ref={(el) => {
                        if (el) tabRefs.current.set(project.id, el);
                        else tabRefs.current.delete(project.id);
                      }}
                      type="button"
                      id={tabId(project.id)}
                      className={styles.card}
                      role={tabs ? 'tab' : undefined}
                      aria-selected={tabs ? isSelected : undefined}
                      aria-expanded={tabs ? undefined : isSelected}
                      aria-controls={isSelected ? panelId : undefined}
                      tabIndex={isSelected ? 0 : -1}
                      title={label}
                      onClick={() => onClick(project.id)}
                      onKeyDown={(e) => onKeyDown(e, i, project.id)}
                      onMouseEnter={many ? () => setHoverId(project.id) : undefined}
                      onMouseLeave={many ? () => setHoverId(undefined) : undefined}
                    >
                      <span className={styles.cardHead}>
                        <Plate
                          glyph={glyphs.get(project.id) ?? 0}
                          status={project.status}
                          solid
                          className={styles.mini}
                        />
                        <span className={styles.cardName} dir="auto">
                          {project.name}
                        </span>
                        <span className="visuallyHidden">
                          {parent ? `, part of ${parent.name}` : ''}, {statusLabel(project.status)}
                        </span>
                        <span className={styles.go} aria-hidden="true">
                          →
                        </span>
                      </span>
                      <span className={styles.cardBadge} aria-hidden="true">
                        <StatusBadge status={project.status} />
                      </span>
                      {line ? (
                        <span className={styles.what} dir="auto">
                          {line}
                        </span>
                      ) : null}
                      {project.audience ? (
                        <span className={styles.who} dir="auto" title={project.audience}>
                          <span className={styles.key}>For</span> {project.audience}
                        </span>
                      ) : null}
                    </button>

                    {!tabs ? (
                      <div className={styles.fold} data-open={isSelected || undefined}>
                        <div className={styles.foldInner}>
                          {isSelected ? (
                            <div
                              id={panelId}
                              className={styles.inline}
                              role="region"
                              aria-labelledby={tabId(project.id)}
                            >
                              {panel}
                            </div>
                          ) : project.id === closingId ? (
                            <div
                              className={`${styles.inline} ${styles.closing}`}
                              aria-hidden="true"
                              {...{ inert: '' }}
                            >
                              <MapDetails
                                project={project}
                                parent={parent}
                                glyph={glyphs.get(project.id) ?? 0}
                              />
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>

          {tabs ? (
            <div
              id={panelId}
              className={styles.side}
              role="tabpanel"
              aria-labelledby={tabId(selected.project.id)}
            >
              {panel}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

interface StackWindowProps {
  entries: ReturnType<typeof stackEntries>;
  index: number;
  glyphs: Map<string, number>;
  hoverId: string | undefined;
  onHover: (id: string | undefined) => void;
  /** A click on a plate: picks (or, picked already, opens) its project. */
  onPick: (id: string) => void;
  /** A click on "+N": shows the first hidden project of that side. */
  onMore: (id: string) => void;
}

/** Many projects: six plates around the picked one, with how many more are above and below. */
function StackWindow({
  entries,
  index,
  glyphs,
  hoverId,
  onHover,
  onPick,
  onMore,
}: StackWindowProps) {
  const { start, end } = stackWindow(entries.length, index, STACK_MAX);
  const shown = entries.slice(start, end);
  const above = entries[start - 1]?.project.id;
  const below = entries[end]?.project.id;
  return (
    <div className={styles.window} aria-hidden="true">
      <MoreCount count={start} id={above} onMore={onMore} />
      <div className={styles.windowPlates}>
        {shown.map(({ project, parent }, k) => {
          const isSelected = start + k === index;
          return (
            <span
              key={project.id}
              className={styles.windowSlot}
              data-selected={isSelected || undefined}
              data-child={parent ? '' : undefined}
              data-plate={project.id}
              data-hover={hoverId === project.id || undefined}
              style={{ zIndex: isSelected ? STACK_MAX + 1 : STACK_MAX - k }}
              onClick={() => onPick(project.id)}
              onMouseEnter={() => onHover(project.id)}
              onMouseLeave={() => onHover(undefined)}
            >
              <Plate
                glyph={glyphs.get(project.id) ?? 0}
                status={project.status}
                solid={isSelected}
                className={styles.windowPlate}
              />
            </span>
          );
        })}
      </div>
      <MoreCount count={entries.length - end} id={below} onMore={onMore} />
    </div>
  );
}

function MoreCount({
  count,
  id,
  onMore,
}: {
  count: number;
  id: string | undefined;
  onMore: (id: string) => void;
}) {
  if (count <= 0 || !id) return <span className={styles.more} />;
  return (
    <span className={styles.more} data-more={id} onClick={() => onMore(id)}>
      +{count}
    </span>
  );
}
