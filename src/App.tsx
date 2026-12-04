import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Intro } from './components/Intro';
import { SiteFooter } from './components/SiteFooter';
import { SiteNav } from './components/SiteNav';
import { SkipLink } from './components/SkipLink';
import { type LoadResult, loadSite } from './data/loadSite';
import { findProjectById } from './data/normalize';
import { afterFirstScreen } from './lib/afterFirstScreen';
import { focusSection } from './lib/focusSection';
import { beginFpsCheck } from './lib/fx/liteMode';
import { introWanted } from './lib/intro';
import { useMediaQuery } from './lib/useMediaQuery';
import { story } from './pages/home/storyChunk';
import { HomePage } from './pages/HomePage';
import { LoadErrorPage } from './pages/LoadErrorPage';
import { LoadingScreen } from './pages/LoadingScreen';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProjectPage } from './pages/project/ProjectPage';
import { projectAnchorId, projectHref } from './routing/routes';
import { restoreScroll, settleScroll, takePendingCard, takeReturn } from './routing/scrollMemory';
import { useHashRoute } from './routing/useHashRoute';

/** The hero's text blocks that assemble when the opening animation ends. */
const heroText = () => Array.from(document.querySelectorAll<HTMLElement>('[data-intro-text]'));

/** Wide screens only, and only after the first screen is painted: its own chunk. */
const StatusBar = lazy(() => afterFirstScreen.then(() => import('./components/StatusBar')));
/** "On this page" in the left margin: very wide screens only, its own chunk. */
const SectionIndex = lazy(() => afterFirstScreen.then(() => import('./components/SectionIndex')));

export function App() {
  const [result, setResult] = useState<LoadResult | undefined>(undefined);
  const route = useHashRoute();
  // Decided once, for the route the visit starts on (a deep link skips it).
  const [intro, setIntro] = useState(() => introWanted(route));
  const wide = useMediaQuery('(min-width: 1024px)');
  const wider = useMediaQuery('(min-width: 1280px)');

  useEffect(() => {
    let cancelled = false;
    loadSite().then((r) => {
      if (!cancelled) setResult(r);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const firstNavigation = useRef(true);
  const loaded = result !== undefined;

  // The loader and the opening are over: lite mode may measure the frame rate at rest.
  useEffect(() => {
    if (loaded && !intro) beginFpsCheck();
  }, [loaded, intro]);

  // Route changes, laid out before the first paint of the new page:
  // - Back / Forward (or a reload) to an entry with a saved place: that
  //   place, once the home page's lazy sections are in (routing/scrollMemory);
  // - "← All projects" after Next / Previous: this project's card;
  // - a home anchor (#projects, #p-<id>): that element;
  // - anything else: the top, focus on the page heading for screen readers.
  useLayoutEffect(() => {
    if (!loaded) return;
    const isFirst = firstNavigation.current;
    firstNavigation.current = false;

    const place = takeReturn();
    if (place) {
      restoreScroll(place, route.name === 'home' ? story : undefined);
      return;
    }

    const card = takePendingCard();
    if (card && route.name === 'home') {
      const el = () => document.getElementById(projectAnchorId(card));
      settleScroll(
        () => {
          const target = el();
          if (!target) return 0;
          const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
          return target.getBoundingClientRect().top + window.scrollY - margin;
        },
        () => el()?.querySelector<HTMLElement>(`a[href="${projectHref(card)}"]`) ?? el(),
        story,
      );
      return;
    }

    if (route.name === 'home' && route.anchor) {
      const target = document.getElementById(route.anchor);
      if (target) {
        const smooth = !isFirst && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' });
        if (!isFirst) focusSection(target);
      }
      return;
    }
    // A new page opens at its top at once (the html's smooth scrolling is for anchors).
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (!isFirst) document.getElementById('page-title')?.focus();
  }, [route, loaded]);

  useEffect(() => {
    if (!result?.ok) return;
    const company = result.site.company.name;
    if (route.name === 'project') {
      const project = findProjectById(result.site.projects, route.id);
      document.title = project ? `${project.name} · ${company}` : `Not found · ${company}`;
    } else if (route.name === 'not-found') {
      document.title = `Not found · ${company}`;
    } else {
      document.title = company;
    }
  }, [route, result]);

  if (!result) return <LoadingScreen />;
  if (!result.ok) return <LoadErrorPage reason={result.reason} />;

  const { site } = result;

  let page;
  if (route.name === 'home') {
    page = <HomePage site={site} />;
  } else if (route.name === 'project') {
    const project = findProjectById(site.projects, route.id);
    page = project ? (
      <ProjectPage key={project.id} site={site} project={project} />
    ) : (
      <NotFoundPage company={site.company} />
    );
  } else {
    page = <NotFoundPage company={site.company} />;
  }

  return (
    <>
      {intro && route.name === 'home' ? (
        <Intro name={site.company.name} heroText={heroText} onDone={() => setIntro(false)} />
      ) : null}
      <SkipLink />
      <SiteNav company={site.company} />
      {page}
      <SiteFooter site={site} />
      {wide ? (
        <Suspense fallback={null}>
          <StatusBar site={site} route={route} />
        </Suspense>
      ) : null}
      {wider ? (
        <Suspense fallback={null}>
          <SectionIndex route={route} />
        </Suspense>
      ) : null}
    </>
  );
}
