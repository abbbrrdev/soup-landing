import { useEffect, useState } from 'react';

import { parseHash, type Route } from './routes';

function currentRoute(): Route {
  return parseHash(window.location.hash);
}

/** Minimal hash router: '#/' and '' are home, '#/projects/<id>' is a project page. */
export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(currentRoute);

  useEffect(() => {
    const onHashChange = () => setRoute(currentRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return route;
}
