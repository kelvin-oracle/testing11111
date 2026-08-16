import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

const ROUTE_LABELS: Record<string, string> = {
  '': 'Dashboard',
  'assignments': 'Assignments',
  'assignments/create': 'Create Assignment',
  'assignments/view': 'View Assignment',
  'resources': 'Resources',
  'groups': 'Groups',
  'groups/create': 'Create Group',
  'groups/view': 'My Group',
  'timetable': 'Timetable',
  'ai-learning': 'AI Learning',
  'notifications': 'Notifications',
  'profile': 'Profile',
  'users': 'Users',
  'approvals': 'Approvals',
  'download-app': 'Get the App',
  'hube': 'Hub-E',
  'hube-plus': 'Hub-E Plus',
};

const Breadcrumbs: React.FC = () => {
  const location = useLocation();
  const pathnames = location.pathname.split('/').filter(x => x);

  if (pathnames.length === 0) return null;
  if (location.pathname.startsWith('/resources') || location.pathname.startsWith('/pastsems')) return null;

  const crumbs = [{ label: 'Dashboard', path: '/' }];
  
  let currentPath = '';
  for (let i = 0; i < pathnames.length; i++) {
    currentPath += `/${pathnames[i]}`;
    // handle cases like /assignments/view/:id
    const routeKey = currentPath.substring(1);
    
    // For parameterized routes like assignments/view/123, we want to match 'assignments/view'
    // If there's an ID at the end, we skip adding it as a separate crumb if it's not in the map
    if (ROUTE_LABELS[routeKey]) {
      crumbs.push({ label: ROUTE_LABELS[routeKey], path: currentPath });
    } else if (i === pathnames.length - 1 && crumbs.length > 0 && pathnames[i - 1] === 'view') {
      // It's probably an ID, we can ignore it since View Assignment already handles it, 
      // or we can add it as "Details"
    } else {
      // fallback
      const potentialMatch = Object.keys(ROUTE_LABELS).find(k => routeKey.startsWith(k) && routeKey !== k);
      if (potentialMatch && !crumbs.find(c => c.label === ROUTE_LABELS[potentialMatch])) {
         crumbs.push({ label: ROUTE_LABELS[potentialMatch], path: `/${potentialMatch}` });
      }
    }
  }

  // If there's only one crumb (Dashboard), don't show breadcrumbs
  // Actually, wait, if pathnames.length > 0 there should be more than 1 crumb, 
  // but if the route didn't match, we might have 1.
  if (crumbs.length <= 1) return null;

  // Filter out crumbs to ensure we don't duplicate
  const uniqueCrumbs = crumbs.filter((v, i, a) => a.findIndex(t => (t.path === v.path)) === i);

  return (
    <div className="flex items-center gap-2 px-4 pt-3 pb-1">
      {uniqueCrumbs.map((crumb, index) => {
        const isLast = index === uniqueCrumbs.length - 1;
        
        return (
          <React.Fragment key={crumb.path}>
            {!isLast ? (
              <Link 
                to={crumb.path}
                className="text-brand-muted text-[11px] font-bold hover:text-brand transition-colors"
              >
                {crumb.label}
              </Link>
            ) : (
              <span className="text-brand-text text-[11px] font-black">
                {crumb.label}
              </span>
            )}
            
            {!isLast && (
              <ChevronRight size={12} className="text-brand-muted/50" />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default Breadcrumbs;
