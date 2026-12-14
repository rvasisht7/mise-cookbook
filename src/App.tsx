import { HashRouter, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { TabBar } from './components/ui';
import Cookbook from './screens/Cookbook';
import Cooked from './screens/Cooked';
import Discover from './screens/Discover';
import Filters from './screens/Filters';
import Fridge from './screens/Fridge';
import Grocery from './screens/Grocery';
import Import from './screens/Import';
import RecipeView from './screens/RecipeView';
import Scan from './screens/Scan';
import Settings from './screens/Settings';
import Tracker from './screens/Tracker';

/** Remount screens when their URL parameter changes, so old results never carry over. */
function Keyed({ C }: { C: () => JSX.Element }) {
  const params = useParams();
  return <C key={Object.values(params).join('/')} />;
}

const TAB_ROUTES = ['/', '/fridge', '/grocery', '/cookbook', '/track', '/filters'];

function Shell() {
  const { pathname } = useLocation();
  return (
    <>
      <Routes>
        <Route path="/" element={<Discover />} />
        <Route path="/filters" element={<Filters />} />
        <Route path="/recipe/:id" element={<Keyed C={RecipeView} />} />
        <Route path="/cooked/:id" element={<Keyed C={Cooked} />} />
        <Route path="/fridge" element={<Fridge />} />
        <Route path="/grocery" element={<Grocery />} />
        <Route path="/scan/:mode" element={<Keyed C={Scan} />} />
        <Route path="/cookbook" element={<Cookbook />} />
        <Route path="/import" element={<Import />} />
        <Route path="/track" element={<Tracker />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Discover />} />
      </Routes>
      {TAB_ROUTES.includes(pathname) && <TabBar />}
    </>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}
